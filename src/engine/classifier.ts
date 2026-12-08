import type {
  DataCategory,
  FieldClassification,
  SensitivityLevel,
  TransformStrategy,
} from '../types/datashadow';

interface ClassificationRule {
  testKey: RegExp;
  testValue?: RegExp;
  sensitivity: SensitivityLevel;
  category: DataCategory;
  transform: TransformStrategy;
  reason: string;
}

const VALUE_PATTERNS: Array<{
  regex: RegExp;
  sensitivity: SensitivityLevel;
  category: DataCategory;
  transform: TransformStrategy;
  reason: string;
}> = [
  {
    regex: /\b\d{3}-\d{2}-\d{4}\b|\b[A-Z]{5}\d{4}[A-Z]\b|\b\d{4}\s?\d{4}\s?\d{4}\b/,
    sensitivity: 'CRITICAL_PII',
    category: 'IDENTITY',
    transform: 'SALTY_HASH',
    reason: 'Matches government ID / SSN / PAN / Aadhaar pattern',
  },
  {
    regex: /\b(?:\d[ -]*?){13,16}\b/,
    sensitivity: 'CRITICAL_PII',
    category: 'FINANCIAL',
    transform: 'BLOCK_LOCAL_ONLY',
    reason: 'Matches payment card number pattern',
  },
  {
    regex: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    sensitivity: 'CRITICAL_PII',
    category: 'CONTACT',
    transform: 'SALTY_HASH',
    reason: 'Matches personal email address format',
  },
  {
    regex: /^(?:\+?\d{1,3}[\s-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}$/,
    sensitivity: 'CRITICAL_PII',
    category: 'CONTACT',
    transform: 'BLOCK_LOCAL_ONLY',
    reason: 'Matches personal phone number format',
  },
  {
    regex: /^(?:sk-|pk_|AIza|ghp_|eyJ[A-Za-z0-9_-]{10,})/,
    sensitivity: 'CRITICAL_PII',
    category: 'CREDENTIAL',
    transform: 'BLOCK_LOCAL_ONLY',
    reason: 'Matches secret token, API key, or JWT credential',
  },
];

const KEY_RULES: ClassificationRule[] = [
  {
    testKey: /(ssn|pan|aadhaar|passport|national.?id|tax.?id|license)/i,
    sensitivity: 'CRITICAL_PII',
    category: 'IDENTITY',
    transform: 'SALTY_HASH',
    reason: 'Government / legal identity identifier',
  },
  {
    testKey: /(password|secret|token|api.?key|pin|cvv|auth)/i,
    sensitivity: 'CRITICAL_PII',
    category: 'CREDENTIAL',
    transform: 'BLOCK_LOCAL_ONLY',
    reason: 'Authentication secret must never leave browser',
  },
  {
    testKey: /(full.?name|first.?name|last.?name|patient.?name|applicant|name)/i,
    sensitivity: 'CRITICAL_PII',
    category: 'IDENTITY',
    transform: 'BLOCK_LOCAL_ONLY',
    reason: 'Direct personal name identifier',
  },
  {
    testKey: /(email|phone|mobile|contact)/i,
    sensitivity: 'CRITICAL_PII',
    category: 'CONTACT',
    transform: 'SALTY_HASH',
    reason: 'Direct contact PII',
  },
  {
    testKey: /(dob|birth|age)/i,
    sensitivity: 'HIGH_SENSITIVE',
    category: 'IDENTITY',
    transform: 'QUANTIZE_BUCKET',
    reason: 'Demographic age / birth data (bucketed for k-anonymity)',
  },
  {
    testKey: /(purpose|category|plan|term|months|currency|city|state|country)/i,
    sensitivity: 'MODERATE',
    category: 'GENERAL',
    transform: 'PASSTHROUGH',
    reason: 'Coarse contextual parameter safe for minimal routing',
  },
  {
    testKey: /(income|salary|wage|balance|debt|loan.?amount|credit.?score|bank|net.?worth|spend)/i,
    sensitivity: 'HIGH_SENSITIVE',
    category: 'FINANCIAL',
    transform: 'QUANTIZE_BUCKET',
    reason: 'Exact financial metric (quantize or compute threshold locally)',
  },
  {
    testKey: /(glucose|bp|blood.?pressure|systolic|diastolic|bmi|weight|heart|medication|diagnosis|hba1c|symptom)/i,
    sensitivity: 'HIGH_SENSITIVE',
    category: 'HEALTH',
    transform: 'THRESHOLD_PROOF',
    reason: 'Protected health information (PHI)',
  },
  {
    testKey: /(address|street|home|lat|lng|lon|coord|gps|zip|postal|pin.?code)/i,
    sensitivity: 'HIGH_SENSITIVE',
    category: 'LOCATION',
    transform: 'COARSEN_PREFIX',
    reason: 'Precise location data (coarsen to regional prefix)',
  },
];

function formatLabel(key: string): string {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/[_-]+/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase())
    .trim();
}

export function classifyField(
  key: string,
  rawValue: string | number | boolean,
  customLabel?: string
): FieldClassification {
  const valueStr = String(rawValue).trim();
  const reasons: string[] = [];

  let sensitivity: SensitivityLevel = 'PUBLIC';
  let category: DataCategory = 'GENERAL';
  let recommendedTransform: TransformStrategy = 'PASSTHROUGH';

  // 1. Content pattern inspection (highest priority)
  for (const pattern of VALUE_PATTERNS) {
    if (pattern.regex.test(valueStr)) {
      sensitivity = pattern.sensitivity;
      category = pattern.category;
      recommendedTransform = pattern.transform;
      reasons.push(pattern.reason);
      break;
    }
  }

  // 2. Semantic key inspection
  for (const rule of KEY_RULES) {
    if (rule.testKey.test(key)) {
      if (reasons.length === 0) {
        sensitivity = rule.sensitivity;
        category = rule.category;
        recommendedTransform = rule.transform;
      }
      if (!reasons.includes(rule.reason)) {
        reasons.push(rule.reason);
      }
      break;
    }
  }

  if (reasons.length === 0) {
    if (typeof rawValue === 'number') {
      sensitivity = 'MODERATE';
      recommendedTransform = 'DP_NOISE';
      reasons.push('Unclassified numeric value — apply bounded quantization');
    } else {
      sensitivity = 'PUBLIC';
      recommendedTransform = 'PASSTHROUGH';
      reasons.push('Non-sensitive operational parameter');
    }
  }

  const allowRawTransmission = sensitivity === 'PUBLIC' || sensitivity === 'MODERATE';

  return {
    key,
    label: customLabel ?? formatLabel(key),
    rawValue,
    sensitivity,
    category,
    reasons,
    recommendedTransform,
    allowRawTransmission,
  };
}

export function classifyProfile(
  data: Record<string, string | number | boolean>,
  labels?: Record<string, string>
): FieldClassification[] {
  return Object.entries(data).map(([key, value]) =>
    classifyField(key, value, labels?.[key])
  );
}
