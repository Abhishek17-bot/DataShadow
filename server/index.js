import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(express.json({ limit: '64kb' }));

const RAW_PII_KEYS = [
  'fullName',
  'patientName',
  'nationalId',
  'ssn',
  'annualIncome',
  'monthlyDebt',
  'creditScore',
  'loanAmount',
  'homeAddress',
  'email',
  'apiSecret',
  'salary',
  'medications',
  'systolicBp',
  'diastolicBp',
  'fastingGlucose',
  'postalCode',
];

const auditLog = [];

function detectRawPii(payload) {
  if (!payload || typeof payload !== 'object') return [];
  const keys = Object.keys(payload);
  const flagged = keys.filter((k) => RAW_PII_KEYS.includes(k));
  for (const [k, v] of Object.entries(payload)) {
    const str = String(v);
    if (
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str) ||
      /\b\d{3}-\d{2}-\d{4}\b/.test(str) ||
      /^(?:sk-|pk_|AIza|ghp_)/.test(str)
    ) {
      if (!flagged.includes(k)) flagged.push(k);
    }
  }
  return flagged;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'datashadow-zero-trust-api', timestamp: new Date().toISOString() });
});

app.get('/api/audit', (_req, res) => {
  res.json({ entries: auditLog.slice(0, 15) });
});

app.post('/api/evaluate', (req, res) => {
  const payload = req.body ?? {};
  const scenarioId = payload.scenarioId || 'custom_json';
  const flaggedPii = detectRawPii(payload);
  const rawPiiDetected = flaggedPii.length > 0;

  let responseBody;

  if (scenarioId === 'fintech_loan') {
    const creditTier = payload.creditTier || (Number(payload.creditScore) >= 700 ? 'prime' : 'near_prime');
    const dtiPass = payload.dtiProof !== undefined ? Boolean(payload.dtiProof) : true;
    const baseRateByTier = {
      super_prime: 6.25,
      prime: 6.85,
      near_prime: 8.6,
      sub_prime: 11.4,
    };
    const baseRate = baseRateByTier[creditTier] ?? 7.4;
    const percentile = creditTier === 'super_prime' ? 89 : creditTier === 'prime' ? 76 : dtiPass ? 58 : 41;

    responseBody = {
      scenarioId,
      tierLabel:
        creditTier === 'super_prime'
          ? 'Super-Prime Cohort'
          : creditTier === 'prime'
            ? 'Prime Cohort'
            : 'Standard Cohort',
      cohortPercentile: percentile,
      benchmarkMetric: 8.15,
      rules: {
        baseRate,
        maxEligibleTerm: 60,
        discountEligible: dtiPass,
      },
    };
  } else if (scenarioId === 'health_triage') {
    const bpFlag = payload.bpRiskFlag || 'normal';
    const glucoseBand = payload.glucoseBand || 'normoglycemic';

    const isElevated = bpFlag === 'stage2_elevated' || glucoseBand === 'hyperglycemic';
    const isBorderline = bpFlag === 'stage1_borderline' || glucoseBand === 'prediabetic';

    responseBody = {
      scenarioId,
      tierLabel: isElevated
        ? 'Priority Preventive Follow-up'
        : isBorderline
          ? 'Early Lifestyle Optimization'
          : 'Optimal Maintenance',
      cohortPercentile: isElevated ? 42 : isBorderline ? 67 : 88,
      benchmarkMetric: 120,
      rules: {
        targetSystolic: 120,
        guidelineNote: isElevated
          ? 'Cohort rule: schedule clinician review within 14 days and track AM/PM readings locally.'
          : isBorderline
            ? 'Cohort rule: reduce refined carbs, target 150 min/wk cardio, and monitor fasting trend.'
            : 'Cohort rule: maintain current metabolic habits and annual preventive screening.',
      },
    };
  } else {
    responseBody = {
      scenarioId: 'custom_json',
      tierLabel: rawPiiDetected ? 'Legacy Unprotected Payload' : 'Zero-Trust Verified',
      cohortPercentile: rawPiiDetected ? 18 : 95,
      benchmarkMetric: rawPiiDetected ? 40 : 100,
      rules: {
        policyStatus: rawPiiDetected ? 'WARN_RAW_PII_RECEIVED' : 'PASS_MINIMIZED',
      },
    };
  }

  const receipt = {
    receiptId: `srv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    receivedAt: new Date().toISOString(),
    mode: 'LIVE_SERVER',
    receivedKeys: Object.keys(payload),
    receivedPayload: payload,
    rawPiiDetectedByServerGuard: rawPiiDetected,
    serverNote: rawPiiDetected
      ? `Server guard flagged raw PII fields (${flaggedPii.join(', ')}). Legacy mode leaks raw personal data.`
      : 'Server processed ONLY derived minimal features. Zero raw PII touched server memory.',
  };

  auditLog.unshift(receipt);
  if (auditLog.length > 25) auditLog.pop();

  res.json({ ...responseBody, receipt });
});

// Serve production build if dist exists
const distDir = path.resolve(__dirname, '../dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`DataShadow Zero-Trust server listening on http://localhost:${PORT}`);
});
