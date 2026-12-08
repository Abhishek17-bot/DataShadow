import type { ComputationTask, ScenarioId } from '../types/datashadow';

export interface ScenarioFieldMeta {
  key: string;
  label: string;
  type: 'text' | 'number';
  placeholder?: string;
}

export interface ScenarioConfig {
  id: ScenarioId;
  title: string;
  subtitle: string;
  traditionalRisk: string;
  fields: ScenarioFieldMeta[];
  defaultData: Record<string, string | number | boolean>;
  tasks: ComputationTask[];
}

export const SCENARIOS: Record<ScenarioId, ScenarioConfig> = {
  fintech_loan: {
    id: 'fintech_loan',
    title: 'FinTech Loan & Rate Check',
    subtitle: 'Check eligibility and exact APR without exposing salary, debt, SSN, or street address.',
    traditionalRisk: 'Traditional apps upload full income, monthly debt, credit score, SSN, and home address to remote underwriting servers.',
    fields: [
      { key: 'fullName', label: 'Full Name', type: 'text' },
      { key: 'nationalId', label: 'SSN / National ID', type: 'text' },
      { key: 'annualIncome', label: 'Annual Income ($)', type: 'number' },
      { key: 'monthlyDebt', label: 'Monthly Debt Payments ($)', type: 'number' },
      { key: 'creditScore', label: 'Exact Credit Score', type: 'number' },
      { key: 'loanAmount', label: 'Requested Loan ($)', type: 'number' },
      { key: 'termMonths', label: 'Loan Term (Months)', type: 'number' },
      { key: 'homeAddress', label: 'Home Address', type: 'text' },
      { key: 'loanPurpose', label: 'Loan Purpose', type: 'text' },
    ],
    defaultData: {
      fullName: 'Aarav Sharma',
      nationalId: '123-45-6789',
      annualIncome: 96000,
      monthlyDebt: 1450,
      creditScore: 748,
      loanAmount: 32000,
      termMonths: 36,
      homeAddress: '420 MG Road, Bengaluru 560001',
      loanPurpose: 'home_improvement',
    },
    tasks: [
      {
        id: 't1',
        name: 'DTI Ratio & Eligibility Proof',
        description: 'Computes debt-to-income ratio from raw salary and debt inside browser RAM.',
        computationClass: 'SENSITIVE_FEATURE_EXTRACTION',
        dependsOnFields: ['annualIncome', 'monthlyDebt'],
        requiresRemoteKnowledge: false,
        canRunOfflineWithCache: true,
      },
      {
        id: 't2',
        name: 'Identity Pseudonymization',
        description: 'Blocks direct name and hashes national ID with ephemeral Web Crypto salt.',
        computationClass: 'CRYPTOGRAPHIC_TOKENIZATION',
        dependsOnFields: ['fullName', 'nationalId'],
        requiresRemoteKnowledge: false,
        canRunOfflineWithCache: true,
      },
      {
        id: 't3',
        name: 'k-Anonymous Feature Bucketing',
        description: 'Quantizes salary, credit score, loan amount, and street address into coarse bands.',
        computationClass: 'PRIVACY_PRESERVING_AGGREGATION',
        dependsOnFields: ['annualIncome', 'creditScore', 'loanAmount', 'homeAddress'],
        requiresRemoteKnowledge: false,
        canRunOfflineWithCache: true,
      },
      {
        id: 't4',
        name: 'Cohort APR & Lender Tier Lookup',
        description: 'Queries server using ONLY anonymous bands & boolean DTI proof for current market rates.',
        computationClass: 'COHORT_BENCHMARKING',
        dependsOnFields: ['termMonths', 'loanPurpose'],
        requiresRemoteKnowledge: true,
        canRunOfflineWithCache: true,
      },
      {
        id: 't5',
        name: 'Personalized Offer Reconstruction',
        description: 'Combines remote base APR rules with local raw loan amount & DTI to calculate exact EMI.',
        computationClass: 'PERSONALIZED_RECONSTRUCTION',
        dependsOnFields: ['annualIncome', 'monthlyDebt', 'creditScore', 'loanAmount', 'termMonths'],
        requiresRemoteKnowledge: false,
        canRunOfflineWithCache: true,
      },
    ],
  },

  health_triage: {
    id: 'health_triage',
    title: 'Health & Wellness Triage',
    subtitle: 'Receive personalized clinical guidance without leaking exact vitals, medications, or identity.',
    traditionalRisk: 'Traditional telehealth intake forms transmit raw patient names, blood pressure, glucose, BMI, and prescriptions in plain API payloads.',
    fields: [
      { key: 'patientName', label: 'Patient Name', type: 'text' },
      { key: 'email', label: 'Contact Email', type: 'text' },
      { key: 'age', label: 'Exact Age', type: 'number' },
      { key: 'systolicBp', label: 'Systolic BP (mmHg)', type: 'number' },
      { key: 'diastolicBp', label: 'Diastolic BP (mmHg)', type: 'number' },
      { key: 'fastingGlucose', label: 'Fasting Glucose (mg/dL)', type: 'number' },
      { key: 'bmi', label: 'Exact BMI', type: 'number' },
      { key: 'medications', label: 'Current Medications', type: 'text' },
      { key: 'postalCode', label: 'Postal / ZIP Code', type: 'text' },
    ],
    defaultData: {
      patientName: 'Maya Patel',
      email: 'maya.patel@example.com',
      age: 34,
      systolicBp: 132,
      diastolicBp: 84,
      fastingGlucose: 108,
      bmi: 25.8,
      medications: 'Metformin 500mg',
      postalCode: '560034',
    },
    tasks: [
      {
        id: 'h1',
        name: 'Vitals Risk Flagging',
        description: 'Evaluates BP stage, metabolic threshold, and BMI band locally in browser.',
        computationClass: 'SENSITIVE_FEATURE_EXTRACTION',
        dependsOnFields: ['systolicBp', 'diastolicBp', 'fastingGlucose', 'bmi'],
        requiresRemoteKnowledge: false,
        canRunOfflineWithCache: true,
      },
      {
        id: 'h2',
        name: 'PHI Identifier Redaction',
        description: 'Blocks patient name & medication list; salts email if Balanced mode is active.',
        computationClass: 'CRYPTOGRAPHIC_TOKENIZATION',
        dependsOnFields: ['patientName', 'email', 'medications'],
        requiresRemoteKnowledge: false,
        canRunOfflineWithCache: true,
      },
      {
        id: 'h3',
        name: 'Demographic & Geo Coarsening',
        description: 'Converts exact age to decade and postal code to 3-digit region prefix.',
        computationClass: 'PRIVACY_PRESERVING_AGGREGATION',
        dependsOnFields: ['age', 'postalCode'],
        requiresRemoteKnowledge: false,
        canRunOfflineWithCache: true,
      },
      {
        id: 'h4',
        name: 'Clinical Guideline Cohort Fetch',
        description: 'Fetches evidence-based target thresholds using only anonymized risk flags.',
        computationClass: 'COHORT_BENCHMARKING',
        dependsOnFields: [],
        requiresRemoteKnowledge: true,
        canRunOfflineWithCache: true,
      },
      {
        id: 'h5',
        name: 'Personal Care Plan Reconstruction',
        description: 'Computes exact systolic delta and local cardiometabolic score inside browser.',
        computationClass: 'PERSONALIZED_RECONSTRUCTION',
        dependsOnFields: ['systolicBp', 'diastolicBp', 'fastingGlucose', 'bmi'],
        requiresRemoteKnowledge: false,
        canRunOfflineWithCache: true,
      },
    ],
  },

  custom_json: {
    id: 'custom_json',
    title: 'Custom JSON Sandbox',
    subtitle: 'Paste or edit any JSON object to test automatic PII classification, minimization, and routing.',
    traditionalRisk: 'Developers frequently serialize entire state objects to analytics or API endpoints without field-level classification.',
    fields: [],
    defaultData: {
      username: 'dev_user_42',
      email: 'alex.rivera@company.io',
      apiSecret: 'sk-live-9876543210abcdef',
      salary: 112500,
      postalCode: '94107',
      planTier: 'pro_annual',
      requestsPerDay: 43,
    },
    tasks: [
      {
        id: 'c1',
        name: 'Schema & Pattern Classification',
        description: 'Scans every key and value pattern for PII, credentials, financial, and geo fields.',
        computationClass: 'SENSITIVE_FEATURE_EXTRACTION',
        dependsOnFields: ['email', 'apiSecret', 'salary', 'postalCode'],
        requiresRemoteKnowledge: false,
        canRunOfflineWithCache: true,
      },
      {
        id: 'c2',
        name: 'Credential & Direct PII Quarantine',
        description: 'Blocks API secrets and hashes direct contact identifiers via Web Crypto.',
        computationClass: 'CRYPTOGRAPHIC_TOKENIZATION',
        dependsOnFields: ['apiSecret', 'email'],
        requiresRemoteKnowledge: false,
        canRunOfflineWithCache: true,
      },
      {
        id: 'c3',
        name: 'Numeric & Geo Minimization',
        description: 'Buckets financial figures, coarsens postal codes, and bins telemetry counts.',
        computationClass: 'PRIVACY_PRESERVING_AGGREGATION',
        dependsOnFields: ['salary', 'postalCode', 'requestsPerDay'],
        requiresRemoteKnowledge: false,
        canRunOfflineWithCache: true,
      },
      {
        id: 'c4',
        name: 'Zero-Trust Server Policy Audit',
        description: 'Transmits minimized payload to server guard to verify zero raw PII leakage.',
        computationClass: 'COHORT_BENCHMARKING',
        dependsOnFields: ['planTier', 'username'],
        requiresRemoteKnowledge: true,
        canRunOfflineWithCache: true,
      },
      {
        id: 'c5',
        name: 'Local Compliance Reconstruction',
        description: 'Merges server audit receipt with local state to produce actionable trust report.',
        computationClass: 'PERSONALIZED_RECONSTRUCTION',
        dependsOnFields: ['email', 'apiSecret', 'salary'],
        requiresRemoteKnowledge: false,
        canRunOfflineWithCache: true,
      },
    ],
  },
};
