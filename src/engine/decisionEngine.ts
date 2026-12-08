import type {
  ComputationTask,
  ConnectivityMode,
  ExecutionDecision,
  ExecutionTarget,
  FieldClassification,
  PrivacyPolicy,
} from '../types/datashadow';

export function planExecution(
  tasks: ComputationTask[],
  classifications: FieldClassification[],
  connectivity: ConnectivityMode,
  policy: PrivacyPolicy,
  transformedPayloadBytes: number,
  rawPayloadBytes: number
): ExecutionDecision[] {
  const byKey = new Map(classifications.map((c) => [c.key, c]));

  return tasks.map((task) => {
    const dependentFields = task.dependsOnFields
      .map((key) => byKey.get(key))
      .filter((c): c is FieldClassification => Boolean(c));

    const sensitiveDeps = dependentFields.filter(
      (f) => f.sensitivity === 'CRITICAL_PII' || f.sensitivity === 'HIGH_SENSITIVE'
    );
    const sensitiveNames = sensitiveDeps.map((f) => f.key);

    // Legacy comparison mode sends everything to the server blindly
    if (policy === 'LEGACY_COMPARE') {
      if (connectivity === 'OFFLINE') {
        return {
          taskId: task.id,
          taskName: task.name,
          computationClass: task.computationClass,
          target: 'LOCAL_FALLBACK_QUEUED',
          rationale:
            'Legacy centralized architecture fails offline — cannot process without server round-trip.',
          sensitiveFieldsKeptLocal: [],
          derivedFieldsSent: task.dependsOnFields,
          estimatedBytesSent: 0,
        };
      }
      return {
        taskId: task.id,
        taskName: task.name,
        computationClass: task.computationClass,
        target: 'REMOTE_LEGACY',
        rationale:
          'Legacy mode: transmits raw user fields directly to centralized backend.',
        sensitiveFieldsKeptLocal: [],
        derivedFieldsSent: task.dependsOnFields,
        estimatedBytesSent: Math.round(rawPayloadBytes / Math.max(tasks.length, 1)),
      };
    }

    let target: ExecutionTarget;
    let rationale: string;
    let derivedFieldsSent: string[] = [];
    let estimatedBytesSent = 0;

    switch (task.computationClass) {
      case 'SENSITIVE_FEATURE_EXTRACTION':
        target = 'LOCAL_ONLY';
        rationale =
          sensitiveNames.length > 0
            ? `Operates on raw sensitive fields (${sensitiveNames.join(', ')}). Executed 100% in-browser with zero network exposure.`
            : 'Purely deterministic feature extraction; executed locally for zero latency.';
        break;

      case 'CRYPTOGRAPHIC_TOKENIZATION':
        target = 'LOCAL_ONLY';
        rationale =
          'Uses browser Web Crypto SHA-256 with ephemeral session salt so direct identifiers never leave the device.';
        break;

      case 'PRIVACY_PRESERVING_AGGREGATION':
        target = 'LOCAL_TRANSFORM';
        rationale =
          policy === 'STRICT_ZERO_TRUST'
            ? 'Strict Zero-Trust: quantizes exact values into k-anonymous bands & threshold proofs before transmission.'
            : 'Balanced mode: summarizes numeric values into minimal derived representations.';
        derivedFieldsSent = sensitiveDeps.map((d) => `${d.key}_derived`);
        break;

      case 'COHORT_BENCHMARKING':
        if (connectivity === 'OFFLINE') {
          target = 'LOCAL_FALLBACK_QUEUED';
          rationale = task.canRunOfflineWithCache
            ? 'Offline mode active: using locally cached cohort benchmarks and queuing minimal sync proof.'
            : 'Offline mode active: deferred to sync queue until network returns.';
        } else if (connectivity === 'RESTRICTED') {
          target = 'REMOTE_MINIMAL';
          rationale =
            'Restricted connectivity: sends ultra-compact derived representation (<250 B) or uses cached cohort table.';
          derivedFieldsSent = ['derived_vector'];
          estimatedBytesSent = transformedPayloadBytes;
        } else {
          target = 'REMOTE_MINIMAL';
          rationale =
            'Requires cross-population cohort rules; server receives ONLY anonymized bands & proofs, never raw PII.';
          derivedFieldsSent = ['minimized_features'];
          estimatedBytesSent = transformedPayloadBytes;
        }
        break;

      case 'PERSONALIZED_RECONSTRUCTION':
        target = 'LOCAL_RECONSTRUCT';
        rationale =
          'Combines remote cohort rules with private local state in browser RAM to reconstruct exact user output.';
        break;
    }

    return {
      taskId: task.id,
      taskName: task.name,
      computationClass: task.computationClass,
      target,
      rationale,
      sensitiveFieldsKeptLocal:
        target === 'REMOTE_MINIMAL' ? [] : sensitiveNames,
      derivedFieldsSent,
      estimatedBytesSent,
    };
  });
}
