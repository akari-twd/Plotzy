import type { ApkProjectConfig, UrlTestResult } from '../types/apkConfig';

export function extractPrimaryHost(targetUrl: string): string {
  try {
    const parsed = new URL(targetUrl.startsWith('http') ? targetUrl : `https://${targetUrl}`);
    return parsed.hostname.toLowerCase();
  } catch {
    return 'reelfren.net';
  }
}

const SHARED_HOSTING_SUFFIXES = new Set([
  'workers.dev',
  'pages.dev',
  'netlify.app',
  'vercel.app',
  'github.io',
  'onrender.com',
  'web.app',
  'firebaseapp.com',
]);

export function getEnabledServerHosts(config: ApkProjectConfig): string[] {
  const hosts = new Set<string>();
  const addHost = (rawUrl: string) => {
    const host = extractPrimaryHost(rawUrl);
    if (!host) return;
    hosts.add(host);
    const parts = host.split('.');
    if (parts.length >= 3) {
      const apex = parts.slice(-2).join('.');
      if (!SHARED_HOSTING_SUFFIXES.has(apex)) {
        hosts.add(apex);
      }
    }
  };

  addHost(config.targetUrl);
  for (const server of config.servers) {
    if (server.enabled && server.url.trim()) {
      addHost(server.url);
    }
  }
  return Array.from(hosts);
}

export function isHostInList(host: string, list: string[]): string | null {
  const normalized = host.toLowerCase().trim();
  if (!normalized) return null;

  const set = new Set(list.map((d) => d.toLowerCase().trim()).filter(Boolean));
  if (set.has(normalized)) return normalized;

  const parts = normalized.split('.');
  for (let i = 1; i < parts.length - 1; i++) {
    const suffix = parts.slice(i).join('.');
    if (set.has(suffix)) return suffix;
  }
  return null;
}

export function isTrustedHost(host: string, config: ApkProjectConfig): boolean {
  const normalized = host.toLowerCase().trim();
  if (!normalized) return false;

  const serverHosts = getEnabledServerHosts(config);
  for (const serverHost of serverHosts) {
    if (normalized === serverHost || normalized.endsWith(`.${serverHost}`)) {
      return true;
    }
  }
  if (!config.features.preserveLoginsAndCaptcha) {
    return false;
  }
  return isHostInList(normalized, config.trustedAuthAndCaptchaDomains) !== null;
}

export function isAuthOrCaptchaUrl(rawUrl: string): boolean {
  return /\/(oauth|auth|login|signin|sso|callback|cdn-cgi\/challenge)|(__cf_chl|recaptcha|hcaptcha|turnstile|cf_clearance)/i.test(
    rawUrl
  );
}

export function sanitizeUrl(rawUrl: string, config: ApkProjectConfig): {
  sanitizedUrl: string;
  strippedParams: string[];
} {
  if (!config.features.stripTrackingParams) {
    return { sanitizedUrl: rawUrl, strippedParams: [] };
  }

  if (config.features.preserveLoginsAndCaptcha && isAuthOrCaptchaUrl(rawUrl)) {
    return { sanitizedUrl: rawUrl, strippedParams: [] };
  }

  try {
    const url = new URL(rawUrl);
    const paramSet = new Set(config.trackingParams.map((p) => p.toLowerCase().trim()));
    const stripped: string[] = [];

    const keys = Array.from(url.searchParams.keys());
    for (const key of keys) {
      const lower = key.toLowerCase();
      if (paramSet.has(lower) || lower.startsWith('utm_')) {
        url.searchParams.delete(key);
        stripped.push(key);
      }
    }

    return {
      sanitizedUrl: url.toString(),
      strippedParams: stripped,
    };
  } catch {
    return { sanitizedUrl: rawUrl, strippedParams: [] };
  }
}

export function evaluateUrlRequest(
  rawUrl: string,
  config: ApkProjectConfig,
  options: { hasUserGesture: boolean; isMainFrame: boolean }
): UrlTestResult {
  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed.includes('://') ? trimmed : `https://${trimmed}`);
  } catch {
    return {
      originalUrl: trimmed,
      sanitizedUrl: trimmed,
      host: 'invalid-url',
      verdict: 'blocked_redirect',
      reason: 'Malformed or non-HTTP(S) URI scheme rejected by RedirectGuard.',
      strippedParams: [],
    };
  }

  const host = parsed.hostname.toLowerCase();
  const scheme = parsed.protocol.replace(':', '').toLowerCase();

  // Block dangerous hijack schemes such as intent://, market://, javascript:
  if (scheme !== 'http' && scheme !== 'https') {
    return {
      originalUrl: trimmed,
      sanitizedUrl: trimmed,
      host: host || scheme,
      verdict: 'blocked_redirect',
      reason: `Blocked non-web scheme "${scheme}://" to prevent external store or app hijacking.`,
      strippedParams: [],
      matchedRule: `scheme:${scheme}`,
    };
  }

  // Always preserve configured servers and trusted auth & CAPTCHA providers first
  const trusted = isTrustedHost(host, config);

  // Domain blocking check
  if (config.features.domainBlocking && !trusted) {
    const matchedAdDomain = isHostInList(host, config.blockedDomains);
    if (matchedAdDomain) {
      return {
        originalUrl: trimmed,
        sanitizedUrl: trimmed,
        host,
        verdict: 'blocked_ad_domain',
        reason: `Intercepted in shouldInterceptRequest and returned HTTP 204 empty response (matched ${matchedAdDomain}).`,
        strippedParams: [],
        matchedRule: matchedAdDomain,
      };
    }
  }

  // Unwanted redirect guard for main-frame cross-origin navigation
  if (config.features.stopUnwantedRedirects && options.isMainFrame && !trusted) {
    if (!options.hasUserGesture) {
      return {
        originalUrl: trimmed,
        sanitizedUrl: trimmed,
        host,
        verdict: 'blocked_redirect',
        reason: `Blocked automatic off-site redirect to ${host} (missing verified user tap gesture).`,
        strippedParams: [],
        matchedRule: 'no-user-gesture-offsite',
      };
    }
    if (!config.browserMode) {
      return {
        originalUrl: trimmed,
        sanitizedUrl: trimmed,
        host,
        verdict: 'blocked_redirect',
        reason: `Held external navigation to ${host}; Strict Server-Only mode is enabled.`,
        strippedParams: [],
        matchedRule: 'offsite-navigation-guard',
      };
    }
  }

  // Strip tracking parameters
  const { sanitizedUrl, strippedParams } = sanitizeUrl(parsed.toString(), config);
  if (strippedParams.length > 0) {
    return {
      originalUrl: parsed.toString(),
      sanitizedUrl,
      host,
      verdict: 'sanitized',
      reason: `Stripped ${strippedParams.length} tracking parameter${strippedParams.length === 1 ? '' : 's'} while preserving page path and session query parameters.`,
      strippedParams,
    };
  }

  return {
    originalUrl: parsed.toString(),
    sanitizedUrl: parsed.toString(),
    host,
    verdict: 'allowed',
    reason: trusted
      ? `Allowed on configured server or trusted host (${host}); cookies, session state, and CAPTCHA widgets preserved.`
      : `Allowed request to ${host} (no blocking rules matched).`,
    strippedParams: [],
  };
}

export function buildInjectedShieldScript(config: ApkProjectConfig): string {
  const blockedDomainsJson = JSON.stringify(config.blockedDomains);
  const trustedDomainsJson = JSON.stringify(config.trustedAuthAndCaptchaDomains);
  const trackingParamsJson = JSON.stringify(config.trackingParams);
  const serverHostsJson = JSON.stringify(getEnabledServerHosts(config));

  return `/* Reelfren WebView Shield Engine - Injected at Document Start/End */
(function () {
  'use strict';
  // Never interfere with Cloudflare Managed Challenge / Turnstile verification pages
  try {
    const href = String(window.location.href || '');
    const title = String(document.title || '');
    if (
      /(__cf_chl|cdn-cgi\\/challenge|challenges\\.cloudflare\\.com)/i.test(href) ||
      /just a moment/i.test(title) ||
      document.getElementById('challenge-running') ||
      document.getElementById('challenge-stage') ||
      document.querySelector('meta[http-equiv="refresh"][content*="cdn-cgi"]')
    ) {
      return;
    }
  } catch (_) {}

  if (window.__REELFREN_SHIELD_ACTIVE__) return;
  Object.defineProperty(window, '__REELFREN_SHIELD_ACTIVE__', { value: true, configurable: false });

  // Present as standard mobile Chrome without mimicking a Chrome extension
  try {
    if (typeof window.chrome === 'undefined') {
      Object.defineProperty(window, 'chrome', {
        value: {},
        writable: true,
        configurable: true,
      });
    }
  } catch (_) {}

  const CFG = {
    blockPopups: ${config.features.blockPopupsAndPopunders},
    dynamicAdRemoval: ${config.features.dynamicAdRemoval},
    stopRedirects: ${config.features.stopUnwantedRedirects},
    stripTracking: ${config.features.stripTrackingParams},
    fakeNotifRemoval: ${config.features.fakeNotificationRemoval},
    clickjackingDetection: ${config.features.clickjackingDetection},
    preserveAuthCaptcha: ${config.features.preserveLoginsAndCaptcha},
    useMutationObserver: ${config.features.mutationObserverOptimization},
    throttleMs: ${config.observerThrottleMs},
    minCoverageRatio: ${(config.clickjackingMinCoveragePercent / 100).toFixed(2)},
    minZIndex: ${config.clickjackingMinZIndex},
    serverHosts: new Set(${serverHostsJson}),
    blockedDomains: new Set(${blockedDomainsJson}),
    trustedDomains: new Set(${trustedDomainsJson}),
    trackingParams: new Set(${trackingParamsJson}),
  };

  function reportShieldEvent(type, detail) {
    try {
      if (window.ReelfrenShieldBridge && typeof window.ReelfrenShieldBridge.onShieldEvent === 'function') {
        window.ReelfrenShieldBridge.onShieldEvent(type, String(detail || '').slice(0, 240));
      }
    } catch (_) {}
  }

  function matchesDomainSet(hostname, domainSet) {
    if (!hostname) return false;
    const h = hostname.toLowerCase();
    if (domainSet.has(h)) return true;
    const parts = h.split('.');
    for (let i = 1; i < parts.length - 1; i++) {
      if (domainSet.has(parts.slice(i).join('.'))) return true;
    }
    return false;
  }

  function isTrustedUrl(rawUrl) {
    if (!rawUrl) return true;
    try {
      const u = new URL(rawUrl, window.location.href);
      const h = u.hostname.toLowerCase();
      if (matchesDomainSet(h, CFG.serverHosts)) return true;
      return CFG.preserveAuthCaptcha && matchesDomainSet(h, CFG.trustedDomains);
    } catch (_) {
      return false;
    }
  }

  function isAppRootOrProtected(el) {
    if (!el || el.nodeType !== 1) return true;
    if (el === document.documentElement || el === document.body || el === document.head) return true;
    const id = (el.id || '').toLowerCase();
    if (id === '__next' || id === 'root' || id === 'app' || id === '__nuxt' || id === 'svelte') {
      return true;
    }
    if (el.hasAttribute && (el.hasAttribute('data-reactroot') || el.hasAttribute('data-nextjs-scroll-focus-boundary'))) {
      return true;
    }
    const tag = el.tagName;
    if (tag === 'MAIN' || tag === 'NAV' || tag === 'ARTICLE' || tag === 'VIDEO' || tag === 'SCRIPT' || tag === 'STYLE' || tag === 'LINK') {
      return true;
    }
    if (el.querySelector && el.querySelector('#__next, #root, #app, main, article, nav, video')) {
      return true;
    }
    return false;
  }

  function isProtectedAuthOrCaptchaNode(el) {
    if (!CFG.preserveAuthCaptcha || !el || el.nodeType !== 1) return false;
    const tag = el.tagName;
    if (tag === 'FORM' && el.querySelector('input[type="password"], input[type="email"], input[name*="otp"], input[name*="code"], input[name*="user"]')) {
      return true;
    }
    if (el.querySelector && el.querySelector('input[type="password"], iframe[src*="recaptcha"], iframe[src*="hcaptcha"], iframe[src*="turnstile"], iframe[src*="cloudflare"], iframe[src*="arkoselabs"], iframe[src*="geetest"]')) {
      return true;
    }
    if (el.closest && el.closest('[data-sitekey], .g-recaptcha, .grecaptcha-badge, .h-captcha, .cf-turnstile, #challenge-running, #challenge-stage, [id^="cf-chl"], [class*="turnstile"], [class*="captcha"], [id*="captcha"], [class*="login"], [id*="login"], [class*="signin"], [class*="auth"]')) {
      return true;
    }
    if (tag === 'IFRAME') {
      const src = el.getAttribute('src') || '';
      const title = el.getAttribute('title') || '';
      if (/recaptcha|hcaptcha|turnstile|cloudflare|arkoselabs|geetest|accounts\\.google|appleid\\.apple|discord\\.com|oauth/i.test(src + ' ' + title)) {
        return true;
      }
    }
    return false;
  }

  function isOAuthOrCaptchaUrl(rawUrl) {
    if (!rawUrl) return false;
    try {
      const u = new URL(rawUrl, window.location.href);
      const h = u.hostname.toLowerCase();
      return CFG.preserveAuthCaptcha && matchesDomainSet(h, CFG.trustedDomains) && !matchesDomainSet(h, CFG.serverHosts);
    } catch (_) {
      return false;
    }
  }

  const hiddenElements = new WeakSet();

  // Safely hide elements via CSS without detaching from DOM (prevents React/Next.js removeChild crashes)
  function hideElementSafely(el) {
    if (!el || el.nodeType !== 1 || hiddenElements.has(el) || isAppRootOrProtected(el)) return false;
    try {
      hiddenElements.add(el);
      el.style.setProperty('display', 'none', 'important');
      el.style.setProperty('visibility', 'hidden', 'important');
      el.style.setProperty('pointer-events', 'none', 'important');
      el.style.setProperty('opacity', '0', 'important');
      el.style.setProperty('max-height', '0', 'important');
      el.style.setProperty('height', '0', 'important');
      el.style.setProperty('overflow', 'hidden', 'important');
      if (el.tagName === 'IFRAME') {
        try { el.setAttribute('src', 'about:blank'); } catch (_) {}
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  // 1. Block Pop-ups & Pop-unders (zero DOM mutation; safe during SPA hydration)
  if (CFG.blockPopups) {
    try {
      const nativeOpen = window.open;
      window.open = function (url, target, features) {
        if (url && isOAuthOrCaptchaUrl(url)) {
          return nativeOpen.call(window, url, target, features);
        }
        reportShieldEvent('popup_blocked', url || 'about:blank');
        return null;
      };
    } catch (_) {}

    try {
      const nativeAnchorClick = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () {
        const href = this.getAttribute('href') || this.href || '';
        const target = (this.getAttribute('target') || '').toLowerCase();
        if (href && (target === '_blank' || !isTrustedUrl(href)) && !isOAuthOrCaptchaUrl(href)) {
          reportShieldEvent('popunder_synthetic_click_blocked', href || 'blank');
          return;
        }
        return nativeAnchorClick.apply(this, arguments);
      };
    } catch (_) {}

    ['click', 'auxclick'].forEach(function (evtName) {
      document.addEventListener(evtName, function (ev) {
        const link = ev.target && ev.target.closest ? ev.target.closest('a') : null;
        if (!link) return;
        const href = link.getAttribute('href') || '';
        const target = (link.getAttribute('target') || '').toLowerCase();
        if (!href || href.startsWith('#') || href.startsWith('javascript:')) return;
        if (!isTrustedUrl(href)) {
          ev.preventDefault();
          ev.stopImmediatePropagation();
          reportShieldEvent('popunder_link_blocked', href);
          return;
        }
        if (target === '_blank' && !isOAuthOrCaptchaUrl(href)) {
          link.removeAttribute('target');
        }
      }, true);
    });
  }

  // 2. Neutralize fake browser Notification permission requests
  if (CFG.fakeNotifRemoval) {
    try {
      if (typeof window.Notification === 'function') {
        window.Notification.requestPermission = function () {
          reportShieldEvent('fake_notification_api_blocked', 'Notification.requestPermission');
          return Promise.resolve('denied');
        };
      }
    } catch (_) {}
  }

  // 3. Dynamic Ad Frame Hiding, Fake Notification Hiding & Clickjacking Guard
  const AD_SELECTOR = [
    'iframe[src*="doubleclick"]',
    'iframe[src*="googlesyndication"]',
    'iframe[src*="adsterra"]',
    'iframe[src*="exoclick"]',
    'iframe[src*="popads"]',
    'iframe[src*="propeller"]',
    'iframe[src*="monetag"]',
    'ins.adsbygoogle',
    '[id^="google_ads_iframe"]',
    '[class*="ad-banner"]',
    '[class*="ad-overlay"]',
    '[data-ad-slot]',
    '[data-ad-client]'
  ].join(',');

  const FAKE_NOTIF_REGEX = /(allow notifications|click allow to continue|your device is infected|virus detected|claim your prize|congratulations|your reward|you(\\s+have)?\\s+won|spin to win|new message|1 unread|missed call|update your browser now|enable push to watch|adblock(er)? detected|disable (your )?ad ?block(er)?|turn off (your )?ad ?block(er)?|please disable ad ?block|using an ad ?block(er)?)/i;
  const BANNER_TEXT_REGEX = /(use\\s+(the\\s+)?google\\s+chrome(\\s+browser)?|smooth\\s+watching\\s+experience|open\\s+in\\s+(the\\s+)?(google\\s+)?chrome|switch\\s+to\\s+(the\\s+)?(google\\s+)?chrome|download\\s+google\\s+chrome|in-app\\s+browser|adblock(er)?\\s+detected|disable\\s+(your\\s+)?ad\\s?block(er)?|turn\\s+off\\s+(your\\s+)?ad\\s?block(er)?)/i;
  const FAKE_PHONE_SMS_REGEX = /^\\s*\\+\\d[\\d\\s\\-()]{6,}/;
  const PUSH_BTN_PAIR_REGEX = /\\b(close|cancel|block|decline|later)\\b[\\s\\S]{0,40}\\b(open|allow|claim|continue|install|view)\\b/i;

  function unlockPageScroll() {
    try {
      if (document.body && document.body.style.overflow === 'hidden') {
        document.body.style.overflow = '';
      }
      if (document.documentElement && document.documentElement.style.overflow === 'hidden') {
        document.documentElement.style.overflow = '';
      }
    } catch (_) {}
  }

  function hideBannerContainerFromText(textNode) {
    let el = textNode && textNode.parentElement;
    let best = null;
    for (let depth = 0; el && depth < 5; depth++) {
      if (isAppRootOrProtected(el) || isProtectedAuthOrCaptchaNode(el)) break;
      const textLen = (el.innerText || '').trim().length;
      if (textLen > 280) break;
      const rect = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
      if (!rect || (rect.height > 0 && rect.height <= 180)) {
        best = el;
      }
      el = el.parentElement;
    }
    if (best && hideElementSafely(best)) {
      unlockPageScroll();
      reportShieldEvent('browser_banner_hidden', (best.innerText || '').slice(0, 80));
    }
  }

  function scanTextBanners() {
    if (!document.body) return;
    try {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
      const matches = [];
      let current;
      while ((current = walker.nextNode())) {
        const val = current.nodeValue;
        if (val && val.length > 10 && val.length < 240 && BANNER_TEXT_REGEX.test(val)) {
          matches.push(current);
        }
      }
      for (let i = 0; i < matches.length; i++) {
        hideBannerContainerFromText(matches[i]);
      }
    } catch (_) {}
  }

  function isLikelyInPagePushAd(node, text, style) {
    if (!node || isAppRootOrProtected(node)) return false;
    if (node.querySelector && node.querySelector('input[type="password"], input[type="email"]')) {
      return false;
    }
    const z = parseInt(style.zIndex, 10) || 0;
    const isFixedOrAbs = style.position === 'fixed' || style.position === 'absolute';
    if (!isFixedOrAbs) return false;

    const rect = node.getBoundingClientRect ? node.getBoundingClientRect() : null;
    if (!rect || rect.width < 10 || rect.height < 10) return false;

    // Adsterra Social Bar / Monetag In-Page Push almost always inject max-int z-index floating cards
    if (z >= 2147483000) {
      return true;
    }

    // Fake SMS / Reward / Close+Open floating modal (like "+234 ... Congratulations! Your reward... CLOSE OPEN")
    if (text.length > 6 && text.length < 600 && rect.height < window.innerHeight * 0.75) {
      if (FAKE_NOTIF_REGEX.test(text) || FAKE_PHONE_SMS_REGEX.test(text) || PUSH_BTN_PAIR_REGEX.test(text)) {
        return true;
      }
    }

    return false;
  }

  function inspectNode(node) {
    if (!node || node.nodeType !== 1) return;
    if (hiddenElements.has(node)) return;
    if (isAppRootOrProtected(node) || isProtectedAuthOrCaptchaNode(node)) return;

    // Inspect Shadow DOM hosts injected by Adsterra Social Bar / Monetag In-Page Push
    if (node.shadowRoot) {
      try {
        const shadowText = (node.shadowRoot.textContent || '').trim();
        const style = window.getComputedStyle(node);
        const z = parseInt(style.zIndex, 10) || 0;
        if (
          z >= 2147483000 ||
          FAKE_NOTIF_REGEX.test(shadowText) ||
          FAKE_PHONE_SMS_REGEX.test(shadowText) ||
          PUSH_BTN_PAIR_REGEX.test(shadowText)
        ) {
          if (hideElementSafely(node)) {
            unlockPageScroll();
            reportShieldEvent('ad_shadow_popup_removed', shadowText.slice(0, 80));
          }
          return;
        }
      } catch (_) {}
    }

    // A. Dynamic ad iframe & ad container hiding
    if (CFG.dynamicAdRemoval) {
      if (node.tagName === 'IFRAME') {
        const src = node.getAttribute('src') || '';
        try {
          const parsed = new URL(src, window.location.href);
          if (!isTrustedUrl(src) && matchesDomainSet(parsed.hostname, CFG.blockedDomains)) {
            if (hideElementSafely(node)) {
              reportShieldEvent('ad_frame_removed', parsed.hostname);
            }
            return;
          }
        } catch (_) {}
        if (!src || src === 'about:blank') {
          const sandboxedAd = node.getAttribute('data-ad') || /ad|banner|sponsor|pop/i.test((node.id || '') + ' ' + (node.className || ''));
          if (sandboxedAd && hideElementSafely(node)) {
            reportShieldEvent('ad_frame_removed', 'injected-blank-iframe');
            return;
          }
        }
      }
      if (node.matches && node.matches(AD_SELECTOR)) {
        if (hideElementSafely(node)) {
          reportShieldEvent('ad_container_removed', node.id || node.className || node.tagName);
        }
        return;
      }
    }

    // B. Fake notification & In-Page Push / Social Bar floating card hiding
    if (CFG.fakeNotifRemoval && (node.tagName === 'DIV' || node.tagName === 'SECTION' || node.tagName === 'ASIDE' || node.tagName === 'DIALOG')) {
      const style = window.getComputedStyle(node);
      const text = (node.innerText || '').trim();
      if (isLikelyInPagePushAd(node, text, style)) {
        if (hideElementSafely(node)) {
          unlockPageScroll();
          reportShieldEvent('fake_notification_removed', text.slice(0, 80));
        }
        return;
      }
    }

    // C. Clickjacking & invisible pop-ad overlay detection (preserving video players & auth modals)
    if (CFG.clickjackingDetection) {
      if (node.closest && node.closest('video, .plyr, .jwplayer, .video-js, [class*="vjs-"], [class*="player-controls"]')) {
        return;
      }
      const style = window.getComputedStyle(node);
      const pos = style.position;
      if (pos === 'fixed' || pos === 'absolute') {
        const z = parseInt(style.zIndex, 10) || 0;
        const opacity = parseFloat(style.opacity);
        const bg = style.backgroundColor || '';
        const isTransparentBg = bg === 'transparent' || bg === 'rgba(0, 0, 0, 0)';
        const capturesClicks = style.pointerEvents !== 'none';
        const isAnchorTrap = node.tagName === 'A' && !isTrustedUrl(node.getAttribute('href') || '');

        if (capturesClicks && (isAnchorTrap || (z >= Math.min(CFG.minZIndex, 99) && (opacity <= 0.12 || (isTransparentBg && node.childElementCount === 0))))) {
          const rect = node.getBoundingClientRect();
          const viewportArea = Math.max(1, window.innerWidth * window.innerHeight);
          const coverage = (rect.width * rect.height) / viewportArea;
          if (coverage >= 0.35) {
            if (hideElementSafely(node)) {
              reportShieldEvent('clickjacking_overlay_blocked', 'z=' + z + ' coverage=' + Math.round(coverage * 100) + '%');
            }
            return;
          }
        }
      }
    }
  }

  function scanDirectOverlays() {
    const roots = [document.body, document.documentElement];
    for (let r = 0; r < roots.length; r++) {
      const container = roots[r];
      if (!container || !container.children) continue;
      for (let i = container.children.length - 1; i >= 0; i--) {
        const child = container.children[i];
        if (!child || isAppRootOrProtected(child)) continue;
        inspectNode(child);
      }
    }
  }

  function scanSubtree(root) {
    if (!root || root.nodeType !== 1) return;
    if (!isAppRootOrProtected(root)) {
      inspectNode(root);
    }
    const candidates = root.querySelectorAll('iframe, ins, dialog, div[style*="z-index"], div[style*="fixed"], a[style*="fixed"], section[style*="fixed"], [data-ad-slot], [class*="popup"], [class*="modal"], [id*="popup"]');
    for (let i = 0; i < candidates.length; i++) {
      inspectNode(candidates[i]);
    }
  }

  // 4. Post-Hydration rAF-Batched MutationObserver + Delayed Social-Bar Sweeps
  if (CFG.useMutationObserver) {
    const pendingNodes = new Set();
    let rafScheduled = false;
    let lastFlush = 0;
    let observerStarted = false;

    function flushQueue() {
      rafScheduled = false;
      const now = performance.now();
      if (now - lastFlush < CFG.throttleMs) {
        setTimeout(scheduleFlush, CFG.throttleMs - (now - lastFlush));
        return;
      }
      lastFlush = now;
      pendingNodes.forEach(function (node) {
        if (node.isConnected) scanSubtree(node);
      });
      pendingNodes.clear();
      scanDirectOverlays();
      scanTextBanners();
    }

    function scheduleFlush() {
      if (rafScheduled) return;
      rafScheduled = true;
      window.requestAnimationFrame(flushQueue);
    }

    const observer = new MutationObserver(function (mutations) {
      for (let i = 0; i < mutations.length; i++) {
        const added = mutations[i].addedNodes;
        for (let j = 0; j < added.length; j++) {
          if (added[j].nodeType === 1) {
            pendingNodes.add(added[j]);
          }
        }
      }
      if (pendingNodes.size > 0) scheduleFlush();
    });

    function startObserver() {
      if (observerStarted || !document.body) return;
      observerStarted = true;
      scanSubtree(document.body);
      scanDirectOverlays();
      scanTextBanners();
      observer.observe(document.body, { childList: true, subtree: true });
      // Catch delayed Adsterra/Monetag Social Bar pop-ups & SPA banners
      [600, 1500, 3000, 6000, 10000].forEach(function (delay) {
        setTimeout(function () {
          scanDirectOverlays();
          scanTextBanners();
        }, delay);
      });
    }

    function scheduleStartAfterHydration() {
      setTimeout(startObserver, 350);
    }

    if (document.readyState === 'complete') {
      scheduleStartAfterHydration();
    } else {
      window.addEventListener('load', scheduleStartAfterHydration, { once: true });
    }
  }
})();
`;
}
