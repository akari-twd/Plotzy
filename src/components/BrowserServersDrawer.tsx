import React, { useState } from 'react';
import { Check, Globe, Plus, Star, Trash2, X } from 'lucide-react';
import type { ApkProjectConfig } from '../types/apkConfig';
import { extractPrimaryHost } from '../engine/shieldRuntime';

interface BrowserServersDrawerProps {
  config: ApkProjectConfig;
  currentUrl: string;
  activeServerId: string | null;
  onSelectServer: (id: string, url: string, label: string) => void;
  onUpdateConfig: (updater: (prev: ApkProjectConfig) => ApkProjectConfig) => void;
  onClose: () => void;
}

export const BrowserServersDrawer: React.FC<BrowserServersDrawerProps> = ({
  config,
  currentUrl,
  activeServerId,
  onSelectServer,
  onUpdateConfig,
  onClose,
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [addError, setAddError] = useState<string | null>(null);

  const handleAddServer = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newUrl.trim();
    if (!trimmed) {
      setAddError('Enter a server URL.');
      return;
    }
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    let host: string;
    try {
      host = new URL(normalized).hostname;
    } catch {
      setAddError('Enter a valid URL.');
      return;
    }
    const label = newLabel.trim() || host;
    const id = `${host.replace(/[^a-z0-9]/gi, '').slice(0, 14)}_${Date.now().toString(36)}`;
    setAddError(null);
    onUpdateConfig((prev) => ({
      ...prev,
      servers: [...prev.servers, { id, label, url: normalized, enabled: true }],
    }));
    setNewLabel('');
    setNewUrl('');
    setShowAddForm(false);
  };

  const handleSetDefault = (url: string) => {
    onUpdateConfig((prev) => ({
      ...prev,
      targetUrl: url,
    }));
  };

  const handleRemoveServer = (id: string) => {
    onUpdateConfig((prev) => {
      if (prev.servers.length <= 1) return prev;
      const next = prev.servers.filter((s) => s.id !== id);
      const removed = prev.servers.find((s) => s.id === id);
      return {
        ...prev,
        targetUrl: removed?.url === prev.targetUrl ? next[0].url : prev.targetUrl,
        servers: next,
      };
    });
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
        aria-label="Select Server"
        className="relative z-10 w-full max-w-sm h-full bg-[#0E1320] border-l border-[#222A3F] text-slate-100 flex flex-col shadow-2xl"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#1E2538] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Globe className="w-4 h-4 text-teal-400 shrink-0" />
            <h2 className="text-sm font-semibold text-white truncate">Select Server</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close server switcher"
            className="p-1.5 text-slate-400 hover:text-white rounded-md hover:bg-[#192033] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Server List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-300">
              Servers ({config.servers.length})
            </span>
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-400 hover:text-teal-300 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {showAddForm ? 'Cancel' : 'Add Server'}
            </button>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleAddServer}
              className="p-3.5 rounded-lg bg-[#131929] border border-[#28314A] space-y-2.5"
            >
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="Server name"
                className="w-full px-3 py-2 text-xs text-white bg-[#0B0F1A] border border-[#28314A] rounded-md focus:outline-none focus:ring-1 focus:ring-teal-500"
              />
              <input
                type="text"
                value={newUrl}
                onChange={(e) => {
                  setNewUrl(e.target.value);
                  if (addError) setAddError(null);
                }}
                placeholder="https://example.com"
                className="w-full px-3 py-2 text-xs font-mono text-white bg-[#0B0F1A] border border-[#28314A] rounded-md focus:outline-none focus:ring-1 focus:ring-teal-500"
              />
              {addError && <p className="text-xs text-red-400">{addError}</p>}
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-500 rounded-md cursor-pointer"
                >
                  Save Server
                </button>
              </div>
            </form>
          )}

          <div className="space-y-2">
            {config.servers.map((server) => {
              const isActive =
                activeServerId === server.id ||
                extractPrimaryHost(currentUrl) === extractPrimaryHost(server.url);
              const isHome =
                server.url.trim().toLowerCase() === config.targetUrl.trim().toLowerCase();

              return (
                <div
                  key={server.id}
                  className={`rounded-xl border transition-colors ${
                    isActive
                      ? 'bg-[#152430] border-teal-500/60'
                      : 'bg-[#131826] border-[#242C3F] hover:border-[#34405C]'
                  }`}
                >
                  <div className="p-3.5 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectServer(server.id, server.url, server.label);
                        onClose();
                      }}
                      className="flex-1 text-left min-w-0 cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-white truncate">
                          {server.label}
                        </span>
                        {isActive && <Check className="w-3.5 h-3.5 text-teal-400 shrink-0" />}
                      </div>
                      <p className="text-xs font-mono text-slate-400 truncate mt-0.5">
                        {extractPrimaryHost(server.url)}
                      </p>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <a
                        href={server.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`Open ${server.label} directly`}
                        aria-label={`Open ${server.label} in new tab`}
                        className="px-2 py-1 text-[11px] font-medium text-slate-400 hover:text-white hover:bg-[#1E263B] rounded-md transition-colors"
                      >
                        Open
                      </a>
                      <button
                        type="button"
                        onClick={() => handleSetDefault(server.url)}
                        title={isHome ? 'Default Home Server' : 'Set as Home Server'}
                        aria-label={`Set ${server.label} as Home Server`}
                        className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                          isHome
                            ? 'text-amber-400'
                            : 'text-slate-500 hover:text-slate-200 hover:bg-[#1E263B]'
                        }`}
                      >
                        <Star className={`w-3.5 h-3.5 ${isHome ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveServer(server.id)}
                        disabled={config.servers.length <= 1}
                        title="Remove server"
                        aria-label={`Remove ${server.label}`}
                        className="p-1.5 text-slate-500 hover:text-red-400 disabled:opacity-30 rounded-md hover:bg-[#1E263B] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[#1E2538] bg-[#0B0F1A] text-[11px] text-slate-400 leading-relaxed">
          If a server shows "refused to connect" in this web preview, that website blocks browser
          iframes via <span className="font-mono text-slate-300">X-Frame-Options</span> or
          Cloudflare. All {config.servers.length} servers load normally inside the compiled native
          Android APK WebView (tap <span className="text-slate-200 font-semibold">ⓘ</span> to export
          the APK project).
        </div>
      </aside>
    </div>
  );
};
