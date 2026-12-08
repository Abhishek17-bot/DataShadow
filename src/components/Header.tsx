import { ShieldCheck, Wifi, WifiOff, Gauge, AlertTriangle } from 'lucide-react';
import type { ConnectivityMode, PrivacyPolicy } from '../types/datashadow';

interface HeaderProps {
  connectivity: ConnectivityMode;
  onConnectivityChange: (mode: ConnectivityMode) => void;
  policy: PrivacyPolicy;
  onPolicyChange: (policy: PrivacyPolicy) => void;
  queuedCount: number;
}

export function Header({
  connectivity,
  onConnectivityChange,
  policy,
  onPolicyChange,
  queuedCount,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-emerald-400 shadow-sm">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-slate-900">DataShadow</h1>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                Zero-Trust Web
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Browser-first sensitive computation &bull; Minimal derived wire representation
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Connectivity Selector */}
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 text-xs">
            <span className="px-2 font-medium text-slate-500">Network:</span>
            {(
              [
                { id: 'ONLINE', label: 'Online', icon: Wifi },
                { id: 'RESTRICTED', label: 'Restricted', icon: Gauge },
                { id: 'OFFLINE', label: 'Offline', icon: WifiOff },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = connectivity === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onConnectivityChange(id)}
                  className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition ${
                    active
                      ? id === 'OFFLINE'
                        ? 'bg-amber-600 text-white shadow-sm'
                        : id === 'RESTRICTED'
                          ? 'bg-sky-600 text-white shadow-sm'
                          : 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                  {id === 'OFFLINE' && queuedCount > 0 && (
                    <span className="ml-0.5 rounded-full bg-white/20 px-1.5 text-[10px]">
                      {queuedCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Privacy Policy Selector */}
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 text-xs">
            <span className="px-2 font-medium text-slate-500">Mode:</span>
            {(
              [
                { id: 'STRICT_ZERO_TRUST', label: 'Strict Zero-Trust' },
                { id: 'BALANCED', label: 'Balanced' },
                { id: 'LEGACY_COMPARE', label: 'Legacy (Unsafe)' },
              ] as const
            ).map(({ id, label }) => {
              const active = policy === id;
              const isLegacy = id === 'LEGACY_COMPARE';
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onPolicyChange(id)}
                  className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                    active
                      ? isLegacy
                        ? 'bg-rose-600 text-white shadow-sm'
                        : 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isLegacy && <AlertTriangle className="h-3 w-3" />}
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </header>
  );
}
