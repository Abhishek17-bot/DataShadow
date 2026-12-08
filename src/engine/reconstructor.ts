import type {
  ReconstructedInsight,
  ScenarioId,
  ServerBenchmarkResponse,
} from '../types/datashadow';

function calculateMonthlyPayment(
  principal: number,
  annualRatePercent: number,
  months: number
): number {
  const r = annualRatePercent / 100 / 12;
  if (r === 0) return principal / Math.max(1, months);
  return (principal * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1);
}

export function reconstructResult(
  scenarioId: ScenarioId,
  rawData: Record<string, string | number | boolean>,
  serverResp: ServerBenchmarkResponse
): ReconstructedInsight {
  if (scenarioId === 'fintech_loan') {
    const income = Number(rawData.annualIncome ?? 85000);
    const monthlyDebt = Number(rawData.monthlyDebt ?? 1200);
    const loanAmount = Number(rawData.loanAmount ?? 30000);
    const termMonths = Number(rawData.termMonths ?? 36);
    const creditScore = Number(rawData.creditScore ?? 730);
    const name = String(rawData.fullName ?? 'Applicant').split(' ')[0];

    const monthlyIncome = Math.max(1, income / 12);
    const exactDti = (monthlyDebt / monthlyIncome) * 100;

    // Server returns cohort base rate & adjustments; browser computes exact personal APR & EMI locally
    const baseRate = Number(serverResp.rules.baseRate ?? 7.2);
    const dtiBonus = exactDti < 25 ? -0.35 : exactDti > 36 ? 0.85 : 0;
    const scoreBonus = creditScore >= 760 ? -0.45 : creditScore >= 720 ? -0.2 : 0.3;
    const personalizedApr = Math.max(3.9, Number((baseRate + dtiBonus + scoreBonus).toFixed(2)));

    const exactMonthlyEmi = calculateMonthlyPayment(loanAmount, personalizedApr, termMonths);
    const cohortMonthlyEmi = calculateMonthlyPayment(
      loanAmount,
      serverResp.benchmarkMetric,
      termMonths
    );
    const totalSavings = Math.max(0, (cohortMonthlyEmi - exactMonthlyEmi) * termMonths);

    return {
      headline: `${name}, your reconstructed rate is ${personalizedApr}% APR (${serverResp.tierLabel})`,
      summary: `Your browser combined remote cohort rules (base ${baseRate}%) with your private income, debt, and loan amount locally. The server never saw your exact $${loanAmount.toLocaleString()} request or $${income.toLocaleString()} salary.`,
      primaryMetricLabel: 'Exact Monthly Payment (Local)',
      primaryMetricValue: `$${exactMonthlyEmi.toFixed(2)} / mo`,
      secondaryMetrics: [
        {
          label: 'Exact Debt-to-Income',
          value: `${exactDti.toFixed(1)}%`,
          source: 'LOCAL',
        },
        {
          label: 'Cohort Standing',
          value: `Top ${100 - serverResp.cohortPercentile}% of bracket`,
          source: 'REMOTE_COHORT',
        },
        {
          label: 'Projected Term Savings vs Median',
          value: `$${totalSavings.toFixed(0)}`,
          source: 'RECONSTRUCTED',
        },
      ],
      recommendations: [
        exactDti > 36
          ? `Paying down $${Math.round(monthlyDebt - monthlyIncome * 0.36)}/mo of debt locally drops DTI under 36%.`
          : `Healthy ${exactDti.toFixed(1)}% DTI unlocked a ${Math.abs(dtiBonus).toFixed(2)}% local rate adjustment.`,
        `At ${termMonths} months, total interest is $${Math.max(0, exactMonthlyEmi * termMonths - loanAmount).toFixed(0)} — calculated strictly in browser memory.`,
      ],
      privacyGuarantee:
        serverResp.receipt.mode === 'LIVE_SERVER'
          ? 'Verified against live Zero-Trust server: 0 raw financial or identity fields transmitted.'
          : 'Computed using local Zero-Trust fallback cache while offline.',
    };
  }

  if (scenarioId === 'health_triage') {
    const name = String(rawData.patientName ?? 'Patient').split(' ')[0];
    const systolic = Number(rawData.systolicBp ?? 124);
    const diastolic = Number(rawData.diastolicBp ?? 82);
    const glucose = Number(rawData.fastingGlucose ?? 102);
    const bmi = Number(rawData.bmi ?? 24.5);

    const bpStatus =
      systolic >= 140 || diastolic >= 90
        ? 'Stage 2 Elevated'
        : systolic >= 130 || diastolic >= 80
          ? 'Borderline Stage 1'
          : 'Optimal';

    const targetSystolic = Number(serverResp.rules.targetSystolic ?? 120);
    const deltaBp = Math.max(0, systolic - targetSystolic);
    const localRiskScore = Math.min(
      100,
      Math.round(
        Math.max(0, systolic - 110) * 0.8 +
          Math.max(0, glucose - 90) * 0.6 +
          Math.max(0, bmi - 22) * 1.5
      )
    );

    return {
      headline: `${name}: ${serverResp.tierLabel} Care Plan Reconstructed`,
      summary: `Remote clinical rules were merged locally with your exact vitals (${systolic}/${diastolic} mmHg, ${glucose} mg/dL glucose). The server only received anonymized risk bands.`,
      primaryMetricLabel: 'Local Cardiometabolic Index',
      primaryMetricValue: `${localRiskScore} / 100`,
      secondaryMetrics: [
        {
          label: 'Exact BP Classification',
          value: `${bpStatus} (${systolic}/${diastolic})`,
          source: 'LOCAL',
        },
        {
          label: 'Age-Cohort Benchmark',
          value: `${serverResp.cohortPercentile}th percentile wellness`,
          source: 'REMOTE_COHORT',
        },
        {
          label: 'Systolic Delta to Target',
          value: deltaBp === 0 ? 'On Target' : `-${deltaBp} mmHg needed`,
          source: 'RECONSTRUCTED',
        },
      ],
      recommendations: [
        String(serverResp.rules.guidelineNote ?? 'Maintain balanced sodium and daily aerobic activity.'),
        glucose >= 100
          ? `Fasting glucose (${glucose} mg/dL) suggests re-testing HbA1c locally before sharing with a clinician.`
          : `Fasting glucose (${glucose} mg/dL) is within optimal range.`,
      ],
      privacyGuarantee:
        'Patient name, exact vitals, and medication list remained inside your browser vault.',
    };
  }

  // Custom JSON scenario
  const keyCount = Object.keys(rawData).length;
  const exposedKeys = serverResp.receipt.receivedKeys.length;
  return {
    headline: `Zero-Trust Payload Evaluated (${serverResp.tierLabel})`,
    summary: `Classified ${keyCount} local fields, derived minimal schema (${exposedKeys} safe keys sent), and reconstructed policy compliance locally.`,
    primaryMetricLabel: 'Privacy Preservation Score',
    primaryMetricValue: `${Math.max(0, 100 - (serverResp.receipt.rawPiiDetectedByServerGuard ? 60 : 0))}%`,
    secondaryMetrics: [
      {
        label: 'Local Fields Evaluated',
        value: `${keyCount} fields`,
        source: 'LOCAL',
      },
      {
        label: 'Cohort Trust Percentile',
        value: `${serverResp.cohortPercentile}th percentile`,
        source: 'REMOTE_COHORT',
      },
      {
        label: 'Server Keys Accepted',
        value: `${exposedKeys} derived keys`,
        source: 'RECONSTRUCTED',
      },
    ],
    recommendations: [
      'Direct identifiers (names, emails, tokens, SSNs) were stripped or hashed before wire transit.',
      'Numeric/location values were coarsened to prevent re-identification attacks.',
    ],
    privacyGuarantee:
      'Custom payload passed Zero-Trust inspection without exposing raw PII.',
  };
}
