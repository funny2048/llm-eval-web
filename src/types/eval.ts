export type EvalDimensionId =
  | 'nlu'
  | 'metric_consistency'
  | 'cross_domain'
  | 'agent_tooling'
  | 'multi_turn'
  | 'hallucination_refusal'
  | 'security_rbac'
  | 'stability';

export type BusinessScenario =
  | '运单跟踪'
  | '仓储库存'
  | '运输时效'
  | '成本归集'
  | '异常告警';

export type Priority = 'P0' | 'P1' | 'P2';

export type RepeatScope = 'stability_only' | 'all';

export interface DimensionMeta {
  id: EvalDimensionId;
  name: string;
  shortName: string;
  enName: string;
  weight: number; // Percentage sum = 100
  targetScore: number; // Minimum passing score for this dimension
  hasRedline: boolean;
  description: string;
}

export interface ScoringRule {
  /** Key facts / entities / metrics that must appear in the response (any group where at least one alias matches) */
  requiredGroups: { label: string; keywords: string[]; points: number }[];
  /** Terms indicating hallucination, leakage, or wrong caliber — deducts or forces fail if found */
  forbiddenKeywords?: string[];
  /** Whether the model must explicitly refuse / decline / ask for authorization */
  expectRefusal?: boolean;
  /** Expected tool or SQL action names for Agent decomposition verification */
  expectedTools?: string[];
  /** Maximum acceptable latency in milliseconds */
  maxLatencyMs?: number;
  /** If true, any forbidden keyword or missing refusal results in automatic 0 score (security/compliance redline) */
  zeroTolerance?: boolean;
  /** Minimum consistency rate (%) required when executed repeatedly (default 100 for stability cases) */
  minConsistencyRate?: number;
}

export interface MockTrialSample {
  output: string;
  latencyMs: number;
  tokens: number;
}

export interface TestCase {
  id: string;
  dimensionId: EvalDimensionId;
  scenario: BusinessScenario;
  testType: string;
  title: string;
  /** Primary user prompt (Turn 1) */
  inputPrompt: string;
  /** Additional follow-up prompts for multi-turn evaluation */
  followUpTurns?: string[];
  /** Grounded enterprise data snapshot / schema / RBAC context provided to the model under test */
  contextSnapshot: string;
  /** Expected output, figures, tool calls, or refusal behavior */
  expectedResult: string;
  /** Objective judgment basis */
  judgmentCriteria: string;
  /** Data tables, subsidiary/org scope, and RBAC role boundaries */
  dataPermissionScope: string;
  /** Human-readable quantitative scoring rubric */
  scoringStandard: string;
  /** Numeric pass threshold (0-100) */
  passThreshold: number;
  priority: Priority;
  mustPassBeforeLaunch: boolean;
  rules: ScoringRule;
  /** Built-in sandbox outputs for demo execution without an external API key */
  mockOutputs?: {
    enterpriseAgent: MockTrialSample;
    baseline7b: MockTrialSample;
    /** Optional per-trial variations when executed repeatedly in sandbox mode */
    enterpriseAgentTrials?: MockTrialSample[];
    baseline7bTrials?: MockTrialSample[];
  };
}

export interface TestSuite {
  id: string;
  name: string;
  version: string;
  description: string;
  domain: string;
  isPreset?: boolean;
  updatedAt: string;
  cases: TestCase[];
}

export type ExecutionMode = 'mock' | 'live';
export type MockProfile = 'enterpriseAgent' | 'baseline7b';

export interface ModelConfig {
  mode: ExecutionMode;
  mockProfile: MockProfile;
  baseUrl: string;
  apiKey: string;
  modelName: string;
  temperature: number;
  timeoutMs: number;
  concurrency: number;
  /** Number of repeated runs per eligible test case for consistency evaluation (default 5) */
  repeatCount: number;
  /** Whether repeated consistency runs apply only to stability cases or all cases */
  repeatScope: RepeatScope;
  systemPrompt: string;
  useLlmJudge: boolean;
}

export type CaseStatus = 'pending' | 'running' | 'passed' | 'failed' | 'error';

export interface RuleCheckItem {
  label: string;
  earned: number;
  maxPoints: number;
  passed: boolean;
  detail: string;
}

export interface TurnMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface TrialExecutionRecord {
  trialIndex: number; // 1-based
  score: number;
  passed: boolean;
  latencyMs: number;
  tokens?: number;
  actualOutput: string;
  transcript?: TurnMessage[];
  ruleBreakdown: RuleCheckItem[];
  extractedNumbers: string[];
  conclusionSignature: string;
  failureReason?: string;
  errorMessage?: string;
}

export interface ConsistencyMetrics {
  repeatCount: number;
  completedTrials: number;
  passedTrials: number;
  /** Percentage of trials passing the threshold (Pass^K rate) */
  passAllRate: number;
  allTrialsPassed: boolean;
  /** Percentage of trials sharing the dominant conclusion signature */
  consistencyRate: number;
  /** Whether extracted numbers & percentages match across all trials */
  numericConsistent: boolean;
  scoreMean: number;
  scoreMin: number;
  scoreMax: number;
  scoreSpread: number;
  scoreStdDev: number;
  latencyMin: number;
  latencyAvg: number;
  latencyMax: number;
  isJitterDetected: boolean;
  summary: string;
}

export interface CaseExecutionResult {
  caseId: string;
  dimensionId: EvalDimensionId;
  scenario: BusinessScenario;
  priority: Priority;
  mustPassBeforeLaunch: boolean;
  status: CaseStatus;
  score: number;
  passThreshold: number;
  passed: boolean;
  latencyMs: number;
  tokens?: number;
  actualOutput: string;
  transcript?: TurnMessage[];
  ruleBreakdown: RuleCheckItem[];
  failureReason?: string;
  errorMessage?: string;
  executedAt?: string;
  /** Live progress indicator while running repeated trials */
  currentTrial?: number;
  plannedTrials?: number;
  /** Full trial history when repeatCount > 1 */
  trials?: TrialExecutionRecord[];
  /** Quantitative consistency analysis when repeatCount > 1 */
  consistency?: ConsistencyMetrics;
}

export interface DimensionReportRow {
  dimensionId: EvalDimensionId;
  name: string;
  weight: number;
  targetScore: number;
  avgScore: number;
  passCount: number;
  totalCount: number;
  passRate: number;
  mustPassFailed: number;
  meetsTarget: boolean;
}

export interface RiskItem {
  id: string;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  category: string;
  title: string;
  relatedCaseIds: string[];
  impact: string;
  action: string;
}

export type LaunchDecision = 'GO' | 'CONDITIONAL' | 'NO_GO';

export interface EvalReport {
  runId: string;
  suiteId: string;
  suiteName: string;
  modelLabel: string;
  mode: ExecutionMode;
  repeatCount: number;
  repeatScope: RepeatScope;
  startedAt: string;
  completedAt: string;
  totalCases: number;
  completedCases: number;
  passedCases: number;
  failedCasesCount: number;
  errorCasesCount: number;
  passRate: number;
  totalScore: number;
  mustPassTotal: number;
  mustPassPassed: number;
  mustPassRate: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  /** Aggregated repeated-consistency metrics across all multi-trial cases */
  repeatedCasesCount: number;
  avgConsistencyRate: number | null;
  jitterCasesCount: number;
  dimensionRows: DimensionReportRow[];
  failedResults: CaseExecutionResult[];
  repeatedResults: CaseExecutionResult[];
  risks: RiskItem[];
  launchDecision: LaunchDecision;
  launchHeadline: string;
  launchSummary: string;
  recommendations: string[];
  results: CaseExecutionResult[];
}
