import {
  CheckCircle2,
  CloudUpload,
  Server,
  Sparkles,
  Trash2,
  AlertOctagon,
} from 'lucide-react';
import type {
  ConnectivityMode,
  QueuedSyncItem,
  ReconstructedInsight,
  ServerBenchmarkResponse,
} from '../types/datashadow';

interface ResultsPanelProps {
  insight: ReconstructedInsight | null;
  serverResponse: ServerBenchmarkResponse | null;
  queue: QueuedSyncItem[];
  connectivity: ConnectivityMode;
  onSyncQueue: () => void;
  onClearQueue: () => void;
}

const SOURCE_PILL = {
  LOCAL: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  REMOTE_COHORT: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  RECONSTRUCTED: 'bg-violet-50 text-violet-700 ring-violet-200',
};

export function ResultsPanel({
  insight,
  serverResponse,
  queue,
  connectivity,
  onSyncQueue,
  onClearQueue,
}: ResultsPanelProps) {
  const pendingCount = queue.filter((q) => q.status === 'QUEUED').length;

  return (
    <section className="flex flex-col gap-4">
      {/* Reconstructed Output */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-violet-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              4. Browser-Reconstructed Result
            </h2>
          </div>
          <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-bold text-violet-700 ring-1 ring-violet-200">
            RECONSTRUCTED LOCALLY
          </span>
        </div>

        {insight ? (
          <div className="space-y-3">
            <div className="rounded-xl bg-gradient-to-br from-slate-900 to-slate-800 p-4 text-white">
              <div className="text-xs font-medium text-emerald-300">
                {insight.primaryMetricLabel}
              </div>
              <div className="mt-1 text-2xl font-bold tracking-tight">
                {insight.primaryMetricValue}
              </div>
              <div className="mt-2 text-sm font-semibold text-slate-100">
                {insight.headline}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                {insight.summary}
              </p>
            </div>

            <div className="grid gap-2">
              {insight.secondaryMetrics.map((m) => (
                <div
                  key={m.label}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2"
                >
                  <div>
                    <div className="text-[11px] text-slate-500">{m.label}</div>
                    <div className="text-sm font-bold text-slate-900">{m.value}</div>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${
                      SOURCE_PILL[m.source]
                    }`}
                  >
                    {m.source}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-1.5 rounded-xl bg-emerald-50/70 p-3 ring-1 ring-emerald-200">
              <div className="text-xs font-semibold text-emerald-900">
                Actionable Guidance
              </div>
              {insight.recommendations.map((rec, idx) => (
                <div key={idx} className="flex items-start gap-1.5 text-xs text-emerald-800">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>{rec}</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
            Click <strong>Run Zero-Trust Evaluation</strong> to run local classification,
            minimization, remote cohort query, and browser reconstruction.
          </div>
        )}
      </div>

      {/* Server-Side Audit Receipt */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Server className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              5. Server Audit Receipt
            </h2>
          </div>
          {serverResponse && (
            <span className="font-mono text-[10px] text-slate-500">
              {serverResponse.receipt.receiptId}
            </span>
          )}
        </div>

        {serverResponse ? (
          <div className="space-y-2.5">
            <div
              className={`flex items-start gap-2 rounded-xl p-2.5 text-xs ring-1 ${
                serverResponse.receipt.rawPiiDetectedByServerGuard
                  ? 'bg-rose-50 text-rose-800 ring-rose-200'
                  : 'bg-emerald-50 text-emerald-800 ring-emerald-200'
              }`}
            >
              {serverResponse.receipt.rawPiiDetectedByServerGuard ? (
                <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              )}
              <div>
                <div className="font-semibold">
                  {serverResponse.receipt.mode} &bull;{' '}
                  {serverResponse.receipt.rawPiiDetectedByServerGuard
                    ? 'PII Leak Flagged!'
                    : 'Zero Raw PII Verified'}
                </div>
                <div className="mt-0.5 text-[11px]">
                  {serverResponse.receipt.serverNote}
                </div>
              </div>
            </div>

            <div>
              <div className="mb-1 text-[11px] font-medium text-slate-500">
                Exact JSON received by server ({serverResponse.receipt.receivedKeys.length}{' '}
                keys):
              </div>
              <pre className="max-h-40 overflow-auto rounded-xl bg-slate-950 p-3 text-[11px] text-indigo-200">
                {JSON.stringify(serverResponse.receipt.receivedPayload, null, 2)}
              </pre>
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            Waiting for evaluation to verify what reaches the server.
          </p>
        )}
      </div>

      {/* Offline / Restricted Sync Queue */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CloudUpload className="h-4 w-4 text-sky-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              Offline Resilience Queue
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            {pendingCount > 0 && connectivity !== 'OFFLINE' && (
              <button
                type="button"
                onClick={onSyncQueue}
                className="rounded-md bg-sky-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-sky-700"
              >
                Sync ({pendingCount})
              </button>
            )}
            {queue.length > 0 && (
              <button
                type="button"
                onClick={onClearQueue}
                title="Clear queue"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {queue.length === 0 ? (
          <p className="text-xs text-slate-500">
            Switch network to <strong>Offline</strong> and run an evaluation to see
            browser-first fallback &amp; deferred minimal sync.
          </p>
        ) : (
          <div className="max-h-36 space-y-1.5 overflow-y-auto">
            {queue.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1.5 text-[11px]"
              >
                <div>
                  <span className="font-semibold text-slate-800">
                    {item.scenarioId}
                  </span>
                  <span className="ml-2 text-slate-500">{item.bytes} B minimal</span>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    item.status === 'SYNCED'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  {item.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
