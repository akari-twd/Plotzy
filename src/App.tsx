import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Globe,
  Home,
  Info,
  RotateCw,
  Smartphone,
  X,
} from 'lucide-react';
import { DEFAULT_APK_CONFIG, DEFAULT_SERVERS, type ApkProjectConfig } from './types/apkConfig';
import { evaluateUrlRequest, extractPrimaryHost } from './engine/shieldRuntime';
import { BrowserServersDrawer } from './components/BrowserServersDrawer';

const STORAGE_KEY = 'reelfren_browser_config_v4';

function loadSavedConfig(): ApkProjectConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_APK_CONFIG;
    const parsed = JSON.parse(raw) as Partial<ApkProjectConfig>;
    return {
      ...DEFAULT_APK_CONFIG,
      ...parsed,
      enableSideControlRail:
        typeof parsed.enableSideControlRail === 'boolean'
          ? parsed.enableSideControlRail
          : true,
      browserMode: typeof parsed.browserMode === 'boolean' ? parsed.browserMode : true,
      servers:
        Array.isArray(parsed.servers) && parsed.servers.length > 0
          ? parsed.servers
          : DEFAULT_SERVERS,
      features: {
        ...DEFAULT_APK_CONFIG.features,
        ...(parsed.features ?? {}),
      },
      blockedDomains: Array.isArray(parsed.blockedDomains)
        ? parsed.blockedDomains
        : DEFAULT_APK_CONFIG.blockedDomains,
      trackingParams: Array.isArray(parsed.trackingParams)
        ? parsed.trackingParams
        : DEFAULT_APK_CONFIG.trackingParams,
      trustedAuthAndCaptchaDomains: Array.isArray(parsed.trustedAuthAndCaptchaDomains)
        ? parsed.trustedAuthAndCaptchaDomains
        : DEFAULT_APK_CONFIG.trustedAuthAndCaptchaDomains,
    };
  } catch {
    return DEFAULT_APK_CONFIG;
  }
}

export default function App() {
  const [config, setConfig] = useState<ApkProjectConfig>(() => loadSavedConfig());
  const [historyStack, setHistoryStack] = useState<string[]>(() => [loadSavedConfig().targetUrl]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [activeServerId, setActiveServerId] = useState<string | null>('reelfren');
  const [reloadKey, setReloadKey] = useState(0);
  const [isLoadingFrame, setIsLoadingFrame] = useState(true);

  const [railVisible, setRailVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [serversDrawerOpen, setServersDrawerOpen] = useState(false);
  const [infoModalOpen, setInfoModalOpen] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const currentUrl = historyStack[historyIndex] ?? config.targetUrl;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage errors
    }
  }, [config]);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const showToast = (message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  };

  const navigateToUrl = (rawUrl: string, serverId: string | null = null, label?: string) => {
    let normalized = rawUrl.trim();
    if (!normalized) return;

    if (!/^https?:\/\//i.test(normalized)) {
      if (normalized.includes('.') && !normalized.includes(' ')) {
        normalized = `https://${normalized}`;
      } else {
        normalized = `https://duckduckgo.com/?q=${encodeURIComponent(normalized)}`;
      }
    }

    const evaluation = evaluateUrlRequest(normalized, config, {
      hasUserGesture: true,
      isMainFrame: true,
    });

    if (
      evaluation.verdict === 'blocked_ad_domain' ||
      evaluation.verdict === 'blocked_redirect'
    ) {
      showToast(`Blocked ${evaluation.host}`);
      return;
    }

    const finalUrl = evaluation.sanitizedUrl;
    if (label) {
      showToast(`Loaded ${label}`);
    }

    setActiveServerId(serverId);
    setIsLoadingFrame(true);
    setHistoryStack((prev) => {
      const sliced = prev.slice(0, historyIndex + 1);
      if (sliced[sliced.length - 1] === finalUrl) return sliced;
      return [...sliced, finalUrl];
    });
    setHistoryIndex((prev) => (historyStack[prev] === finalUrl ? prev : prev + 1));
    setReloadKey((k) => k + 1);
  };

  const handleBack = () => {
    if (historyIndex > 0) {
      setIsLoadingFrame(true);
      setHistoryIndex((i) => i - 1);
      setReloadKey((k) => k + 1);
    }
  };

  const handleForward = () => {
    if (historyIndex < historyStack.length - 1) {
      setIsLoadingFrame(true);
      setHistoryIndex((i) => i + 1);
      setReloadKey((k) => k + 1);
    }
  };

  const handleReload = () => {
    setIsLoadingFrame(true);
    setReloadKey((k) => k + 1);
    showToast(`Reloading ${extractPrimaryHost(currentUrl)}`);
  };

  const handleHome = () => {
    const homeServer =
      config.servers.find(
        (s) => s.url.trim().toLowerCase() === config.targetUrl.trim().toLowerCase()
      ) ?? config.servers[0];
    navigateToUrl(
      homeServer?.url ?? config.targetUrl,
      homeServer?.id ?? null,
      homeServer?.label ?? config.appName
    );
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      setIsFullscreen((prev) => !prev);
      showToast('Toggled orientation / fullscreen mode');
    }
  };

  // Enforce pop-up blocking and top-redirect blocking via valid iframe sandbox tokens
  const iframeSandbox = [
    'allow-scripts',
    'allow-same-origin',
    'allow-forms',
    'allow-presentation',
    'allow-storage-access-by-user-activation',
    ...(!config.features.blockPopupsAndPopunders ? ['allow-popups'] : []),
    ...(!config.features.stopUnwantedRedirects ? ['allow-top-navigation-by-user-activation'] : []),
  ].join(' ');

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[#0B0E17] text-slate-100 select-none">
      {/* Main Full-Bleed Browser Viewport */}
      <main className="relative flex-1 min-w-0 h-full bg-[#0B0E17]">
        {isLoadingFrame && (
          <div
            aria-label="Loading page"
            className="absolute top-0 inset-x-0 z-20 h-0.5 bg-teal-400 animate-pulse"
          />
        )}

        <iframe
          ref={iframeRef}
          key={`${currentUrl}-${reloadKey}`}
          src={currentUrl}
          title={`${config.appName} Browser Viewport`}
          sandbox={iframeSandbox}
          referrerPolicy="strict-origin-when-cross-origin"
          allow="fullscreen; autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
          onLoad={() => setIsLoadingFrame(false)}
          className="w-full h-full border-0 bg-[#0B0E17]"
        />

        {/* Subtle Transient Toast */}
        {toastMessage && (
          <div className="pointer-events-none absolute bottom-4 left-4 z-30 px-3.5 py-2 rounded-lg bg-[#131826]/95 border border-[#2A344F] text-xs font-medium text-slate-100 shadow-lg">
            {toastMessage}
          </div>
        )}

        {/* Right-Edge Restore Handle when Rail is Collapsed */}
        {!railVisible && (
          <button
            type="button"
            onClick={() => setRailVisible(true)}
            title="Show control rail"
            aria-label="Show right control rail"
            className="absolute right-0 top-1/2 -translate-y-1/2 z-30 w-6 h-14 rounded-l-lg bg-[#131826]/95 hover:bg-[#1D253B] border border-r-0 border-[#28324C] text-slate-200 flex items-center justify-center shadow-lg transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}
      </main>

      {/* Right-Side 10-Button Floating Control Rail (Matching Screenshot) */}
      {railVisible && (
        <aside
          aria-label="Browser navigation rail"
          className="w-12 sm:w-14 shrink-0 h-full bg-[#0B0E17] border-l border-[#1A2032] p-1.5 flex flex-col gap-1.5"
        >
          <button
            type="button"
            onClick={handleBack}
            disabled={historyIndex === 0}
            title="Back"
            aria-label="Back"
            className="flex-1 min-h-0 rounded-lg bg-[#131826] hover:bg-[#1D2438] disabled:opacity-40 border border-[#242C3F] flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleForward}
            disabled={historyIndex >= historyStack.length - 1}
            title="Forward"
            aria-label="Forward"
            className="flex-1 min-h-0 rounded-lg bg-[#131826] hover:bg-[#1D2438] disabled:opacity-40 border border-[#242C3F] flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleReload}
            title="Reload"
            aria-label="Reload"
            className="flex-1 min-h-0 rounded-lg bg-[#131826] hover:bg-[#1D2438] border border-[#242C3F] flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
          >
            <RotateCw className={`w-4 h-4 ${isLoadingFrame ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={handleHome}
            title="Home"
            aria-label="Home"
            className="flex-1 min-h-0 rounded-lg bg-[#131826] hover:bg-[#1D2438] border border-[#242C3F] flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setInfoModalOpen(false);
              setServersDrawerOpen((open) => !open);
            }}
            title="Switch Server"
            aria-label="Switch Server"
            className={`flex-1 min-h-0 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
              serversDrawerOpen
                ? 'bg-teal-600 border-teal-400 text-white'
                : 'bg-[#131826] hover:bg-[#1D2438] border-[#242C3F] text-slate-200'
            }`}
          >
            <Globe className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setRailVisible(false)}
            title="Hide Control Rail"
            aria-label="Hide Control Rail"
            className="flex-1 min-h-0 rounded-lg bg-[#131826] hover:bg-[#1D2438] border border-[#242C3F] flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            title="Toggle Fullscreen / Rotation"
            aria-label="Toggle Fullscreen"
            className={`flex-1 min-h-0 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
              isFullscreen
                ? 'bg-teal-600 border-teal-400 text-white'
                : 'bg-[#131826] hover:bg-[#1D2438] border-[#242C3F] text-slate-200'
            }`}
          >
            <Smartphone className="w-4 h-4 rotate-45" />
          </button>

          <button
            type="button"
            onClick={() => {
              setServersDrawerOpen(false);
              setInfoModalOpen((open) => !open);
            }}
            title="App Info"
            aria-label="App Info"
            className={`flex-1 min-h-0 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
              infoModalOpen
                ? 'bg-teal-600 border-teal-400 text-white'
                : 'bg-[#131826] hover:bg-[#1D2438] border-[#242C3F] text-slate-200'
            }`}
          >
            <Info className="w-4 h-4" />
          </button>
        </aside>
      )}

      {/* Server Switcher Drawer (Globe Button) */}
      {serversDrawerOpen && (
        <BrowserServersDrawer
          config={config}
          currentUrl={currentUrl}
          activeServerId={activeServerId}
          onSelectServer={(id, url, label) => navigateToUrl(url, id, label)}
          onUpdateConfig={setConfig}
          onClose={() => setServersDrawerOpen(false)}
        />
      )}

      {/* Compact App Info Modal (Info Button) */}
      {infoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
            onClick={() => setInfoModalOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-label="App Info"
            className="relative z-10 w-full max-w-xs rounded-2xl bg-[#0E1320] border border-[#222A3F] p-5 text-slate-100 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-white">{config.appName}</h2>
              <button
                type="button"
                onClick={() => setInfoModalOpen(false)}
                aria-label="Close info"
                className="p-1 text-slate-400 hover:text-white rounded-md hover:bg-[#192033] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5 text-xs text-slate-300">
              <p>
                <span className="text-slate-400">Server: </span>
                <span className="font-mono text-white">{extractPrimaryHost(currentUrl)}</span>
              </p>
              <p>
                <span className="text-slate-400">Version: </span>
                <span className="font-mono text-white">{config.versionName}</span>
              </p>
              <p className="text-slate-400 pt-1">
                Ad, pop-up, redirect, tracker, and clickjacking protection active. Logins and
                CAPTCHAs are preserved.
              </p>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setInfoModalOpen(false)}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-500 rounded-lg transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
