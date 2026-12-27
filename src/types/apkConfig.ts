export type ShieldFeatureKey =
  | 'pushNotifications'
  | 'blockPopupsAndPopunders'
  | 'domainBlocking'
  | 'dynamicAdRemoval'
  | 'stopUnwantedRedirects'
  | 'stripTrackingParams'
  | 'fakeNotificationRemoval'
  | 'clickjackingDetection'
  | 'preserveLoginsAndCaptcha'
  | 'mutationObserverOptimization';

export interface ShieldFeatures {
  pushNotifications: boolean;
  blockPopupsAndPopunders: boolean;
  domainBlocking: boolean;
  dynamicAdRemoval: boolean;
  stopUnwantedRedirects: boolean;
  stripTrackingParams: boolean;
  fakeNotificationRemoval: boolean;
  clickjackingDetection: boolean;
  preserveLoginsAndCaptcha: boolean;
  mutationObserverOptimization: boolean;
}

export interface ServerEndpoint {
  id: string;
  label: string;
  url: string;
  enabled: boolean;
}

export interface ApkProjectConfig {
  appName: string;
  packageName: string;
  targetUrl: string;
  servers: ServerEndpoint[];
  versionName: string;
  versionCode: number;
  minSdk: number;
  targetSdk: number;
  themeColorHex: string;
  enableSideControlRail: boolean;
  browserMode: boolean;
  fcmDefaultChannelId: string;
  fcmDefaultChannelName: string;
  fcmTopic: string;
  observerThrottleMs: number;
  clickjackingMinCoveragePercent: number;
  clickjackingMinZIndex: number;
  maxRedirectsPerSecond: number;
  features: ShieldFeatures;
  blockedDomains: string[];
  trackingParams: string[];
  trustedAuthAndCaptchaDomains: string[];
}

export interface GeneratedFile {
  path: string;
  language: 'kotlin' | 'xml' | 'gradle' | 'javascript' | 'yaml' | 'markdown' | 'properties' | 'proguard';
  category: 'Android Source' | 'Shield Engine' | 'Push & Resources' | 'Build & CI';
  description: string;
  content: string;
}

export interface UrlTestResult {
  originalUrl: string;
  sanitizedUrl: string;
  host: string;
  verdict: 'allowed' | 'sanitized' | 'blocked_ad_domain' | 'blocked_redirect';
  reason: string;
  strippedParams: string[];
  matchedRule?: string;
}

export interface SimulationLogEntry {
  id: string;
  timestamp: string;
  category:
    | 'popup'
    | 'ad_domain'
    | 'ad_frame'
    | 'redirect'
    | 'tracking'
    | 'fake_notif'
    | 'clickjack'
    | 'auth_captcha'
    | 'push'
    | 'observer';
  action: 'blocked' | 'removed' | 'stripped' | 'preserved' | 'delivered';
  title: string;
  detail: string;
  latencyMs: number;
}

export const DEFAULT_BLOCKED_DOMAINS: string[] = [
  'doubleclick.net',
  'googlesyndication.com',
  'googleadservices.com',
  'adservice.google.com',
  'pagead2.googlesyndication.com',
  'popads.net',
  'popcash.net',
  'propellerads.com',
  'onclickmax.com',
  'onclicksuper.com',
  'exoclick.com',
  'syndication.exoclick.com',
  'juicyads.com',
  'adsterra.com',
  'highperformanceformat.com',
  'monetag.com',
  'alwingulla.com',
  'clickadu.com',
  'hilltopads.net',
  'admaven.com',
  'adcash.com',
  'galaksion.com',
  'evadav.com',
  'pushground.com',
  'richpush.co',
  'trafficjunky.net',
  'trafficstars.com',
  'taboola.com',
  'outbrain.com',
  'mgid.com',
  'revcontent.com',
  'adnxs.com',
  'rubiconproject.com',
  'pubmatic.com',
  'openx.net',
  'criteo.com',
  'criteo.net',
  'amazon-adsystem.com',
  'adsrvr.org',
  'casalemedia.com',
  'bidswitch.net',
  'sharethrough.com',
  'smartadserver.com',
  'yieldmo.com',
  'teads.tv',
  'zedo.com',
  'bidvertiser.com',
  'infolinks.com',
  'zeropark.com',
  'rtmark.net',
  'a-ads.com',
  'mc.yandex.ru',
  'scorecardresearch.com',
  'quantserve.com',
  'hotjar.com',
  'fullstory.com',
  'mouseflow.com',
  'crazyegg.com',
  'clarity.ms',
  'ads-twitter.com',
  'analytics.tiktok.com',
  'pixel.facebook.com',
  'connect.facebook.net',
  'bat.bing.com',
  'adroll.com',
  'outbrainimg.com',
  'trc.taboola.com',
  'pl19843210.profitablegatecpm.com',
  'profitablegatecpm.com',
  'topcreativeformat.com',
  'effectivegatecpm.com',
  'acscdn.com',
  'cdnondemand.org',
  'dolohen.com',
  'glizauvo.net',
  'aarems.org',
  'bancadeltempoidea.org',
  'mamshirt.com',
  'nresystems.com',
  'directyp.org',
  'storageimagedisplay.com',
  'portalfluently.com',
  'cloudvideosa.com',
  'profitablecpmrate.com',
  'highcpmgate.com',
  'highcpmrevenuegate.com',
  'adskeeper.com',
  'adskeeper.co.uk',
  'tsyndicate.com',
  'tsyndicate.net',
  'realsrv.com',
  'magsrv.com',
  'pemsrv.com',
  'bidgear.com',
  'pushame.com',
  'inpagepush.com',
  'onclickalgo.com',
  'onclkds.com',
  'onclasrv.com',
  'onclickperformance.com',
  'deloplen.com',
  'exdynsrv.com',
  'exosrv.com',
  'dtscout.com',
  'go2cloud.org',
  'al5sm.com',
  'ptaux.com',
  'bvtpk.com',
  'fpyf8.com',
  'histats.com',
  'amung.us',
  'adsco.re',
  'adspyglass.com',
  'trafficfactory.biz',
  'adnium.com',
  'popunderjs.com',
  'betteradsystem.com',
  'twinrdsrv.com',
  'twinrdengine.com',
  'rtb-ads.com',
  'popcash.com',
  'propellerclick.com',
  'wpadmngr.com',
  'chaturbate.com',
  'stripchat.com',
  'bongacams.com',
  '1xbet.com',
  'melbet.com',
  'betwinner.com',
  'mostbet.com',
  'adk2x.com',
  'adxadserv.com',
  'adexchangeclear.com',
  'adsupply.com',
  'bidglass.com',
  'cdn77.org',
  'clkrev.com',
  'clksite.com',
  'd2cmedia.ca',
  'directrev.com',
  'doublepimp.com',
  'ero-advertising.com',
  'go.oclasrv.com',
  'go.onclasrv.com',
  'go.padstm.com',
  'intrev.co',
  'jsc.mgid.com',
  'liveadexchanger.com',
  'mybestclick.net',
  'oclasrv.com',
  'onmarshtompor.com',
  'padstm.com',
  'plugrush.com',
  'popmyads.com',
  'poponclick.com',
  'pops.pub',
  'pushub.net',
  'revjet.com',
  'runative-syndicate.com',
  's.adskeeper.co.uk',
  'smartpop.co',
  'trackvoluum.com',
  'voluumtrk.com',
  'zpush.biz',
];

export const DEFAULT_TRACKING_PARAMS: string[] = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
  'utm_source_platform',
  'utm_creative_format',
  'utm_marketing_tactic',
  'fbclid',
  'gclid',
  'dclid',
  'gbraid',
  'wbraid',
  'msclkid',
  'yclid',
  'ttclid',
  'twclid',
  'li_fat_id',
  'mc_cid',
  'mc_eid',
  'igshid',
  '_hsenc',
  '_hsmi',
  'hsCtaTracking',
  'mkt_tok',
  'vero_id',
  'oly_anon_id',
  'oly_enc_id',
  'rb_clickid',
  's_cid',
  'spm',
  'ref_src',
  'ref_url',
  'aff_id',
  'click_id',
  'subid',
  'trk',
];

export const DEFAULT_TRUSTED_AUTH_DOMAINS: string[] = [
  'reelfren.net',
  'www.reelfren.net',
  'challenges.cloudflare.com',
  'turnstile.cloudflare.com',
  'cloudflare.com',
  'www.google.com',
  'google.com',
  'www.gstatic.com',
  'gstatic.com',
  'recaptcha.net',
  'www.recaptcha.net',
  'hcaptcha.com',
  'js.hcaptcha.com',
  'assets.hcaptcha.com',
  'newassets.hcaptcha.com',
  'api.hcaptcha.com',
  'client-api.arkoselabs.com',
  'arkoselabs.com',
  'static.geetest.com',
  'gcaptcha4.geetest.com',
  'geetest.com',
  'accounts.google.com',
  'apis.google.com',
  'oauth2.googleapis.com',
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'appleid.apple.com',
  'github.com',
  'discord.com',
  'oauth.telegram.org',
  'auth0.com',
  'clerk.accounts.dev',
  'cdn.jsdelivr.net',
];

export const DEFAULT_SERVERS: ServerEndpoint[] = [
  {
    id: 'reelfren',
    label: 'Reelfren (Primary)',
    url: 'https://reelfren.net',
    enabled: true,
  },
  {
    id: 'dramabox',
    label: 'DramaBox',
    url: 'https://dramabox.dramafren.org',
    enabled: true,
  },
  {
    id: 'mobiflixhub',
    label: 'MobiflixHub',
    url: 'https://temp.mobiflixhub.workers.dev/#home',
    enabled: true,
  },
  {
    id: 'netout',
    label: 'NetOut',
    url: 'https://netout-app.pages.dev/home',
    enabled: true,
  },
  {
    id: 'dulotv',
    label: 'DuloTV',
    url: 'https://dulotv.online',
    enabled: true,
  },
  {
    id: 'geminiflix',
    label: 'GeminiFlix',
    url: 'https://geminiflix.tuklasph.com/index.html',
    enabled: true,
  },
  {
    id: 'netplex',
    label: 'NetPlex',
    url: 'https://netplex.fun',
    enabled: true,
  },
  {
    id: 'cinejoy',
    label: 'CineJoy',
    url: 'https://cinejoymovies.org/home',
    enabled: true,
  },
];

export const DEFAULT_APK_CONFIG: ApkProjectConfig = {
  appName: 'Reelfren',
  packageName: 'net.reelfren.app',
  targetUrl: 'https://reelfren.net',
  servers: DEFAULT_SERVERS,
  versionName: '1.0.0',
  versionCode: 1,
  minSdk: 24,
  targetSdk: 35,
  themeColorHex: '#0B0E17',
  enableSideControlRail: true,
  browserMode: true,
  fcmDefaultChannelId: 'reelfren_updates',
  fcmDefaultChannelName: 'Reelfren Alerts & Updates',
  fcmTopic: 'reelfren_general',
  observerThrottleMs: 120,
  clickjackingMinCoveragePercent: 60,
  clickjackingMinZIndex: 999,
  maxRedirectsPerSecond: 3,
  features: {
    pushNotifications: true,
    blockPopupsAndPopunders: true,
    domainBlocking: true,
    dynamicAdRemoval: true,
    stopUnwantedRedirects: true,
    stripTrackingParams: true,
    fakeNotificationRemoval: true,
    clickjackingDetection: true,
    preserveLoginsAndCaptcha: true,
    mutationObserverOptimization: true,
  },
  blockedDomains: DEFAULT_BLOCKED_DOMAINS,
  trackingParams: DEFAULT_TRACKING_PARAMS,
  trustedAuthAndCaptchaDomains: DEFAULT_TRUSTED_AUTH_DOMAINS,
};

export interface FeatureMeta {
  key: ShieldFeatureKey;
  title: string;
  layer: string;
  summary: string;
  androidArtifact: string;
}

export const SHIELD_FEATURES_META: FeatureMeta[] = [
  {
    key: 'pushNotifications',
    title: 'Native Push Notifications',
    layer: 'FCM + Android 13+ Runtime Permission',
    summary:
      'Receives Firebase Cloud Messaging payloads with custom NotificationChannel support and opens deep links directly inside the Reelfren WebView.',
    androidArtifact: 'ReelfrenMessagingService.kt',
  },
  {
    key: 'blockPopupsAndPopunders',
    title: 'Pop-Up & Pop-Under Blocker',
    layer: 'WebChromeClient + JS window.open Trap',
    summary:
      'Disables unrequested multi-window creation in WebChromeClient and intercepts script-triggered pop-unders while preserving allowlisted OAuth dialogs.',
    androidArtifact: 'ShieldWebChromeClient.kt',
  },
  {
    key: 'domainBlocking',
    title: 'Ad Domain Blocking',
    layer: 'WebViewClient.shouldInterceptRequest',
    summary:
      'Evaluates subresource hosts and parent suffixes in O(1) time before bytes are fetched, returning empty HTTP 204 responses for known ad networks.',
    androidArtifact: 'AdDomainBlocker.kt',
  },
  {
    key: 'dynamicAdRemoval',
    title: 'Dynamic Ad Frame Removal',
    layer: 'DOM Scanner + Frame Classifier',
    summary:
      'Detects and strips dynamically injected ad iframes, sticky banners, and empty ad containers without disturbing native video players or site chrome.',
    androidArtifact: 'ShieldScriptInjector.kt',
  },
  {
    key: 'stopUnwantedRedirects',
    title: 'Unwanted Redirect Guard',
    layer: 'shouldOverrideUrlLoading + Gesture Check',
    summary:
      'Blocks cross-origin ad redirects, malicious intent:// or market:// hijacks, and rapid redirect loops lacking user tap gestures.',
    androidArtifact: 'RedirectGuard.kt',
  },
  {
    key: 'stripTrackingParams',
    title: 'Tracking Parameter Stripper',
    layer: 'Navigation URI Sanitizer',
    summary:
      'Removes marketing and click-tracking query keys (utm_*, fbclid, gclid, msclkid, etc.) while keeping session, OAuth, and search parameters intact.',
    androidArtifact: 'UrlSanitizer.kt',
  },
  {
    key: 'fakeNotificationRemoval',
    title: 'Fake Notification Removal',
    layer: 'DOM Heuristic + Notification API Stub',
    summary:
      'Neutralizes deceptive web push prompts, fake virus warnings, and spoofed system toast overlays injected by third-party scripts.',
    androidArtifact: 'ShieldScriptInjector.kt',
  },
  {
    key: 'clickjackingDetection',
    title: 'Clickjacking Overlay Detection',
    layer: 'Layout & Opacity Geometry Inspector',
    summary:
      'Identifies transparent or invisible full-viewport overlays (high z-index, low opacity, pointer-capturing traps) and strips pointer capture safely.',
    androidArtifact: 'ShieldScriptInjector.kt',
  },
  {
    key: 'preserveLoginsAndCaptcha',
    title: 'Login & CAPTCHA Compatibility',
    layer: 'Persistent Cookies + Auth/CAPTCHA Allowlist',
    summary:
      'Persists first- and third-party cookies via CookieManager, maintains DOM storage, and exempts Cloudflare Turnstile, reCAPTCHA, hCaptcha, and OAuth hosts.',
    androidArtifact: 'MainActivity.kt & AdDomainBlocker.kt',
  },
  {
    key: 'mutationObserverOptimization',
    title: 'Real-Time MutationObserver',
    layer: 'rAF-Batched Incremental DOM Watcher',
    summary:
      'Batches added DOM nodes inside requestAnimationFrame with configurable throttling so dynamic ads and traps are removed immediately with minimal CPU overhead.',
    androidArtifact: 'ShieldScriptInjector.kt',
  },
];
