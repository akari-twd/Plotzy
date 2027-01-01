/* Reelfren WebView Shield Engine - Injected at Document Start/End */
(function () {
  'use strict';
  // Never interfere with Cloudflare Managed Challenge / Turnstile verification pages
  try {
    const href = String(window.location.href || '');
    const title = String(document.title || '');
    if (
      /(__cf_chl|cdn-cgi\/challenge|challenges\.cloudflare\.com)/i.test(href) ||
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
    blockPopups: true,
    dynamicAdRemoval: true,
    stopRedirects: true,
    stripTracking: true,
    fakeNotifRemoval: true,
    clickjackingDetection: true,
    preserveAuthCaptcha: true,
    useMutationObserver: true,
    throttleMs: 120,
    minCoverageRatio: 0.60,
    minZIndex: 999,
    serverHosts: new Set(["reelfren.net","dramabox.dramafren.org","dramafren.org","temp.mobiflixhub.workers.dev","netout-app.pages.dev","dulotv.online","geminiflix.tuklasph.com","tuklasph.com","netplex.fun","cinejoymovies.org"]),
    blockedDomains: new Set(["doubleclick.net","googlesyndication.com","googleadservices.com","adservice.google.com","pagead2.googlesyndication.com","popads.net","popcash.net","propellerads.com","onclickmax.com","onclicksuper.com","exoclick.com","syndication.exoclick.com","juicyads.com","adsterra.com","highperformanceformat.com","monetag.com","alwingulla.com","clickadu.com","hilltopads.net","admaven.com","adcash.com","galaksion.com","evadav.com","pushground.com","richpush.co","trafficjunky.net","trafficstars.com","taboola.com","outbrain.com","mgid.com","revcontent.com","adnxs.com","rubiconproject.com","pubmatic.com","openx.net","criteo.com","criteo.net","amazon-adsystem.com","adsrvr.org","casalemedia.com","bidswitch.net","sharethrough.com","smartadserver.com","yieldmo.com","teads.tv","zedo.com","bidvertiser.com","infolinks.com","zeropark.com","rtmark.net","a-ads.com","mc.yandex.ru","scorecardresearch.com","quantserve.com","hotjar.com","fullstory.com","mouseflow.com","crazyegg.com","clarity.ms","ads-twitter.com","analytics.tiktok.com","pixel.facebook.com","connect.facebook.net","bat.bing.com","adroll.com","outbrainimg.com","trc.taboola.com","pl19843210.profitablegatecpm.com","profitablegatecpm.com","topcreativeformat.com","effectivegatecpm.com","acscdn.com","cdnondemand.org","dolohen.com","glizauvo.net","aarems.org","bancadeltempoidea.org","mamshirt.com","nresystems.com","directyp.org","storageimagedisplay.com","portalfluently.com","cloudvideosa.com","profitablecpmrate.com","highcpmgate.com","highcpmrevenuegate.com","adskeeper.com","adskeeper.co.uk","tsyndicate.com","tsyndicate.net","realsrv.com","magsrv.com","pemsrv.com","bidgear.com","pushame.com","inpagepush.com","onclickalgo.com","onclkds.com","onclasrv.com","onclickperformance.com","deloplen.com","exdynsrv.com","exosrv.com","dtscout.com","go2cloud.org","al5sm.com","ptaux.com","bvtpk.com","fpyf8.com","histats.com","amung.us","adsco.re","adspyglass.com","trafficfactory.biz","adnium.com","popunderjs.com","betteradsystem.com","twinrdsrv.com","twinrdengine.com","rtb-ads.com","popcash.com","propellerclick.com","wpadmngr.com","chaturbate.com","stripchat.com","bongacams.com","1xbet.com","melbet.com","betwinner.com","mostbet.com","adk2x.com","adxadserv.com","adexchangeclear.com","adsupply.com","bidglass.com","cdn77.org","clkrev.com","clksite.com","d2cmedia.ca","directrev.com","doublepimp.com","ero-advertising.com","go.oclasrv.com","go.onclasrv.com","go.padstm.com","intrev.co","jsc.mgid.com","liveadexchanger.com","mybestclick.net","oclasrv.com","onmarshtompor.com","padstm.com","plugrush.com","popmyads.com","poponclick.com","pops.pub","pushub.net","revjet.com","runative-syndicate.com","s.adskeeper.co.uk","smartpop.co","trackvoluum.com","voluumtrk.com","zpush.biz"]),
    trustedDomains: new Set(["reelfren.net","www.reelfren.net","challenges.cloudflare.com","turnstile.cloudflare.com","cloudflare.com","www.google.com","google.com","www.gstatic.com","gstatic.com","recaptcha.net","www.recaptcha.net","hcaptcha.com","js.hcaptcha.com","assets.hcaptcha.com","newassets.hcaptcha.com","api.hcaptcha.com","client-api.arkoselabs.com","arkoselabs.com","static.geetest.com","gcaptcha4.geetest.com","geetest.com","accounts.google.com","apis.google.com","oauth2.googleapis.com","identitytoolkit.googleapis.com","securetoken.googleapis.com","appleid.apple.com","github.com","discord.com","oauth.telegram.org","auth0.com","clerk.accounts.dev","cdn.jsdelivr.net"]),
    trackingParams: new Set(["utm_source","utm_medium","utm_campaign","utm_term","utm_content","utm_id","utm_source_platform","utm_creative_format","utm_marketing_tactic","fbclid","gclid","dclid","gbraid","wbraid","msclkid","yclid","ttclid","twclid","li_fat_id","mc_cid","mc_eid","igshid","_hsenc","_hsmi","hsCtaTracking","mkt_tok","vero_id","oly_anon_id","oly_enc_id","rb_clickid","s_cid","spm","ref_src","ref_url","aff_id","click_id","subid","trk"]),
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
      if (/recaptcha|hcaptcha|turnstile|cloudflare|arkoselabs|geetest|accounts\.google|appleid\.apple|discord\.com|oauth/i.test(src + ' ' + title)) {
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

  const FAKE_NOTIF_REGEX = /(allow notifications|click allow to continue|your device is infected|virus detected|claim your prize|congratulations|your reward|you(\s+have)?\s+won|spin to win|new message|1 unread|missed call|update your browser now|enable push to watch|adblock(er)? detected|disable (your )?ad ?block(er)?|turn off (your )?ad ?block(er)?|please disable ad ?block|using an ad ?block(er)?)/i;
  const BANNER_TEXT_REGEX = /(use\s+(the\s+)?google\s+chrome(\s+browser)?|smooth\s+watching\s+experience|open\s+in\s+(the\s+)?(google\s+)?chrome|switch\s+to\s+(the\s+)?(google\s+)?chrome|download\s+google\s+chrome|in-app\s+browser|adblock(er)?\s+detected|disable\s+(your\s+)?ad\s?block(er)?|turn\s+off\s+(your\s+)?ad\s?block(er)?)/i;
  const FAKE_PHONE_SMS_REGEX = /^\s*\+\d[\d\s\-()]{6,}/;
  const PUSH_BTN_PAIR_REGEX = /\b(close|cancel|block|decline|later)\b[\s\S]{0,40}\b(open|allow|claim|continue|install|view)\b/i;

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
