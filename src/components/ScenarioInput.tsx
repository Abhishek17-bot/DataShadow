import { Lock, Play, RefreshCw, ShieldAlert } from 'lucide-react';
import { SCENARIOS } from '../engine/scenarios';
import type {
  FieldClassification,
  ScenarioId,
  SensitivityLevel,
} from '../types/datashadow';

interface ScenarioInputProps {
  scenarioId: ScenarioId;
  onScenarioChange: (id: ScenarioId) => void;
  formData: Record<string, string | number | boolean>;
  onFieldChange: (key: string, value: string | number) => void;
  customJsonText: string;
  customJsonError: string | null;
  onCustomJsonChange: (text: string) => void;
  classifications: FieldClassification[];
  onEvaluate: () => void;
  onReset: () => void;
  isEvaluating: boolean;
}

const SENSITIVITY_BADGE: Record<
  SensitivityLevel,
  { label: string; classes: string }
> = {
  CRITICAL_PII: {
    label: 'CRITICAL PII',
    classes: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
  },
  HIGH_SENSITIVE: {
    label: 'HIGH SENSITIVE',
    classes: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  },
  MODERATE: {
    label: 'MODERATE',
    classes: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200',
  },
  PUBLIC: {
    label: 'PUBLIC',
    classes: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  },
};

export function ScenarioInput({
  scenarioId,
  onScenarioChange,
  formData,
  onFieldChange,
  customJsonText,
  customJsonError,
  onCustomJsonChange,
  classifications,
  onEvaluate,
  onReset,
  isEvaluating,
}: ScenarioInputProps) {
  const scenario = SCENARIOS[scenarioId];
  const classMap = new Map(classifications.map((c) => [c.key, c]));

  return (
    <section className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Scenario Tabs */}
      <div className="border-b border-slate-200 p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              1. Local Browser Vault (Raw Input)
            </h2>
          </div>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          >
            <RefreshCw className="h-3 w-3" />
            Reset
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
          {(Object.keys(SCENARIOS) as ScenarioId[]).map((id) => {
            const active = scenarioId === id;
            const label =
              id === 'fintech_loan'
                ? 'FinTech Loan'
                : id === 'health_triage'
                  ? 'Health Triage'
                  : 'Custom JSON';
            return (
              <button
                key={id}
                type="button"
                onClick={() => onScenarioChange(id)}
                className={`rounded-lg px-2 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <p className="mt-2.5 text-xs text-slate-600">{scenario.subtitle}</p>
      </div>

      {/* Inputs + Live Classification Badges */}
      <div className="flex-1 space-y-3 p-4">
        {scenarioId !== 'custom_json' ? (
          scenario.fields.map((field) => {
            const cls = classMap.get(field.key);
            const badge = cls ? SENSITIVITY_BADGE[cls.sensitivity] : null;
            return (
              <div key={field.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={`field-${field.key}`}
                    className="text-xs font-medium text-slate-700"
                  >
                    {field.label}
                  </label>
                  {badge && (
                    <span
                      title={cls?.reasons.join(' • ')}
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold tracking-wide ${badge.classes}`}
                    >
                      {badge.label}
                    </span>
                  )}
                </div>
                <input
                  id={`field-${field.key}`}
                  type={field.type}
                  value={String(formData[field.key] ?? '')}
                  onChange={(e) =>
                    onFieldChange(
                      field.key,
                      field.type === 'number'
                        ? Number(e.target.value || 0)
                        : e.target.value
                    )
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm text-slate-900 transition focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
                {cls && (
                  <p className="text-[11px] text-slate-500">
                    {cls.reasons[0]} &rarr;{' '}
                    <span className="font-mono font-medium text-slate-700">
                      {cls.recommendedTransform}
                    </span>
                  </p>
                )}
              </div>
            );
          })
        ) : (
          <div className="space-y-3">
            <label
              htmlFor="custom-json-editor"
              className="block text-xs font-medium text-slate-700"
            >
              Editable JSON Payload (auto-classified live)
            </label>
            <textarea
              id="custom-json-editor"
              rows={9}
              value={customJsonText}
              onChange={(e) => onCustomJsonChange(e.target.value)}
              spellCheck={false}
              className="w-full rounded-xl border border-slate-200 bg-slate-950 p-3 font-mono text-xs text-emerald-300 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
            {customJsonError && (
              <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 ring-1 ring-rose-200">
                {customJsonError}
              </p>
            )}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Detected Fields ({classifications.length})
              </div>
              <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                {classifications.map((cls) => {
                  const badge = SENSITIVITY_BADGE[cls.sensitivity];
                  return (
                    <div
                      key={cls.key}
                      className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1.5 text-xs"
                    >
                      <div className="min-w-0 truncate">
                        <span className="font-mono font-semibold text-slate-800">
                          {cls.key}
                        </span>
                        <span className="ml-1.5 text-[11px] text-slate-500">
                          ({cls.recommendedTransform})
                        </span>
                      </div>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${badge.classes}`}
                      >
                        {badge.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div className="border-t border-slate-200 bg-slate-50/70 p-4 rounded-b-2xl">
        <div className="mb-3 flex items-start gap-2 rounded-lg bg-slate-100 px-2.5 py-2 text-[11px] text-slate-600">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
          <span>{scenario.traditionalRisk}</span>
        </div>
        <button
          type="button"
          disabled={isEvaluating || Boolean(customJsonError && scenarioId === 'custom_json')}
          onClick={onEvaluate}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Play className="h-4 w-4 text-emerald-400" />
          {isEvaluating ? 'Running Pipeline...' : 'Run Zero-Trust Evaluation'}
        </button>
      </div>
    </section>
  );
}
