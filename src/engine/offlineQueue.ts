import type {
  QueuedSyncItem,
  ScenarioId,
  ServerBenchmarkResponse,
} from '../types/datashadow';

const CACHE_PREFIX = 'datashadow_cohort_cache_v1_';
const QUEUE_KEY = 'datashadow_offline_queue_v1';

const DEFAULT_CACHED_BENCHMARKS: Record<ScenarioId, Omit<ServerBenchmarkResponse, 'receipt'>> = {
  fintech_loan: {
    scenarioId: 'fintech_loan',
    tierLabel: 'Prime Plus (Cached)',
    cohortPercentile: 76,
    benchmarkMetric: 7.9,
    rules: {
      baseRate: 6.95,
      maxEligibleTerm: 60,
      discountEligible: true,
    },
  },
  health_triage: {
    scenarioId: 'health_triage',
    tierLabel: 'Preventive Care (Cached)',
    cohortPercentile: 68,
    benchmarkMetric: 120,
    rules: {
      targetSystolic: 120,
      guidelineNote:
        'Cached guideline: aim for <2,000mg sodium/day, 150 min/week moderate cardio, and home BP log.',
    },
  },
  custom_json: {
    scenarioId: 'custom_json',
    tierLabel: 'Zero-Trust Compliant (Cached)',
    cohortPercentile: 92,
    benchmarkMetric: 100,
    rules: {
      policyStatus: 'PASS_LOCAL_CACHE',
    },
  },
};

export function saveCohortCache(response: ServerBenchmarkResponse): void {
  try {
    localStorage.setItem(
      `${CACHE_PREFIX}${response.scenarioId}`,
      JSON.stringify({
        scenarioId: response.scenarioId,
        tierLabel: response.tierLabel,
        cohortPercentile: response.cohortPercentile,
        benchmarkMetric: response.benchmarkMetric,
        rules: response.rules,
      })
    );
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function getOfflineFallbackBenchmark(
  scenarioId: ScenarioId,
  transmittedPayload: Record<string, unknown>,
  mode: 'OFFLINE_LOCAL_CACHE' | 'RESTRICTED_CACHE'
): ServerBenchmarkResponse {
  let cached = DEFAULT_CACHED_BENCHMARKS[scenarioId];
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${scenarioId}`);
    if (raw) {
      cached = JSON.parse(raw);
    }
  } catch {
    // Fallback to embedded defaults
  }

  return {
    ...cached,
    receipt: {
      receiptId: `local-${Date.now().toString(36)}`,
      receivedAt: new Date().toISOString(),
      mode,
      receivedKeys: Object.keys(transmittedPayload),
      receivedPayload: transmittedPayload,
      rawPiiDetectedByServerGuard: false,
      serverNote:
        mode === 'OFFLINE_LOCAL_CACHE'
          ? 'Executed locally using cached cohort rules. Minimal derived payload queued for sync.'
          : 'Restricted connectivity: served instantaneously from local edge cache.',
    },
  };
}

export function loadSyncQueue(): QueuedSyncItem[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as QueuedSyncItem[]) : [];
  } catch {
    return [];
  }
}

export function enqueueSyncItem(
  scenarioId: ScenarioId,
  transmittedPayload: Record<string, unknown>
): QueuedSyncItem[] {
  const queue = loadSyncQueue();
  const bytes = new TextEncoder().encode(JSON.stringify(transmittedPayload)).length;
  const item: QueuedSyncItem = {
    id: `sync_${Date.now().toString(36)}`,
    createdAt: new Date().toISOString(),
    scenarioId,
    transmittedPayload,
    bytes,
    status: 'QUEUED',
  };
  const updated = [item, ...queue].slice(0, 10);
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage error
  }
  return updated;
}

export function markQueueSynced(): QueuedSyncItem[] {
  const queue = loadSyncQueue().map((item) => ({
    ...item,
    status: 'SYNCED' as const,
  }));
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // Ignore storage error
  }
  return queue;
}

export function clearSyncQueue(): QueuedSyncItem[] {
  try {
    localStorage.removeItem(QUEUE_KEY);
  } catch {
    // Ignore
  }
  return [];
}
