import { describe, expect, it } from 'vitest';
import { classifyField, classifyProfile } from '../classifier';
import { planExecution } from '../decisionEngine';
import { reconstructResult } from '../reconstructor';
import { SCENARIOS } from '../scenarios';
import { transformPayload } from '../transformer';
import type { ServerBenchmarkResponse } from '../../types/datashadow';

describe('DataShadow Zero-Trust Architecture', () => {
  it('classifies sensitive PII, credentials, financial, and health fields accurately', () => {
    expect(classifyField('nationalId', '123-45-6789').sensitivity).toBe('CRITICAL_PII');
    expect(classifyField('apiSecret', 'sk-live-abcdef123456').sensitivity).toBe('CRITICAL_PII');
    expect(classifyField('annualIncome', 96000).sensitivity).toBe('HIGH_SENSITIVE');
    expect(classifyField('fastingGlucose', 110).sensitivity).toBe('HIGH_SENSITIVE');
    expect(classifyField('loanPurpose', 'home_improvement').sensitivity).toBe('MODERATE');
  });

  it('minimizes sensitive payloads and exposes zero raw PII in Zero-Trust mode', async () => {
    const raw = SCENARIOS.fintech_loan.defaultData;
    const classifications = classifyProfile(raw);
    const wire = await transformPayload('fintech_loan', raw, classifications, 'STRICT_ZERO_TRUST');

    expect(wire.piiFieldsExposed).toBe(0);
    expect(wire.piiFieldsProtected).toBeGreaterThan(0);
    expect(wire.transmittedPayload).not.toHaveProperty('fullName');
    expect(wire.transmittedPayload).not.toHaveProperty('nationalId');
    expect(wire.transmittedPayload).not.toHaveProperty('annualIncome');
    expect(wire.transmittedPayload).not.toHaveProperty('monthlyDebt');
    expect(wire.transmittedPayload).toHaveProperty('incomeBand', 'tier_75k_120k');
    expect(wire.transmittedPayload).toHaveProperty('creditTier', 'prime');
    expect(wire.transmittedPayload).toHaveProperty('dtiProof', true);
    expect(wire.transmittedBytes).toBeLessThan(wire.rawBytes);
  });

  it('automatically routes tasks to local vs remote vs offline fallback based on connectivity', () => {
    const raw = SCENARIOS.fintech_loan.defaultData;
    const classifications = classifyProfile(raw);

    const onlinePlan = planExecution(
      SCENARIOS.fintech_loan.tasks,
      classifications,
      'ONLINE',
      'STRICT_ZERO_TRUST',
      140,
      280
    );
    expect(onlinePlan.find((d) => d.taskId === 't1')?.target).toBe('LOCAL_ONLY');
    expect(onlinePlan.find((d) => d.taskId === 't3')?.target).toBe('LOCAL_TRANSFORM');
    expect(onlinePlan.find((d) => d.taskId === 't4')?.target).toBe('REMOTE_MINIMAL');
    expect(onlinePlan.find((d) => d.taskId === 't5')?.target).toBe('LOCAL_RECONSTRUCT');

    const offlinePlan = planExecution(
      SCENARIOS.fintech_loan.tasks,
      classifications,
      'OFFLINE',
      'STRICT_ZERO_TRUST',
      140,
      280
    );
    expect(offlinePlan.find((d) => d.taskId === 't4')?.target).toBe('LOCAL_FALLBACK_QUEUED');
  });

  it('reconstructs personalized loan calculations locally using minimal server rules', () => {
    const raw = SCENARIOS.fintech_loan.defaultData;
    const mockServer: ServerBenchmarkResponse = {
      scenarioId: 'fintech_loan',
      tierLabel: 'Prime Cohort',
      cohortPercentile: 76,
      benchmarkMetric: 8.15,
      rules: {
        baseRate: 6.85,
        maxEligibleTerm: 60,
        discountEligible: true,
      },
      receipt: {
        receiptId: 'srv_test',
        receivedAt: '2026-12-05T00:00:00.000Z',
        mode: 'LIVE_SERVER',
        receivedKeys: ['scenarioId', 'incomeBand', 'creditTier', 'dtiProof'],
        receivedPayload: { scenarioId: 'fintech_loan', creditTier: 'prime', dtiProof: true },
        rawPiiDetectedByServerGuard: false,
        serverNote: 'Verified clean.',
      },
    };

    const insight = reconstructResult('fintech_loan', raw, mockServer);
    expect(insight.headline).toContain('Aarav');
    expect(insight.headline).toContain('% APR');
    expect(insight.primaryMetricValue).toContain('/ mo');
    expect(insight.secondaryMetrics[0].source).toBe('LOCAL');
  });
});
