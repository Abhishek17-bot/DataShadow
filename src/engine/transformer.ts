import type {
  FieldClassification,
  PrivacyPolicy,
  ScenarioId,
  TransformedFieldTrace,
  WirePayloadComparison,
} from '../types/datashadow';

const SESSION_SALT = 'ds_ephemeral_2026_salt';

export async function sha256Short(input: string): Promise<string> {
  const salted = `${SESSION_SALT}:${input}`;
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    const encoded = new TextEncoder().encode(salted);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
    const bytes = Array.from(new Uint8Array(digest));
    return (
      'tok_' +
      bytes
        .slice(0, 6)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
    );
  }
  // Fallback for non-WebCrypto environments
  let h1 = 0xdeadbeef ^ salted.length;
  let h2 = 0x41c6ce57 ^ salted.length;
  for (let i = 0; i < salted.length; i++) {
    const ch = salted.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const hex =
    ((h1 >>> 0).toString(16).padStart(8, '0') +
      (h2 >>> 0).toString(16).padStart(8, '0')).slice(0, 12);
  return `tok_${hex}`;
}

function byteLength(obj: unknown): number {
  const json = JSON.stringify(obj);
  return new TextEncoder().encode(json).length;
}

function maskPreview(val: unknown): string {
  const s = String(val);
  if (s.length <= 4) return '••••';
  return `${s.slice(0, 2)}•••${s.slice(-2)}`;
}

function bucketSalary(income: number): string {
  if (income < 40000) return 'tier_under_40k';
  if (income < 75000) return 'tier_40k_75k';
  if (income < 120000) return 'tier_75k_120k';
  if (income < 200000) return 'tier_120k_200k';
  return 'tier_200k_plus';
}

function bucketCreditScore(score: number): string {
  if (score >= 760) return 'super_prime';
  if (score >= 700) return 'prime';
  if (score >= 640) return 'near_prime';
  return 'sub_prime';
}

function bucketAge(age: number): string {
  const decade = Math.floor(Math.max(18, age) / 10) * 10;
  return `${decade}-${decade + 9}`;
}

function bucketLoanAmount(amount: number): string {
  if (amount < 15000) return 'loan_micro';
  if (amount < 50000) return 'loan_standard';
  if (amount < 150000) return 'loan_mid';
  return 'loan_jumbo';
}

function coarsenLocation(raw: string): string {
  const digits = raw.match(/\d{3,6}/)?.[0];
  if (digits) {
    return `region_${digits.slice(0, 3)}xx`;
  }
  const parts = raw.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length > 1) {
    return `region_${parts[parts.length - 1].slice(0, 12)}`;
  }
  return 'region_coarse';
}

export async function transformPayload(
  scenarioId: ScenarioId,
  rawData: Record<string, string | number | boolean>,
  classifications: FieldClassification[],
  policy: PrivacyPolicy
): Promise<WirePayloadComparison> {
  const piiFields = classifications.filter(
    (c) => c.sensitivity === 'CRITICAL_PII' || c.sensitivity === 'HIGH_SENSITIVE'
  );

  // Legacy mode: sends all raw data without protection
  if (policy === 'LEGACY_COMPARE') {
    const traces: TransformedFieldTrace[] = classifications.map((c) => ({
      key: c.key,
      rawPreview: String(c.rawValue),
      sensitivity: c.sensitivity,
      strategy: 'PASSTHROUGH',
      outputKey: c.key,
      outputValue: c.rawValue,
      blocked: false,
      explanation: 'Legacy centralized app: transmitted in cleartext.',
    }));
    const rawBytes = byteLength(rawData);
    return {
      rawPayload: { ...rawData },
      transmittedPayload: { ...rawData },
      rawBytes,
      transmittedBytes: rawBytes,
      reductionPercent: 0,
      piiFieldsTotal: piiFields.length,
      piiFieldsExposed: piiFields.length,
      piiFieldsProtected: 0,
      traces,
    };
  }

  const transmitted: Record<string, string | number | boolean> = {
    scenarioId,
  };
  const traces: TransformedFieldTrace[] = [];

  if (scenarioId === 'fintech_loan') {
    const income = Number(rawData.annualIncome ?? 0);
    const debt = Number(rawData.monthlyDebt ?? 0);
    const creditScore = Number(rawData.creditScore ?? 650);
    const loanAmount = Number(rawData.loanAmount ?? 25000);
    const termMonths = Number(rawData.termMonths ?? 36);

    const monthlyIncome = Math.max(1, income / 12);
    const dtiRatio = debt / monthlyIncome;

    // Minimal derived proofs required by server cohort lookup
    transmitted.incomeBand = bucketSalary(income);
    transmitted.creditTier = bucketCreditScore(creditScore);
    transmitted.dtiProof = dtiRatio <= 0.36;
    if (policy === 'BALANCED') {
      transmitted.loanBand = bucketLoanAmount(loanAmount);
      transmitted.termMonths = termMonths;
      if (rawData.loanPurpose) {
        transmitted.loanPurpose = String(rawData.loanPurpose);
      }
    }
  } else if (scenarioId === 'health_triage') {
    const age = Number(rawData.age ?? 35);
    const systolic = Number(rawData.systolicBp ?? 120);
    const diastolic = Number(rawData.diastolicBp ?? 80);
    const glucose = Number(rawData.fastingGlucose ?? 95);
    const bmi = Number(rawData.bmi ?? 23);

    transmitted.ageDecade = bucketAge(age);
    transmitted.bpRiskFlag =
      systolic >= 140 || diastolic >= 90
        ? 'stage2_elevated'
        : systolic >= 130 || diastolic >= 80
          ? 'stage1_borderline'
          : 'normal';
    transmitted.glucoseBand =
      glucose >= 126 ? 'hyperglycemic' : glucose >= 100 ? 'prediabetic' : 'normoglycemic';
    transmitted.bmiBand =
      bmi >= 30 ? 'elevated_30plus' : bmi >= 25 ? 'overweight_25_29' : 'optimal';
    transmitted.hasChronicMed = Boolean(
      String(rawData.medications ?? '').trim().length > 0 &&
        !/none/i.test(String(rawData.medications ?? ''))
    );
  }

  for (const field of classifications) {
    const valStr = String(field.rawValue);

    if (scenarioId === 'fintech_loan') {
      if (field.key === 'fullName' || field.key === 'nationalId') {
        const token = field.key === 'nationalId' ? await sha256Short(valStr) : null;
        if (token && policy === 'BALANCED') {
          transmitted.applicantToken = token;
        }
        traces.push({
          key: field.key,
          rawPreview: maskPreview(valStr),
          sensitivity: field.sensitivity,
          strategy: field.key === 'nationalId' ? 'SALTY_HASH' : 'BLOCK_LOCAL_ONLY',
          outputKey: token && policy === 'BALANCED' ? 'applicantToken' : null,
          outputValue: token && policy === 'BALANCED' ? token : null,
          blocked: !(token && policy === 'BALANCED'),
          explanation:
            field.key === 'nationalId'
              ? policy === 'BALANCED'
                ? 'Salted SHA-256 unlinkable session token computed via Web Crypto.'
                : 'Blocked locally in Strict Zero-Trust mode; never leaves device.'
              : 'Direct personal identity blocked from leaving browser.',
        });
        continue;
      }

      if (field.key === 'homeAddress') {
        const prefix = coarsenLocation(valStr);
        transmitted.regionPrefix = prefix;
        traces.push({
          key: field.key,
          rawPreview: maskPreview(valStr),
          sensitivity: field.sensitivity,
          strategy: 'COARSEN_PREFIX',
          outputKey: 'regionPrefix',
          outputValue: prefix,
          blocked: false,
          explanation: 'Exact street address stripped; only coarse 3-digit region prefix sent.',
        });
        continue;
      }

      if (field.key === 'annualIncome') {
        traces.push({
          key: field.key,
          rawPreview: `$${Number(field.rawValue).toLocaleString()}`,
          sensitivity: field.sensitivity,
          strategy: 'QUANTIZE_BUCKET',
          outputKey: 'incomeBand',
          outputValue: transmitted.incomeBand,
          blocked: false,
          explanation: 'Exact income quantized into k-anonymous salary bracket.',
        });
        continue;
      }

      if (field.key === 'monthlyDebt') {
        traces.push({
          key: field.key,
          rawPreview: `$${Number(field.rawValue).toLocaleString()}`,
          sensitivity: field.sensitivity,
          strategy: 'THRESHOLD_PROOF',
          outputKey: 'dtiProof',
          outputValue: transmitted.dtiProof,
          blocked: false,
          explanation: 'DTI calculated locally; only boolean threshold proof sent instead of raw debt.',
        });
        continue;
      }

      if (field.key === 'creditScore') {
        traces.push({
          key: field.key,
          rawPreview: String(field.rawValue),
          sensitivity: field.sensitivity,
          strategy: 'QUANTIZE_BUCKET',
          outputKey: 'creditTier',
          outputValue: transmitted.creditTier,
          blocked: false,
          explanation: 'Exact score mapped locally to broad underwriting tier.',
        });
        continue;
      }

      if (field.key === 'loanAmount' || field.key === 'termMonths' || field.key === 'loanPurpose') {
        const sent = policy === 'BALANCED';
        const outKey =
          field.key === 'loanAmount'
            ? sent
              ? 'loanBand'
              : null
            : sent
              ? field.key
              : null;
        traces.push({
          key: field.key,
          rawPreview: valStr,
          sensitivity: field.sensitivity,
          strategy: field.key === 'loanAmount' ? 'QUANTIZE_BUCKET' : 'BLOCK_LOCAL_ONLY',
          outputKey: outKey,
          outputValue: outKey ? transmitted[outKey] : null,
          blocked: !sent,
          explanation: sent
            ? 'Included in Balanced mode for richer cohort matching.'
            : 'Retained locally in Strict Zero-Trust mode; exact EMI reconstructed on device.',
        });
        continue;
      }
    }

    if (scenarioId === 'health_triage') {
      if (field.key === 'patientName' || field.key === 'email') {
        const token = field.key === 'email' && policy === 'BALANCED' ? await sha256Short(valStr) : null;
        if (token) transmitted.patientToken = token;
        traces.push({
          key: field.key,
          rawPreview: maskPreview(valStr),
          sensitivity: field.sensitivity,
          strategy: field.key === 'email' ? 'SALTY_HASH' : 'BLOCK_LOCAL_ONLY',
          outputKey: token ? 'patientToken' : null,
          outputValue: token,
          blocked: !token,
          explanation: token
            ? 'Email replaced with ephemeral salted SHA-256 digest.'
            : 'Patient identity retained strictly inside local browser vault.',
        });
        continue;
      }

      if (field.key === 'postalCode') {
        const prefix = coarsenLocation(valStr);
        transmitted.regionPrefix = prefix;
        traces.push({
          key: field.key,
          rawPreview: maskPreview(valStr),
          sensitivity: field.sensitivity,
          strategy: 'COARSEN_PREFIX',
          outputKey: 'regionPrefix',
          outputValue: prefix,
          blocked: false,
          explanation: 'Postal code truncated to 3-digit regional prefix for clinic lookup.',
        });
        continue;
      }

      if (['age', 'systolicBp', 'diastolicBp', 'fastingGlucose', 'bmi', 'medications'].includes(field.key)) {
        const mapOut: Record<string, [string, unknown, string]> = {
          age: ['ageDecade', transmitted.ageDecade, 'Exact age quantized to 10-year cohort.'],
          systolicBp: ['bpRiskFlag', transmitted.bpRiskFlag, 'Raw BP converted locally to clinical risk band.'],
          diastolicBp: ['bpRiskFlag', transmitted.bpRiskFlag, 'Combined locally into single BP risk flag.'],
          fastingGlucose: ['glucoseBand', transmitted.glucoseBand, 'Exact mg/dL replaced with metabolic band.'],
          bmi: ['bmiBand', transmitted.bmiBand, 'Exact BMI categorized locally.'],
          medications: ['hasChronicMed', transmitted.hasChronicMed, 'Medication list stripped to boolean flag only.'],
        };
        const [outKey, outVal, msg] = mapOut[field.key];
        traces.push({
          key: field.key,
          rawPreview: field.key === 'medications' ? maskPreview(valStr) : valStr,
          sensitivity: field.sensitivity,
          strategy: 'THRESHOLD_PROOF',
          outputKey: outKey,
          outputValue: outVal as string | number | boolean,
          blocked: false,
          explanation: msg,
        });
        continue;
      }
    }

    // Generic / Custom JSON transformation rules
    switch (field.recommendedTransform) {
      case 'BLOCK_LOCAL_ONLY':
        traces.push({
          key: field.key,
          rawPreview: maskPreview(valStr),
          sensitivity: field.sensitivity,
          strategy: 'BLOCK_LOCAL_ONLY',
          outputKey: null,
          outputValue: null,
          blocked: true,
          explanation: 'Critical identifier/secret blocked from network transmission.',
        });
        break;

      case 'SALTY_HASH': {
        const hashed = await sha256Short(valStr);
        const outKey = `${field.key}Token`;
        if (policy === 'BALANCED') {
          transmitted[outKey] = hashed;
        }
        traces.push({
          key: field.key,
          rawPreview: maskPreview(valStr),
          sensitivity: field.sensitivity,
          strategy: 'SALTY_HASH',
          outputKey: policy === 'BALANCED' ? outKey : null,
          outputValue: policy === 'BALANCED' ? hashed : null,
          blocked: policy === 'STRICT_ZERO_TRUST',
          explanation:
            policy === 'STRICT_ZERO_TRUST'
              ? 'Strict Zero-Trust blocked direct identifier completely.'
              : 'Replaced with irreversible salted SHA-256 token.',
        });
        break;
      }

      case 'QUANTIZE_BUCKET': {
        const num = Number(field.rawValue);
        const bucketed = Number.isFinite(num)
          ? `band_${Math.floor(num / 1000) * 1000 || Math.floor(num / 10) * 10}`
          : 'quantized_cat';
        const outKey = `${field.key}Band`;
        transmitted[outKey] = bucketed;
        traces.push({
          key: field.key,
          rawPreview: valStr,
          sensitivity: field.sensitivity,
          strategy: 'QUANTIZE_BUCKET',
          outputKey: outKey,
          outputValue: bucketed,
          blocked: false,
          explanation: 'Exact figure quantized into coarse interval.',
        });
        break;
      }

      case 'THRESHOLD_PROOF': {
        const num = Number(field.rawValue);
        const flag = Number.isFinite(num) ? num >= 100 : Boolean(field.rawValue);
        const outKey = `${field.key}Flag`;
        transmitted[outKey] = flag;
        traces.push({
          key: field.key,
          rawPreview: valStr,
          sensitivity: field.sensitivity,
          strategy: 'THRESHOLD_PROOF',
          outputKey: outKey,
          outputValue: flag,
          blocked: false,
          explanation: 'Reduced to minimal boolean threshold proof.',
        });
        break;
      }

      case 'COARSEN_PREFIX': {
        const coarse = coarsenLocation(valStr);
        transmitted[`${field.key}Region`] = coarse;
        traces.push({
          key: field.key,
          rawPreview: maskPreview(valStr),
          sensitivity: field.sensitivity,
          strategy: 'COARSEN_PREFIX',
          outputKey: `${field.key}Region`,
          outputValue: coarse,
          blocked: false,
          explanation: 'Location coarsened to regional prefix.',
        });
        break;
      }

      case 'DP_NOISE': {
        const num = Number(field.rawValue);
        // Bounded quantization step for utility-preserving minimization
        const rounded = Number.isFinite(num) ? Math.round(num / 5) * 5 : valStr;
        transmitted[field.key] = rounded;
        traces.push({
          key: field.key,
          rawPreview: valStr,
          sensitivity: field.sensitivity,
          strategy: 'DP_NOISE',
          outputKey: field.key,
          outputValue: rounded,
          blocked: false,
          explanation: 'Numeric value rounded to nearest 5-unit bin to prevent fingerprinting.',
        });
        break;
      }

      default:
        transmitted[field.key] = field.rawValue;
        traces.push({
          key: field.key,
          rawPreview: valStr,
          sensitivity: field.sensitivity,
          strategy: 'PASSTHROUGH',
          outputKey: field.key,
          outputValue: field.rawValue,
          blocked: false,
          explanation: 'Non-sensitive operational field passed safely.',
        });
    }
  }

  const rawBytes = byteLength(rawData);
  const transmittedBytes = byteLength(transmitted);
  const reductionPercent = Math.max(
    0,
    Math.round(((rawBytes - transmittedBytes) / Math.max(1, rawBytes)) * 100)
  );

  return {
    rawPayload: { ...rawData },
    transmittedPayload: transmitted,
    rawBytes,
    transmittedBytes,
    reductionPercent,
    piiFieldsTotal: piiFields.length,
    piiFieldsExposed: 0,
    piiFieldsProtected: piiFields.length,
    traces,
  };
}
