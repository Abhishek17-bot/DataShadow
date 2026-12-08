import { Cpu, Globe, Shield, ArrowRightLeft, LockKeyhole } from 'lucide-react';
import type {
  ExecutionDecision,
  ExecutionTarget,
  PrivacyPolicy,
  WirePayloadComparison,
} from '../types/datashadow';

interface PipelineViewProps {
  decisions: ExecutionDecision[];
  wireComparison: WirePayloadComparison | null;
  policy: PrivacyPolicy;
}

const TARGET_STYLE: Record<
  ExecutionTarget,
  { label: string; badge: string; icon: typeof Cpu }
> = {
  LOCAL_ONLY: {
    label: 'LOCAL ONLY',
    badge: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
    icon: LockKeyhole,
  },
  LOCAL_TRANSFORM: {
    label: 'LOCAL TRANSFORM',
    badge: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
    icon: ArrowRightLeft,
  },
  REMOTE_MINIMAL: {
    label: 'REMOTE (MINIMAL)',
    badge: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200',
    icon: Globe,
  },
  LOCAL_FALLBACK_QUEUED: {
    label: 'OFFLINE CACHE + QUEUE',
    badge: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200',
    icon: Cpu,
  },
  LOCAL_RECONSTRUCT: {
    label: 'LOCAL RECONSTRUCT',
    badge: 'bg-violet-50 text-violet-700 ring-1 ring-violet-200',
    icon: Shield,
  },
  REMOTE_LEGACY: {
    label: 'REMOTE (RAW LEAK)',
    badge: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
    icon: Globe,
  },
};

export function PipelineView({
  decisions,
  wireComparison,
  policy,
}: PipelineViewProps) {
  const isLegacy = policy === 'LEGACY_COMPARE';

  return (
    <section className="flex flex-col gap-4">
      {/* KPI Minimization Summary */}
      {wireComparison && (
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
            <div className="text-[11px] font-medium text-slate-500">
              Sensitive Fields Exposed
            </div>
            <div
              className={`mt-1 text-xl font-bold ${
                wireComparison.piiFieldsExposed === 0
                  ? 'text-emerald-600'
                  : 'text-rose-600'
              }`}
            >
              {wireComparison.piiFieldsExposed} / {wireComparison.piiFieldsTotal}
            </div>
            <div className="text-[11px] text-slate-500">
              {wireComparison.piiFieldsProtected} protected locally
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
            <div className="text-[11px] font-medium text-slate-500">
              Payload Size Reduction
            </div>
            <div className="mt-1 text-xl font-bold text-slate-900">
              {wireComparison.reductionPercent}%
            </div>
            <div className="text-[11px] text-slate-500">
              {wireComparison.rawBytes} B &rarr; {wireComparison.transmittedBytes} B
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
            <div className="text-[11px] font-medium text-slate-500">
              Execution Split
            </div>
            <div className="mt-1 text-xl font-bold text-indigo-600">
              {
                decisions.filter(
                  (d) => d.target !== 'REMOTE_MINIMAL' && d.target !== 'REMOTE_LEGACY'
                ).length
              }{' '}
              / {decisions.length}
            </div>
            <div className="text-[11px] text-slate-500">steps kept on device</div>
          </div>
        </div>
      )}

      {/* Automatic Execution Decision Engine */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            2. Automatic Execution Decision Engine
          </h2>
          <span className="text-[11px] font-medium text-slate-500">
            Task-level routing
          </span>
        </div>

        <div className="space-y-2.5">
          {decisions.map((decision) => {
            const style = TARGET_STYLE[decision.target];
            const Icon = style.icon;
            return (
              <div
                key={decision.taskId}
                className="rounded-xl border border-slate-100 bg-slate-50/70 p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      {decision.taskName}
                    </div>
                    <div className="font-mono text-[10px] text-slate-500">
                      Class: {decision.computationClass}
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${style.badge}`}
                  >
                    <Icon className="h-3 w-3" />
                    {style.label}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600">{decision.rationale}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Raw vs Transmitted Wire Diff */}
      {wireComparison && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              3. Data Minimization (Wire Payload Inspector)
            </h2>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                isLegacy
                  ? 'bg-rose-100 text-rose-700'
                  : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              {isLegacy ? 'RAW PII EXPOSED' : 'ZERO RAW PII'}
            </span>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-600">
                <span>Raw Browser Vault (Local RAM)</span>
                <span>{wireComparison.rawBytes} bytes</span>
              </div>
              <pre className="max-h-56 overflow-auto rounded-xl bg-slate-900 p-3 text-[11px] leading-relaxed text-slate-200">
                {JSON.stringify(wireComparison.rawPayload, null, 2)}
              </pre>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-600">
                <span>
                  {isLegacy
                    ? 'Legacy Wire Payload (Unsafe)'
                    : 'Minimized Wire Payload (Sent)'}
                </span>
                <span>{wireComparison.transmittedBytes} bytes</span>
              </div>
              <pre
                className={`max-h-56 overflow-auto rounded-xl p-3 text-[11px] leading-relaxed ${
                  isLegacy
                    ? 'bg-rose-950 text-rose-200'
                    : 'bg-emerald-950 text-emerald-200'
                }`}
              >
                {JSON.stringify(wireComparison.transmittedPayload, null, 2)}
              </pre>
            </div>
          </div>

          {/* Field Transformation Ledger */}
          <div className="mt-3 space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Field-by-Field Transformation Trace
            </div>
            <div className="max-h-48 space-y-1 overflow-y-auto pr-1">
              {wireComparison.traces.map((t) => (
                <div
                  key={t.key}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1.5 text-[11px]"
                >
                  <div className="min-w-0">
                    <span className="font-mono font-semibold text-slate-800">
                      {t.key}
                    </span>
                    <span className="mx-1 text-slate-400">&rarr;</span>
                    {t.blocked ? (
                      <span className="font-semibold text-rose-600">
                        BLOCKED ON DEVICE
                      </span>
                    ) : (
                      <span className="font-mono text-emerald-700">
                        {t.outputKey}: {String(t.outputValue)}
                      </span>
                    )}
                    <div className="truncate text-[10px] text-slate-500">
                      {t.explanation}
                    </div>
                  </div>
                  <span className="shrink-0 rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-600 ring-1 ring-slate-200">
                    {t.strategy}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
