export type SensitivityLevel =
  | 'CRITICAL_PII'
  | 'HIGH_SENSITIVE'
  | 'MODERATE'
  | 'PUBLIC';

export type DataCategory =
  | 'IDENTITY'
  | 'FINANCIAL'
  | 'HEALTH'
  | 'LOCATION'
  | 'CONTACT'
  | 'CREDENTIAL'
  | 'GENERAL';

export type TransformStrategy =
  | 'BLOCK_LOCAL_ONLY'
  | 'SALTY_HASH'
  | 'QUANTIZE_BUCKET'
  | 'THRESHOLD_PROOF'
  | 'COARSEN_PREFIX'
  | 'DP_NOISE'
  | 'PASSTHROUGH';

export type ConnectivityMode = 'ONLINE' | 'RESTRICTED' | 'OFFLINE';

export type PrivacyPolicy = 'STRICT_ZERO_TRUST' | 'BALANCED' | 'LEGACY_COMPARE';

export type ExecutionTarget =
  | 'LOCAL_ONLY'
  | 'LOCAL_TRANSFORM'
  | 'REMOTE_MINIMAL'
  | 'REMOTE_LEGACY'
  | 'LOCAL_FALLBACK_QUEUED'
  | 'LOCAL_RECONSTRUCT';

export type ComputationClass =
  | 'SENSITIVE_FEATURE_EXTRACTION'
  | 'CRYPTOGRAPHIC_TOKENIZATION'
  | 'PRIVACY_PRESERVING_AGGREGATION'
  | 'COHORT_BENCHMARKING'
  | 'PERSONALIZED_RECONSTRUCTION';

export type ScenarioId = 'fintech_loan' | 'health_triage' | 'custom_json';

export interface FieldClassification {
  key: string;
  label: string;
  rawValue: string | number | boolean;
  sensitivity: SensitivityLevel;
  category: DataCategory;
  reasons: string[];
  recommendedTransform: TransformStrategy;
  allowRawTransmission: boolean;
}

export interface ComputationTask {
  id: string;
  name: string;
  description: string;
  computationClass: ComputationClass;
  dependsOnFields: string[];
  requiresRemoteKnowledge: boolean;
  canRunOfflineWithCache: boolean;
}

export interface ExecutionDecision {
  taskId: string;
  taskName: string;
  computationClass: ComputationClass;
  target: ExecutionTarget;
  rationale: string;
  sensitiveFieldsKeptLocal: string[];
  derivedFieldsSent: string[];
  estimatedBytesSent: number;
}

export interface TransformedFieldTrace {
  key: string;
  rawPreview: string;
  sensitivity: SensitivityLevel;
  strategy: TransformStrategy;
  outputKey: string | null;
  outputValue: string | number | boolean | null;
  blocked: boolean;
  explanation: string;
}

export interface WirePayloadComparison {
  rawPayload: Record<string, unknown>;
  transmittedPayload: Record<string, unknown>;
  rawBytes: number;
  transmittedBytes: number;
  reductionPercent: number;
  piiFieldsTotal: number;
  piiFieldsExposed: number;
  piiFieldsProtected: number;
  traces: TransformedFieldTrace[];
}

export interface ServerAuditReceipt {
  receiptId: string;
  receivedAt: string;
  mode: 'LIVE_SERVER' | 'OFFLINE_LOCAL_CACHE' | 'RESTRICTED_CACHE';
  receivedKeys: string[];
  receivedPayload: Record<string, unknown>;
  rawPiiDetectedByServerGuard: boolean;
  serverNote: string;
}

export interface ServerBenchmarkResponse {
  scenarioId: ScenarioId;
  tierLabel: string;
  cohortPercentile: number;
  benchmarkMetric: number;
  rules: Record<string, number | string | boolean | string[]>;
  receipt: ServerAuditReceipt;
}

export interface ReconstructedInsight {
  headline: string;
  summary: string;
  primaryMetricLabel: string;
  primaryMetricValue: string;
  secondaryMetrics: Array<{ label: string; value: string; source: 'LOCAL' | 'RECONSTRUCTED' | 'REMOTE_COHORT' }>;
  recommendations: string[];
  privacyGuarantee: string;
}

export interface QueuedSyncItem {
  id: string;
  createdAt: string;
  scenarioId: ScenarioId;
  transmittedPayload: Record<string, unknown>;
  bytes: number;
  status: 'QUEUED' | 'SYNCED';
}
