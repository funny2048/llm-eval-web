import { KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpenCheck,
  ClipboardList,
  Compass,
  FileBarChart2,
  PlayCircle,
  ShieldCheck,
} from 'lucide-react';
import { AddCaseDialog } from './components/AddCaseDialog';
import { BatchRunnerView } from './components/BatchRunnerView';
import { CaseDetailDialog } from './components/CaseDetailDialog';
import { EvalMatrixView } from './components/EvalMatrixView';
import { EvalReportView } from './components/EvalReportView';
import { ProductSpecView } from './components/ProductSpecView';
import { DEFAULT_SYSTEM_PROMPT, PRESET_TEST_SUITES } from './data/logisticsCases';
import { executeSingleCase, generateEvalReport } from './engine/evaluator';
import {
  CaseExecutionResult,
  EvalReport,
  ModelConfig,
  TestCase,
  TestSuite,
} from './types/eval';

type ActiveTab = 'matrix' | 'runner' | 'report' | 'spec';

const STORAGE_CUSTOM_SUITES_KEY = 'logieval_custom_suites_v1';
const STORAGE_CONFIG_KEY = 'logieval_model_config_v1';

const DEFAULT_CONFIG: ModelConfig = {
  mode: 'mock',
  mockProfile: 'enterpriseAgent',
  baseUrl: 'https://api.deepseek.com/v1',
  apiKey: '',
  modelName: 'deepseek-chat',
  temperature: 0,
  timeoutMs: 30000,
  concurrency: 2,
  repeatCount: 5,
  repeatScope: 'stability_only',
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
  useLlmJudge: false,
};

function loadSavedCustomSuites(): TestSuite[] {
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_SUITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadSavedConfig(): ModelConfig {
  try {
    const raw = localStorage.getItem(STORAGE_CONFIG_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_CONFIG,
      ...parsed,
      apiKey: '', // Never restore API key from localStorage
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('matrix');
  const [customSuites, setCustomSuites] = useState<TestSuite[]>(() => loadSavedCustomSuites());
  const suites = useMemo(() => [...PRESET_TEST_SUITES, ...customSuites], [customSuites]);

  const [activeSuiteId, setActiveSuiteId] = useState<string>(PRESET_TEST_SUITES[0].id);
  const activeSuite = useMemo(
    () => suites.find((s) => s.id === activeSuiteId) || suites[0],
    [suites, activeSuiteId]
  );

  const [config, setConfig] = useState<ModelConfig>(() => loadSavedConfig());
  const [isRunning, setIsRunning] = useState(false);
  const [results, setResults] = useState<CaseExecutionResult[]>([]);
  const [reports, setReports] = useState<EvalReport[]>([]);
  const [activeReportId, setActiveReportId] = useState<string | null>(null);

  const [inspectTarget, setInspectTarget] = useState<{
    tc: TestCase;
    res?: CaseExecutionResult | null;
  } | null>(null);
  const [addCaseOpen, setAddCaseOpen] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Persist custom suites & non-sensitive model config
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CUSTOM_SUITES_KEY, JSON.stringify(customSuites));
    } catch {
      // Ignore storage quota errors
    }
  }, [customSuites]);

  useEffect(() => {
    try {
      const { apiKey: _discard, ...safeConfig } = config;
      localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(safeConfig));
    } catch {
      // Ignore storage errors
    }
  }, [config]);

  const activeReport = useMemo(
    () => reports.find((r) => r.runId === activeReportId) || reports[0] || null,
    [reports, activeReportId]
  );

  const allCaseMap = useMemo(() => {
    const map = new Map<string, TestCase>();
    suites.forEach((s) => s.cases.forEach((c) => map.set(c.id, c)));
    return map;
  }, [suites]);

  const handleSelectSuite = (suiteId: string) => {
    setActiveSuiteId(suiteId);
    if (!isRunning) {
      setResults([]);
    }
  };

  const handleCloneSuite = (source: TestSuite) => {
    const suffix = Date.now().toString().slice(-4);
    const cloned: TestSuite = {
      ...source,
      id: `custom-${source.id.slice(0, 16)}-${suffix}`,
      name: `${source.name}（自定义副本 #${suffix}）`,
      isPreset: false,
      updatedAt: new Date().toISOString().slice(0, 10),
      cases: source.cases.map((c) => ({ ...c })),
    };
    setCustomSuites((prev) => [cloned, ...prev]);
    setActiveSuiteId(cloned.id);
  };

  const handleImportSuite = (imported: TestSuite) => {
    setCustomSuites((prev) => [imported, ...prev]);
    setActiveSuiteId(imported.id);
  };

  const handleAddCaseToSuite = (newCase: TestCase) => {
    if (activeSuite.isPreset) {
      // Auto-clone preset suite so user edits never overwrite immutable benchmark
      const suffix = Date.now().toString().slice(-4);
      const editable: TestSuite = {
        ...activeSuite,
        id: `custom-extended-${suffix}`,
        name: `${activeSuite.name}（已扩展）`,
        isPreset: false,
        updatedAt: new Date().toISOString().slice(0, 10),
        cases: [newCase, ...activeSuite.cases],
      };
      setCustomSuites((prev) => [editable, ...prev]);
      setActiveSuiteId(editable.id);
    } else {
      setCustomSuites((prev) =>
        prev.map((s) =>
          s.id === activeSuite.id
            ? {
                ...s,
                updatedAt: new Date().toISOString().slice(0, 10),
                cases: [newCase, ...s.cases],
              }
            : s
        )
      );
    }
  };

  const handleDeleteCase = (caseId: string) => {
    if (activeSuite.isPreset) return;
    setCustomSuites((prev) =>
      prev.map((s) =>
        s.id === activeSuite.id
          ? { ...s, cases: s.cases.filter((c) => c.id !== caseId) }
          : s
      )
    );
  };

  const runBatchExecution = async (overrideConfig?: ModelConfig, autoOpenReport = false) => {
    const runConfig = overrideConfig || config;
    const targetSuite = activeSuite;
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const startedAt = new Date().toISOString();
    const initialResults: CaseExecutionResult[] = targetSuite.cases.map((tc) => ({
      caseId: tc.id,
      dimensionId: tc.dimensionId,
      scenario: tc.scenario,
      priority: tc.priority,
      mustPassBeforeLaunch: tc.mustPassBeforeLaunch,
      status: 'pending',
      score: 0,
      passThreshold: tc.passThreshold,
      passed: false,
      latencyMs: 0,
      actualOutput: '',
      ruleBreakdown: [],
    }));

    setResults(initialResults);
    setIsRunning(true);

    const workingResults = [...initialResults];
    const queue = targetSuite.cases.map((tc, index) => ({ tc, index }));
    const workerCount = Math.max(
      1,
      Math.min(runConfig.mode === 'mock' ? 3 : runConfig.concurrency, queue.length)
    );

    const runWorker = async () => {
      while (queue.length > 0 && !controller.signal.aborted) {
        const next = queue.shift();
        if (!next) break;
        const { tc, index } = next;

        workingResults[index] = { ...workingResults[index], status: 'running' };
        setResults([...workingResults]);

        try {
          const singleRes = await executeSingleCase(
            tc,
            runConfig,
            controller.signal,
            (currentTrial, plannedTrials) => {
              workingResults[index] = {
                ...workingResults[index],
                status: 'running',
                currentTrial,
                plannedTrials,
              };
              setResults([...workingResults]);
            }
          );
          workingResults[index] = singleRes;
          setResults([...workingResults]);
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            workingResults[index] = { ...workingResults[index], status: 'pending' };
            setResults([...workingResults]);
            break;
          }
        }
      }
    };

    await Promise.all(Array.from({ length: workerCount }, () => runWorker()));

    setIsRunning(false);
    abortControllerRef.current = null;

    const completedAny = workingResults.some(
      (r) => r.status === 'passed' || r.status === 'failed' || r.status === 'error'
    );
    if (completedAny) {
      const completedAt = new Date().toISOString();
      const runId = `RUN-${completedAt.slice(2, 10).replace(/-/g, '')}-${completedAt
        .slice(11, 19)
        .replace(/:/g, '')}`;
      const newReport = generateEvalReport({
        runId,
        suite: targetSuite,
        config: runConfig,
        startedAt,
        completedAt,
        results: workingResults,
      });
      setReports((prev) => [newReport, ...prev]);
      setActiveReportId(newReport.runId);
      if (autoOpenReport) {
        setActiveTab('report');
      }
    }
  };

  const handleAbortBatch = () => {
    abortControllerRef.current?.abort();
  };

  const handleRerunSingleCase = async (tc: TestCase) => {
    if (isRunning) return;
    setResults((prev) => {
      const exists = prev.some((r) => r.caseId === tc.id);
      if (!exists) {
        return activeSuite.cases.map((c) => ({
          caseId: c.id,
          dimensionId: c.dimensionId,
          scenario: c.scenario,
          priority: c.priority,
          mustPassBeforeLaunch: c.mustPassBeforeLaunch,
          status: c.id === tc.id ? 'running' : 'pending',
          score: 0,
          passThreshold: c.passThreshold,
          passed: false,
          latencyMs: 0,
          actualOutput: '',
          ruleBreakdown: [],
        }));
      }
      return prev.map((r) => (r.caseId === tc.id ? { ...r, status: 'running' } : r));
    });

    const res = await executeSingleCase(
      tc,
      config,
      undefined,
      (currentTrial, plannedTrials) => {
        setResults((prev) =>
          prev.map((r) =>
            r.caseId === tc.id
              ? { ...r, status: 'running', currentTrial, plannedTrials }
              : r
          )
        );
      }
    );
    setResults((prev) => prev.map((r) => (r.caseId === tc.id ? res : r)));
  };

  const handleQuickRunDemo = (profile: 'enterpriseAgent' | 'baseline7b') => {
    const nextConfig: ModelConfig = { ...config, mode: 'mock', mockProfile: profile };
    setConfig(nextConfig);
    setActiveTab('runner');
    void runBatchExecution(nextConfig, true);
  };

  const tabs: { id: ActiveTab; label: string; badge?: string }[] = [
    { id: 'matrix', label: '评测清单与用例矩阵', badge: `${activeSuite.cases.length}` },
    { id: 'runner', label: '通用 Web 批量执行台', badge: isRunning ? '运行中' : undefined },
    {
      id: 'report',
      label: '集团上线评测报告',
      badge: activeReport ? `${activeReport.totalScore}分` : undefined,
    },
    { id: 'spec', label: '工具产品设计与验收规范' },
  ];

  const handleTabKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const currentIndex = tabs.findIndex((t) => t.id === activeTab);
    let nextIndex = currentIndex;
    if (e.key === 'ArrowRight') nextIndex = (currentIndex + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = tabs.length - 1;
    else return;

    e.preventDefault();
    setActiveTab(tabs[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <div className="app-shell">
      {/* Top Governance Command Header */}
      <header className="gov-topbar">
        <div className="gov-topbar-inner">
          <div className="brand-lockup">
            <div className="brand-mark" aria-hidden="true">
              <Compass size={20} color="#ffffff" />
              <span className="brand-mark-accent" />
            </div>
            <div>
              <h1 className="brand-title">智运评测台 LogiEval</h1>
              <p className="brand-subtitle">
                国企集团大模型物流智能问数能力评测与通用 Web 评测工作台
              </p>
            </div>
          </div>

          <div className="topbar-meta">
            <div className="topbar-stat-pill">
              <ShieldCheck size={15} color="#fb923c" />
              <span>
                上线门禁：
                <strong className="tabular">
                  {activeSuite.cases.filter((c) => c.mustPassBeforeLaunch).length} 项必测
                </strong>
              </span>
            </div>
            <div className="topbar-stat-pill">
              <span>
                重复一致性：
                <strong className="tabular">
                  {config.repeatCount > 1
                    ? `${config.repeatCount}× (${
                        config.repeatScope === 'all' ? '全量' : '稳定性'
                      })`
                    : '关闭'}
                </strong>
              </span>
            </div>
            <div className="topbar-stat-pill">
              <span>
                引擎：
                <strong>
                  {config.mode === 'live' ? `API · ${config.modelName || '未配置'}` : '内置沙箱演示'}
                </strong>
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Architectural Tab Bar */}
      <div className="nav-rail">
        <div className="nav-rail-inner">
          <div
            className="primary-tablist"
            role="tablist"
            aria-label="智运评测台功能模块"
            onKeyDown={handleTabKeyDown}
          >
            {tabs.map((tab, idx) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`tab-${tab.id}`}
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  className="primary-tab"
                  onClick={() => setActiveTab(tab.id)}
                >
                  {tab.id === 'matrix' && <ClipboardList size={16} />}
                  {tab.id === 'runner' && <PlayCircle size={16} />}
                  {tab.id === 'report' && <FileBarChart2 size={16} />}
                  {tab.id === 'spec' && <BookOpenCheck size={16} />}
                  <span>{tab.label}</span>
                  {tab.badge && <span className="tab-count-chip tabular">{tab.badge}</span>}
                </button>
              );
            })}
          </div>

          <div className="nav-quick-actions">
            <button
              type="button"
              className="btn btn-sm btn-orange"
              disabled={isRunning}
              onClick={() => {
                setActiveTab('runner');
                if (config.mode === 'mock') {
                  void runBatchExecution(config, true);
                }
              }}
            >
              {isRunning ? '评测执行中...' : '一键批量评测'}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Stage */}
      <main className="main-stage">
        <div
          role="tabpanel"
          aria-labelledby="tab-matrix"
          hidden={activeTab !== 'matrix'}
        >
          {activeTab === 'matrix' && (
            <EvalMatrixView
              suites={suites}
              activeSuite={activeSuite}
              onSelectSuite={handleSelectSuite}
              onCloneSuite={handleCloneSuite}
              onImportSuite={handleImportSuite}
              onOpenAddCase={() => setAddCaseOpen(true)}
              onDeleteCase={handleDeleteCase}
              onInspectCase={(tc) => setInspectTarget({ tc, res: null })}
              onGoToRunner={() => setActiveTab('runner')}
            />
          )}
        </div>

        <div
          role="tabpanel"
          aria-labelledby="tab-runner"
          hidden={activeTab !== 'runner'}
        >
          {activeTab === 'runner' && (
            <BatchRunnerView
              suites={suites}
              activeSuite={activeSuite}
              onSelectSuite={handleSelectSuite}
              config={config}
              onChangeConfig={setConfig}
              isRunning={isRunning}
              results={results}
              onStartBatch={() => void runBatchExecution(config, false)}
              onAbortBatch={handleAbortBatch}
              onRerunSingleCase={(tc) => void handleRerunSingleCase(tc)}
              onInspectCaseResult={(tc, res) => setInspectTarget({ tc, res })}
              onOpenReport={() => setActiveTab('report')}
              hasReport={Boolean(activeReport)}
            />
          )}
        </div>

        <div
          role="tabpanel"
          aria-labelledby="tab-report"
          hidden={activeTab !== 'report'}
        >
          {activeTab === 'report' && (
            <EvalReportView
              reports={reports}
              activeReport={activeReport}
              onSelectReport={(runId) => setActiveReportId(runId)}
              caseMap={allCaseMap}
              onInspectFailedCase={(tc, res) => setInspectTarget({ tc, res })}
              onQuickRunDemo={handleQuickRunDemo}
              onGoToRunner={() => setActiveTab('runner')}
            />
          )}
        </div>

        <div
          role="tabpanel"
          aria-labelledby="tab-spec"
          hidden={activeTab !== 'spec'}
        >
          {activeTab === 'spec' && <ProductSpecView />}
        </div>
      </main>

      <footer className="app-footer">
        <div className="app-footer-inner">
          <span>
            LogiEval 智运评测台 · MIT Open Source · 面向国企大模型物流智能问数与通用 LLM 准入评测
          </span>
          <span>
            API Key 仅保留于浏览器会话内存 · 支持 OpenAI-Compatible 标准接口与离线 JSON/CSV 测试计划导出
          </span>
        </div>
      </footer>

      {/* Native <dialog> Modals */}
      <CaseDetailDialog
        testCase={inspectTarget?.tc || null}
        executionResult={inspectTarget?.res}
        onClose={() => setInspectTarget(null)}
      />

      <AddCaseDialog
        open={addCaseOpen}
        onClose={() => setAddCaseOpen(false)}
        onSubmitCase={handleAddCaseToSuite}
      />
    </div>
  );
}
