import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  Plus,
  RotateCcw,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import type { ApkProjectConfig, GeneratedFile, ShieldFeatureKey } from '../types/apkConfig';
import { SHIELD_FEATURES_META } from '../types/apkConfig';

interface BrowserShieldDrawerProps {
  config: ApkProjectConfig;
  files: GeneratedFile[];
  currentUrl: string;
  blockedSessionCount: number;
  strippedSessionCount: number;
  isExporting: boolean;
  lastExportSummary: string | null;
  onUpdateConfig: (updater: (prev: ApkProjectConfig) => ApkProjectConfig) => void;
  onResetDefaults: () => void;
  onDownloadZip: () => void;
  onClose: () => void;
}

type DrawerTab = 'shield' | 'export' | 'source';

export const BrowserShieldDrawer: React.FC<BrowserShieldDrawerProps> = ({
  config,
  files,
  currentUrl,
  blockedSessionCount,
  strippedSessionCount,
  isExporting,
  lastExportSummary,
  onUpdateConfig,
  onResetDefaults,
  onDownloadZip,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<DrawerTab>('shield');
  const [newAdDomain, setNewAdDomain] = useState('');
  const [selectedFilePath, setSelectedFilePath] = useState(
    files.find((f) => f.path.endsWith('MainActivity.kt'))?.path ?? files[0]?.path ?? ''
  );
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const activeFile = useMemo(
    () => files.find((f) => f.path === selectedFilePath) ?? files[0],
    [files, selectedFilePath]
  );

  const activeShieldsCount = SHIELD_FEATURES_META.filter(
    (item) => config.features[item.key]
  ).length;

  const toggleFeature = (key: ShieldFeatureKey) => {
    onUpdateConfig((prev) => ({
      ...prev,
      features: {
        ...prev.features,
        [key]: !prev.features[key],
      },
    }));
  };

  const handleAddAdDomain = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newAdDomain
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/.*$/, '');
    if (!cleaned || !cleaned.includes('.') || config.blockedDomains.includes(cleaned)) return;
    onUpdateConfig((prev) => ({
      ...prev,
      blockedDomains: [cleaned, ...prev.blockedDomains],
    }));
    setNewAdDomain('');
  };

  const handleCopyFile = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedPath(activeFile.path);
      setTimeout(() => setCopiedPath(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-label="Browser Shield and Android APK Export"
        className="relative z-10 w-full max-w-xl h-full bg-[#0E1320] border-l border-[#222A3F] text-slate-100 flex flex-col shadow-2xl"
      >
        {/* Top Header */}
        <div className="px-5 py-4 border-b border-[#1E2538] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Shield className="w-4 h-4 text-teal-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-white truncate">
                {config.appName} Shield & Android APK
              </h2>
              <p className="text-[11px] font-mono text-slate-400 truncate">{currentUrl}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shield drawer"
            className="p-1.5 text-slate-400 hover:text-white rounded-md hover:bg-[#192033] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented Tabs + Quick Export CTA */}
        <div className="px-5 py-3 border-b border-[#1E2538] bg-[#0B0F1A] flex flex-wrap items-center justify-between gap-3">
          <div role="tablist" className="inline-flex items-center gap-1 p-1 bg-[#131929] rounded-lg">
            {(
              [
                ['shield', 'Shield'],
                ['export', 'Build APK'],
                ['source', `Source (${files.length})`],
              ] as [DrawerTab, string][]
            ).map(([tabId, label]) => (
              <button
                key={tabId}
                type="button"
                role="tab"
                aria-selected={activeTab === tabId}
                onClick={() => setActiveTab(tabId)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tabId
                    ? 'bg-teal-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onDownloadZip}
            disabled={isExporting}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {isExporting ? 'Packaging...' : 'Export APK (.zip)'}
          </button>
        </div>

        {lastExportSummary && (
          <div className="px-5 py-2.5 bg-teal-950/60 border-b border-teal-800/60 text-xs text-teal-200 flex items-center gap-2">
            <Check className="w-3.5 h-3.5 text-teal-400 shrink-0" />
            <span className="truncate">{lastExportSummary}</span>
          </div>
        )}

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {activeTab === 'shield' && (
            <div className="space-y-6">
              {/* Session Counters */}
              <div className="grid grid-cols-3 border border-[#222A3F] rounded-xl divide-x divide-[#222A3F] bg-[#131826]">
                <div className="p-3.5">
                  <p className="text-[11px] text-slate-400">Active Shields</p>
                  <p className="mt-1 text-lg font-bold font-mono tabular-nums text-white">
                    {activeShieldsCount}/{SHIELD_FEATURES_META.length}
                  </p>
                </div>
                <div className="p-3.5">
                  <p className="text-[11px] text-slate-400">Blocked Rules</p>
                  <p className="mt-1 text-lg font-bold font-mono tabular-nums text-white">
                    {config.blockedDomains.length}
                  </p>
                </div>
                <div className="p-3.5">
                  <p className="text-[11px] text-slate-400">Session Events</p>
                  <p className="mt-1 text-lg font-bold font-mono tabular-nums text-teal-300">
                    {blockedSessionCount + strippedSessionCount}
                  </p>
                </div>
              </div>

              {/* Browser Mode Switch */}
              <div className="p-4 rounded-xl bg-[#131826] border border-[#242C3F] flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-white">
                    Browser Mode (Allow User-Tapped Links)
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Browse any non-ad website you tap or type while still blocking automatic
                    off-site redirects, pop-ups, and ad domains.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={config.browserMode}
                  onClick={() =>
                    onUpdateConfig((prev) => ({ ...prev, browserMode: !prev.browserMode }))
                  }
                  className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors shrink-0 cursor-pointer ${
                    config.browserMode ? 'bg-teal-600' : 'bg-slate-600'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                      config.browserMode ? 'translate-x-4.5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              {/* All 10 Shield Toggles */}
              <div className="border border-[#222A3F] rounded-xl divide-y divide-[#1E2538] bg-[#131826]">
                {SHIELD_FEATURES_META.map((item) => {
                  const enabled = config.features[item.key];
                  return (
                    <div
                      key={item.key}
                      className="px-4 py-3 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white">{item.title}</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">{item.summary}</p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        aria-label={`Toggle ${item.title}`}
                        onClick={() => toggleFeature(item.key)}
                        className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors shrink-0 cursor-pointer ${
                          enabled ? 'bg-teal-600' : 'bg-slate-600'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                            enabled ? 'translate-x-4.5' : 'translate-x-0.5'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Quick Custom Ad Domain Blocker */}
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-slate-200">
                  Custom Blocked Ad Domains ({config.blockedDomains.length})
                </p>
                <form onSubmit={handleAddAdDomain} className="flex gap-2">
                  <input
                    type="text"
                    value={newAdDomain}
                    onChange={(e) => setNewAdDomain(e.target.value)}
                    placeholder="ads.example.net"
                    className="flex-1 px-3 py-2 text-xs font-mono text-white bg-[#131929] border border-[#28314A] rounded-lg focus:outline-none focus:ring-1 focus:ring-teal-500"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-[#1F2940] hover:bg-[#2A3756] rounded-lg cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Block
                  </button>
                </form>
                <div className="max-h-36 overflow-y-auto border border-[#222A3F] rounded-lg divide-y divide-[#1E2538] bg-[#131826]">
                  {config.blockedDomains.slice(0, 20).map((domain) => (
                    <div
                      key={domain}
                      className="px-3 py-1.5 flex items-center justify-between text-xs"
                    >
                      <span className="font-mono text-slate-300 truncate">{domain}</span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateConfig((prev) => ({
                            ...prev,
                            blockedDomains: prev.blockedDomains.filter((d) => d !== domain),
                          }))
                        }
                        aria-label={`Remove ${domain}`}
                        className="text-slate-500 hover:text-red-400 p-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'export' && (
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-[#131826] border border-[#242C3F] space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white">Android APK Identity</h3>
                  <button
                    type="button"
                    onClick={onResetDefaults}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">App Name</label>
                    <input
                      type="text"
                      value={config.appName}
                      onChange={(e) =>
                        onUpdateConfig((prev) => ({ ...prev, appName: e.target.value }))
                      }
                      className="w-full px-3 py-1.5 text-xs text-white bg-[#0B0F1A] border border-[#28314A] rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Package ID</label>
                    <input
                      type="text"
                      value={config.packageName}
                      onChange={(e) =>
                        onUpdateConfig((prev) => ({ ...prev, packageName: e.target.value }))
                      }
                      className="w-full px-3 py-1.5 text-xs font-mono text-white bg-[#0B0F1A] border border-[#28314A] rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">FCM Channel ID</label>
                    <input
                      type="text"
                      value={config.fcmDefaultChannelId}
                      onChange={(e) =>
                        onUpdateConfig((prev) => ({
                          ...prev,
                          fcmDefaultChannelId: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-1.5 text-xs font-mono text-white bg-[#0B0F1A] border border-[#28314A] rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Observer Throttle (ms)
                    </label>
                    <input
                      type="number"
                      min={50}
                      max={400}
                      value={config.observerThrottleMs}
                      onChange={(e) =>
                        onUpdateConfig((prev) => ({
                          ...prev,
                          observerThrottleMs: Math.max(50, Number(e.target.value) || 120),
                        }))
                      }
                      className="w-full px-3 py-1.5 text-xs font-mono tabular-nums text-white bg-[#0B0F1A] border border-[#28314A] rounded-md"
                    />
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#131826] border border-[#242C3F] space-y-3 text-xs text-slate-300">
                <h3 className="text-sm font-semibold text-white">
                  Compile Your Installable .APK
                </h3>
                <p className="text-slate-400 leading-relaxed">
                  Export the ZIP archive to get the full Kotlin Android browser project (all{' '}
                  {config.servers.length} servers, right-side 10-button control rail, FCM push
                  notifications, and WebView Shield engine).
                </p>
                <ol className="list-decimal list-inside space-y-1.5 text-slate-300">
                  <li>
                    <strong className="text-white">Cloud Build (No Android Studio):</strong> Push
                    the extracted ZIP to GitHub and run the included{' '}
                    <code className="text-teal-300">build-apk.yml</code> workflow to download your{' '}
                    <code className="text-teal-300">.apk</code> artifact.
                  </li>
                  <li>
                    <strong className="text-white">Local Build:</strong> Open in Android Studio or
                    run <code className="text-teal-300">gradle assembleDebug</code>.
                  </li>
                  <li>
                    <strong className="text-white">Live Push:</strong> Place your Firebase{' '}
                    <code className="text-teal-300">google-services.json</code> in{' '}
                    <code className="text-teal-300">app/</code> before building.
                  </li>
                </ol>
                <button
                  type="button"
                  onClick={onDownloadZip}
                  disabled={isExporting}
                  className="w-full mt-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-500 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  {isExporting ? 'Packaging Project ZIP...' : 'Download Android APK Project (.zip)'}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'source' && activeFile && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <FileCode2 className="w-4 h-4 text-teal-400 shrink-0" />
                <select
                  aria-label="Select generated Android source file"
                  value={activeFile.path}
                  onChange={(e) => setSelectedFilePath(e.target.value)}
                  className="flex-1 min-w-0 px-3 py-2 text-xs font-mono text-white bg-[#131929] border border-[#28314A] rounded-lg focus:outline-none"
                >
                  {files.map((f) => (
                    <option key={f.path} value={f.path}>
                      {f.path}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleCopyFile}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-200 bg-[#192033] hover:bg-[#232D47] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedPath === activeFile.path ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-teal-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              <p className="text-[11px] text-slate-400">{activeFile.description}</p>
              <pre className="p-4 rounded-xl bg-[#070A12] border border-[#1E2538] text-[11px] font-mono text-slate-200 overflow-auto max-h-[520px] leading-relaxed whitespace-pre">
                {activeFile.content}
              </pre>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
