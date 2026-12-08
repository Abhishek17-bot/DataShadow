import { useCallback, useEffect, useMemo, useState } from 'react';
import { Header } from './components/Header';
import { PipelineView } from './components/PipelineView';
import { ResultsPanel } from './components/ResultsPanel';
import { ScenarioInput } from './components/ScenarioInput';
import { classifyProfile } from './engine/classifier';
import { planExecution } from './engine/decisionEngine';
import {
  clearSyncQueue,
  enqueueSyncItem,
  getOfflineFallbackBenchmark,
  loadSyncQueue,
  markQueueSynced,
  saveCohortCache,
} from './engine/offlineQueue';
import { reconstructResult } from './engine/reconstructor';
import { SCENARIOS } from './engine/scenarios';
import { transformPayload } from './engine/transformer';
import type {
  ConnectivityMode,
  PrivacyPolicy,
  QueuedSyncItem,
  ReconstructedInsight,
  ScenarioId,
  ServerBenchmarkResponse,
  WirePayloadComparison,
} from './types/datashadow';

export function App() {
  const [scenarioId, setScenarioId] = useState<ScenarioId>('fintech_loan');
  const [connectivity, setConnectivity] = useState<ConnectivityMode>(
    typeof navigator !== 'undefined' && !navigator.onLine ? 'OFFLINE' : 'ONLINE'
  );
  const [policy, setPolicy] = useState<PrivacyPolicy>('STRICT_ZERO_TRUST');

  const [formData, setFormData] = useState<Record<string, string | number | boolean>>(
    () => ({ ...SCENARIOS.fintech_loan.defaultData })
  );
  const [customJsonText, setCustomJsonText] = useState<string>(() =>
    JSON.stringify(SCENARIOS.custom_json.defaultData, null, 2)
  );
  const [customJsonError, setCustomJsonError] = useState<string | null>(null);

  const [wireComparison, setWireComparison] = useState<WirePayloadComparison | null>(
    null
  );
  const [serverResponse, setServerResponse] = useState<ServerBenchmarkResponse | null>(
    null
  );
  const [insight, setInsight] = useState<ReconstructedInsight | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [queue, setQueue] = useState<QueuedSyncItem[]>(() => loadSyncQueue());

  // Sync browser online/offline events automatically
  useEffect(() => {
    const onOffline = () => setConnectivity('OFFLINE');
    const onOnline = () => setConnectivity('ONLINE');
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  const activeData = useMemo(() => {
    if (scenarioId !== 'custom_json') return formData;
    try {
      const parsed = JSON.parse(customJsonText);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, string | number | boolean>;
      }
      return {};
    } catch {
      return {};
    }
  }, [scenarioId, formData, customJsonText]);

  const classifications = useMemo(() => {
    const labels: Record<string, string> = {};
    for (const f of SCENARIOS[scenarioId].fields) {
      labels[f.key] = f.label;
    }
    return classifyProfile(activeData, labels);
  }, [activeData, scenarioId]);

  // Recompute wire transform live whenever data or policy changes
  useEffect(() => {
    let cancelled = false;
    transformPayload(scenarioId, activeData, classifications, policy).then(
      (result) => {
        if (!cancelled) setWireComparison(result);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [scenarioId, activeData, classifications, policy]);

  const decisions = useMemo(() => {
    return planExecution(
      SCENARIOS[scenarioId].tasks,
      classifications,
      connectivity,
      policy,
      wireComparison?.transmittedBytes ?? 0,
      wireComparison?.rawBytes ?? 0
    );
  }, [scenarioId, classifications, connectivity, policy, wireComparison]);

  const runEvaluation = useCallback(async () => {
    setIsEvaluating(true);
    try {
      const transformed = await transformPayload(
        scenarioId,
        activeData,
        classifications,
        policy
      );
      setWireComparison(transformed);

      let benchmark: ServerBenchmarkResponse;

      if (connectivity === 'OFFLINE') {
        benchmark = getOfflineFallbackBenchmark(
          scenarioId,
          transformed.transmittedPayload,
          'OFFLINE_LOCAL_CACHE'
        );
        if (policy !== 'LEGACY_COMPARE') {
          setQueue(enqueueSyncItem(scenarioId, transformed.transmittedPayload));
        }
      } else {
        try {
          const controller = new AbortController();
          const timer = setTimeout(
            () => controller.abort(),
            connectivity === 'RESTRICTED' ? 1200 : 4000
          );
          const res = await fetch('/api/evaluate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(transformed.transmittedPayload),
            signal: controller.signal,
          });
          clearTimeout(timer);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          benchmark = (await res.json()) as ServerBenchmarkResponse;
          saveCohortCache(benchmark);
        } catch {
          // Automatic seamless local fallback if network drops or server unreachable
          benchmark = getOfflineFallbackBenchmark(
            scenarioId,
            transformed.transmittedPayload,
            connectivity === 'RESTRICTED' ? 'RESTRICTED_CACHE' : 'OFFLINE_LOCAL_CACHE'
          );
          setQueue(enqueueSyncItem(scenarioId, transformed.transmittedPayload));
        }
      }

      setServerResponse(benchmark);
      setInsight(reconstructResult(scenarioId, activeData, benchmark));
    } finally {
      setIsEvaluating(false);
    }
  }, [scenarioId, activeData, classifications, policy, connectivity]);

  // Run initial evaluation once on load so the dashboard is immediately alive
  useEffect(() => {
    runEvaluation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleScenarioChange = (id: ScenarioId) => {
    setScenarioId(id);
    setInsight(null);
    setServerResponse(null);
    if (id === 'custom_json') {
      setCustomJsonText(JSON.stringify(SCENARIOS.custom_json.defaultData, null, 2));
      setCustomJsonError(null);
    } else {
      setFormData({ ...SCENARIOS[id].defaultData });
    }
  };

  const handleFieldChange = (key: string, value: string | number) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const handleCustomJsonChange = (text: string) => {
    setCustomJsonText(text);
    try {
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setCustomJsonError('Input must be a flat JSON object.');
      } else {
        setCustomJsonError(null);
      }
    } catch {
      setCustomJsonError('Invalid JSON syntax.');
    }
  };

  const handleReset = () => {
    handleScenarioChange(scenarioId);
  };

  const handleSyncQueue = async () => {
    const pending = queue.filter((q) => q.status === 'QUEUED');
    for (const item of pending) {
      try {
        await fetch('/api/evaluate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(item.transmittedPayload),
        });
      } catch {
        return;
      }
    }
    setQueue(markQueueSynced());
  };

  const handleClearQueue = () => {
    setQueue(clearSyncQueue());
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header
        connectivity={connectivity}
        onConnectivityChange={setConnectivity}
        policy={policy}
        onPolicyChange={setPolicy}
        queuedCount={queue.filter((q) => q.status === 'QUEUED').length}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <ScenarioInput
              scenarioId={scenarioId}
              onScenarioChange={handleScenarioChange}
              formData={formData}
              onFieldChange={handleFieldChange}
              customJsonText={customJsonText}
              customJsonError={customJsonError}
              onCustomJsonChange={handleCustomJsonChange}
              classifications={classifications}
              onEvaluate={runEvaluation}
              onReset={handleReset}
              isEvaluating={isEvaluating}
            />
          </div>

          <div className="lg:col-span-5">
            <PipelineView
              decisions={decisions}
              wireComparison={wireComparison}
              policy={policy}
            />
          </div>

          <div className="lg:col-span-3">
            <ResultsPanel
              insight={insight}
              serverResponse={serverResponse}
              queue={queue}
              connectivity={connectivity}
              onSyncQueue={handleSyncQueue}
              onClearQueue={handleClearQueue}
            />
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
