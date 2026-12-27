import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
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
import { generateAndroidProject } from './engine/androidGenerator';
import { downloadAndroidProjectZip } from './engine/zipExporter';
import { evaluateUrlRequest, extractPrimaryHost } from './engine/shieldRuntime';
import { BrowserServersDrawer } from './components/BrowserServersDrawer';
import { BrowserShieldDrawer } from './components/BrowserShieldDrawer';

const STORAGE_KEY = 'reelfren_browser_config_v4';
const APP_ICON_PATH = '/src/assets/images/reelfren_app_icon_1798373712040.jpg';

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
  const [shieldDrawerOpen, setShieldDrawerOpen] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [blockedSessionCount, setBlockedSessionCount] = useState(0);
  const [strippedSessionCount, setStrippedSessionCount] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const [lastExportSummary, setLastExportSummary] = useState<string | null>(null);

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

  const generatedFiles = useMemo(() => generateAndroidProject(config), [config]);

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
      setBlockedSessionCount((c) => c + 1);
      showToast(`Shield blocked ${evaluation.host}`);
      return;
    }

    const finalUrl = evaluation.sanitizedUrl;
    if (evaluation.strippedParams.length > 0) {
      setStrippedSessionCount((c) => c + evaluation.strippedParams.length);
      showToast(`Stripped ${evaluation.strippedParams.length} tracking params`);
    } else if (label) {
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

  const handleScrollAttempt = (direction: 'up' | 'down') => {
    try {
      iframeRef.current?.contentWindow?.scrollBy({
        top: direction === 'up' ? -360 : 360,
        behavior: 'smooth',
      });
    } catch {
      // Cross-origin iframes prevent parent JS scrolling in desktop web preview;
      // in the compiled Android APK, MainActivity.kt calls native webView.pageUp/pageDown.
      showToast(
        direction === 'up'
          ? 'Scroll Up (native WebView.pageUp in APK)'
          : 'Scroll Down (native WebView.pageDown in APK)'
      );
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

  const handleDownloadZip = async () => {
    setIsExporting(true);
    try {
      const result = await downloadAndroidProjectZip(config, APP_ICON_PATH);
      const summary = `Exported ${result.filename} (${result.fileCount} files, ${result.sizeKb} KB)`;
      setLastExportSummary(summary);
      showToast(summary);
    } catch {
      showToast('Failed to export Android project ZIP');
    } finally {
      setIsExporting(false);
    }
  };

  const handleResetDefaults = () => {
    setConfig(DEFAULT_APK_CONFIG);
    setLastExportSummary(null);
    showToast('Restored default browser & shield settings');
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
            onClick={() => handleScrollAttempt('up')}
            title="Scroll Up"
            aria-label="Scroll Up"
            className="flex-1 min-h-0 rounded-lg bg-[#131826] hover:bg-[#1D2438] border border-[#242C3F] flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
          >
            <ArrowUp className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => handleScrollAttempt('down')}
            title="Scroll Down"
            aria-label="Scroll Down"
            className="flex-1 min-h-0 rounded-lg bg-[#131826] hover:bg-[#1D2438] border border-[#242C3F] flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
          >
            <ArrowDown className="w-4 h-4" />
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
              setShieldDrawerOpen(false);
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
              setShieldDrawerOpen((open) => !open);
            }}
            title="Shield Settings & Export Android APK"
            aria-label="Shield Settings and Export Android APK"
            className={`flex-1 min-h-0 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
              shieldDrawerOpen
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

      {/* Shield Controls & Android APK Export Drawer (Info Button) */}
      {shieldDrawerOpen && (
        <BrowserShieldDrawer
          config={config}
          files={generatedFiles}
          currentUrl={currentUrl}
          blockedSessionCount={blockedSessionCount}
          strippedSessionCount={strippedSessionCount}
          isExporting={isExporting}
          lastExportSummary={lastExportSummary}
          onUpdateConfig={setConfig}
          onResetDefaults={handleResetDefaults}
          onDownloadZip={handleDownloadZip}
          onClose={() => setShieldDrawerOpen(false)}
        />
      )}
    </div>
  );
}
