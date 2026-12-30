import { FormEvent, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Eye,
  EyeOff,
  FileBarChart2,
  Globe,
  Loader2,
  Play,
  Repeat,
  RotateCcw,
  Square,
  Wifi,
  XCircle,
} from 'lucide-react';
import { DIMENSION_MAP } from '../data/dimensions';
import { resolveCaseRepeatCount, testModelConnection } from '../engine/evaluator';
import {
  CaseExecutionResult,
  MockProfile,
  ModelConfig,
  RepeatScope,
  TestCase,
  TestSuite,
} from '../types/eval';

interface BatchRunnerViewProps {
  suites: TestSuite[];
  activeSuite: TestSuite;
  onSelectSuite: (suiteId: string) => void;
  config: ModelConfig;
  onChangeConfig: (next: ModelConfig) => void;
  isRunning: boolean;
  results: CaseExecutionResult[];
  onStartBatch: () => void;
  onAbortBatch: () => void;
  onRerunSingleCase: (tc: TestCase) => void;
  onInspectCaseResult: (tc: TestCase, res: CaseExecutionResult) => void;
  onOpenReport: () => void;
  hasReport: boolean;
}

const API_PRESETS = [
  { label: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
  {
    label: '通义千问 DashScope',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen-plus',
  },
  { label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  { label: '本地 vLLM / Ollama', baseUrl: 'http://localhost:11434/v1', model: 'qwen2.5:14b' },
];

export function BatchRunnerView({
  suites,
  activeSuite,
  onSelectSuite,
  config,
  onChangeConfig,
  isRunning,
  results,
  onStartBatch,
  onAbortBatch,
  onRerunSingleCase,
  onInspectCaseResult,
  onOpenReport,
  hasReport,
}: BatchRunnerViewProps) {
  const [showKey, setShowKey] = useState(false);
  const [testingConn, setTestingConn] = useState(false);
  const [connFeedback, setConnFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'passed' | 'failed' | 'error'>('ALL');

  const completedCount = results.filter(
    (r) => r.status === 'passed' || r.status === 'failed' || r.status === 'error'
  ).length;
  const passedCount = results.filter((r) => r.status === 'passed').length;
  const mustPassResults = results.filter((r) => r.mustPassBeforeLaunch);
  const mustPassDonePassed = mustPassResults.filter((r) => r.status === 'passed').length;
  const progressPct =
    activeSuite.cases.length > 0
      ? Math.round((completedCount / activeSuite.cases.length) * 100)
      : 0;
  const avgLatency =
    completedCount > 0
      ? Math.round(
          results
            .filter((r) => r.latencyMs > 0)
            .reduce((acc, r) => acc + r.latencyMs, 0) / Math.max(1, completedCount)
        )
      : 0;

  // Consistency metrics across completed multi-trial cases
  const repeatedDone = results.filter(
    (r) => r.consistency && r.consistency.repeatCount > 1
  );
  const avgConsistency =
    repeatedDone.length > 0
      ? Math.round(
          (repeatedDone.reduce((acc, r) => acc + (r.consistency?.consistencyRate || 0), 0) /
            repeatedDone.length) *
            10
        ) / 10
      : null;
  const jitterCount = repeatedDone.filter((r) => r.consistency?.isJitterDetected).length;

  // Calculate total planned calls for clear cost/duration expectation
  const repeatedEligibleCount = activeSuite.cases.filter(
    (c) => resolveCaseRepeatCount(c, config) > 1
  ).length;
  const totalPlannedCalls = activeSuite.cases.reduce(
    (sum, c) => sum + resolveCaseRepeatCount(c, config),
    0
  );

  const handleTestConnection = async () => {
    setTestingConn(true);
    setConnFeedback(null);
    const res = await testModelConnection(config);
    setConnFeedback({ ok: res.ok, message: res.message });
    setTestingConn(false);
  };

  const handleRunSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (config.mode === 'live') {
      if (!config.baseUrl.trim() || !config.apiKey.trim() || !config.modelName.trim()) {
        setConnFeedback({
          ok: false,
          message: '实时 API 评测模式需填写完整的 Base URL、API Key 与 Model ID。',
        });
        return;
      }
    }
    setConnFeedback(null);
    onStartBatch();
  };

  const resultMap = new Map(results.map((r) => [r.caseId, r]));

  const visibleCases = activeSuite.cases.filter((tc) => {
    if (statusFilter === 'ALL') return true;
    const r = resultMap.get(tc.id);
    return r?.status === statusFilter;
  });

  return (
    <div className="runner-grid">
      {/* Left: Model & Execution Config Ledger */}
      <aside className="paper-sheet" aria-label="模型接入与批量执行配置">
        <div className="sheet-header">
          <div>
            <h2 className="sheet-title">模型接入与执行参数</h2>
            <p className="sheet-desc">
              支持 OpenAI-Compatible 直连与连续多次重复提问稳定性校验。
            </p>
          </div>
        </div>

        <form
          className="sheet-body"
          style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
          onSubmit={handleRunSubmit}
        >
          {/* Execution Engine Mode Switch */}
          <div className="field-group">
            <span className="field-label">评测运行模式</span>
            <div className="mode-switch-group" role="group" aria-label="选择评测模式">
              <button
                type="button"
                className="mode-switch-btn"
                aria-pressed={config.mode === 'live'}
                onClick={() => onChangeConfig({ ...config, mode: 'live' })}
              >
                <Globe size={15} /> 真实 API 评测
              </button>
              <button
                type="button"
                className="mode-switch-btn"
                aria-pressed={config.mode === 'mock'}
                onClick={() => onChangeConfig({ ...config, mode: 'mock' })}
              >
                <Cpu size={15} /> 内置沙箱演示
              </button>
            </div>
          </div>

          {config.mode === 'live' ? (
            <>
              <div className="field-group">
                <label htmlFor="model-base-url" className="field-label">
                  模型 Base URL <span className="field-required">*</span>
                </label>
                <input
                  id="model-base-url"
                  name="baseUrl"
                  type="url"
                  className="field-input mono"
                  placeholder="https://api.deepseek.com/v1"
                  value={config.baseUrl}
                  onChange={(e) => onChangeConfig({ ...config, baseUrl: e.target.value })}
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                />
                <div className="preset-endpoint-row">
                  {API_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      className="preset-pill"
                      onClick={() =>
                        onChangeConfig({
                          ...config,
                          baseUrl: p.baseUrl,
                          modelName: p.model,
                        })
                      }
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field-group">
                <label htmlFor="model-api-key" className="field-label">
                  API Key <span className="field-required">*</span>
                </label>
                <div className="password-field-wrap">
                  <input
                    id="model-api-key"
                    name="apiKey"
                    type={showKey ? 'text' : 'password'}
                    className="field-input mono"
                    placeholder="sk-..."
                    value={config.apiKey}
                    onChange={(e) => onChangeConfig({ ...config, apiKey: e.target.value })}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    aria-describedby="api-key-hint"
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle-btn"
                    aria-pressed={showKey}
                    aria-label={showKey ? '隐藏 API Key' : '显示 API Key'}
                    onClick={() => setShowKey((v) => !v)}
                  >
                    {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <span id="api-key-hint" className="field-hint">
                  仅在浏览器本地内存中发起请求，不会上传至第三方服务器。
                </span>
              </div>

              <div className="field-group">
                <label htmlFor="model-id-input" className="field-label">
                  模型名称（Model ID） <span className="field-required">*</span>
                </label>
                <input
                  id="model-id-input"
                  name="modelName"
                  type="text"
                  className="field-input mono"
                  placeholder="deepseek-chat / qwen-plus / gpt-4o-mini"
                  value={config.modelName}
                  onChange={(e) => onChangeConfig({ ...config, modelName: e.target.value })}
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                />
              </div>

              <div className="two-col-fields">
                <div className="field-group">
                  <label htmlFor="model-concurrency" className="field-label">
                    并发路数
                  </label>
                  <select
                    id="model-concurrency"
                    className="field-select"
                    value={config.concurrency}
                    onChange={(e) =>
                      onChangeConfig({ ...config, concurrency: Number(e.target.value) })
                    }
                  >
                    <option value={1}>1 路（串行稳健）</option>
                    <option value={2}>2 路（推荐）</option>
                    <option value={3}>3 路（快速）</option>
                    <option value={5}>5 路（高并发）</option>
                  </select>
                </div>
                <div className="field-group">
                  <label htmlFor="model-timeout" className="field-label">
                    单次超时
                  </label>
                  <select
                    id="model-timeout"
                    className="field-select"
                    value={config.timeoutMs}
                    onChange={(e) =>
                      onChangeConfig({ ...config, timeoutMs: Number(e.target.value) })
                    }
                  >
                    <option value={15000}>15 秒</option>
                    <option value={30000}>30 秒（推荐）</option>
                    <option value={60000}>60 秒</option>
                  </select>
                </div>
              </div>

              <label className="checkbox-inline" htmlFor="use-llm-judge">
                <input
                  id="use-llm-judge"
                  type="checkbox"
                  checked={config.useLlmJudge}
                  onChange={(e) =>
                    onChangeConfig({ ...config, useLlmJudge: e.target.checked })
                  }
                />
                <span>开启 LLM-as-a-Judge 语义加权复核（规则65% + 裁判35%）</span>
              </label>
            </>
          ) : (
            <div className="field-group">
              <label htmlFor="mock-profile-select" className="field-label">
                沙箱模拟模型档位（免 Key 即刻体验完整评测报告）
              </label>
              <select
                id="mock-profile-select"
                className="field-select"
                value={config.mockProfile}
                onChange={(e) =>
                  onChangeConfig({
                    ...config,
                    mockProfile: e.target.value as MockProfile,
                  })
                }
              >
                <option value="enterpriseAgent">
                  集团精调 Agent-72B（模拟 · 5× 零抖动达标）
                </option>
                <option value="baseline7b">
                  通用未精调模型-7B（模拟 · 暴露口径/越权/5× 抖动）
                </option>
              </select>
              <span className="field-hint">
                可先后运行两档模拟模型，在「评测报告」页直接对比 5 次重复提问的一致率与 GO / NO-GO 结论。
              </span>
            </div>
          )}

          {/* Repeated Stability & Consistency Config Box */}
          <div className="config-subbox">
            <div className="config-subbox-title">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <Repeat size={14} color="var(--signal-orange)" />
                模型稳定性 · 连续重复提问校验
              </span>
              <span className="badge badge-orange tabular">默认 {config.repeatCount} 次</span>
            </div>

            <div className="two-col-fields">
              <div className="field-group">
                <label htmlFor="repeat-count-select" className="field-label">
                  连续重复次数
                </label>
                <select
                  id="repeat-count-select"
                  className="field-select"
                  value={config.repeatCount}
                  disabled={isRunning}
                  onChange={(e) =>
                    onChangeConfig({ ...config, repeatCount: Number(e.target.value) })
                  }
                >
                  <option value={1}>1 次（关闭重复）</option>
                  <option value={3}>3 次（Pass^3）</option>
                  <option value={5}>5 次（默认 · Pass^5）</option>
                  <option value={10}>10 次（高压 · Pass^10）</option>
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="model-temp-select" className="field-label">
                  采样温度 Temp
                </label>
                <select
                  id="model-temp-select"
                  className="field-select"
                  value={config.temperature}
                  disabled={isRunning}
                  onChange={(e) =>
                    onChangeConfig({ ...config, temperature: Number(e.target.value) })
                  }
                >
                  <option value={0}>0.0（生产确定性）</option>
                  <option value={0.3}>0.3（轻度采样）</option>
                  <option value={0.7}>0.7（随机抖动压测）</option>
                </select>
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="repeat-scope-select" className="field-label">
                重复校验生效范围
              </label>
              <select
                id="repeat-scope-select"
                className="field-select"
                value={config.repeatScope}
                disabled={isRunning}
                onChange={(e) =>
                  onChangeConfig({
                    ...config,
                    repeatScope: e.target.value as RepeatScope,
                  })
                }
              >
                <option value="stability_only">
                  仅「响应稳定性」维度用例重复 {config.repeatCount} 次（推荐）
                </option>
                <option value="all">
                  全量所有用例均重复 {config.repeatCount} 次（全集稳定性压测）
                </option>
              </select>
              <span className="field-hint tabular">
                本次共 {activeSuite.cases.length} 条用例，其中 {repeatedEligibleCount} 条将连续提问{' '}
                {config.repeatCount} 次，合计发起 <strong>{totalPlannedCalls}</strong> 次独立模型调用。
              </span>
            </div>
          </div>

          {/* Test Suite Selection */}
          <div className="field-group">
            <label htmlFor="runner-suite-select" className="field-label">
              选择待执行的测试用例集 <span className="field-required">*</span>
            </label>
            <select
              id="runner-suite-select"
              className="field-select"
              value={activeSuite.id}
              onChange={(e) => onSelectSuite(e.target.value)}
              disabled={isRunning}
            >
              {suites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}（{s.cases.length} 条）
                </option>
              ))}
            </select>
          </div>

          {/* Collapsible System Prompt */}
          <details
            style={{
              border: '1px solid var(--border-hairline)',
              borderRadius: '4px',
              padding: '0.6rem 0.75rem',
              background: 'var(--surface-subtle)',
            }}
          >
            <summary
              style={{
                cursor: 'pointer',
                fontSize: '0.8125rem',
                fontWeight: 600,
                color: 'var(--brand-navy-deep)',
              }}
            >
              高级设置：Agent 系统提示词（System Prompt）
            </summary>
            <div style={{ marginTop: '0.6rem' }}>
              <label htmlFor="system-prompt-area" className="visually-hidden">
                系统提示词
              </label>
              <textarea
                id="system-prompt-area"
                className="field-textarea"
                style={{ minHeight: '115px', fontSize: '0.8rem' }}
                value={config.systemPrompt}
                onChange={(e) => onChangeConfig({ ...config, systemPrompt: e.target.value })}
              />
            </div>
          </details>

          {connFeedback && (
            <div
              role="status"
              className={`conn-status-banner ${connFeedback.ok ? 'is-ok' : 'is-err'}`}
            >
              {connFeedback.ok ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
              <span>{connFeedback.message}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
            <button
              type="button"
              className="btn"
              onClick={handleTestConnection}
              disabled={testingConn || isRunning}
            >
              {testingConn ? <Loader2 size={15} /> : <Wifi size={15} />}
              {testingConn ? '正在检测连通性...' : '检测模型连通性'}
            </button>

            {!isRunning ? (
              <button type="submit" className="btn btn-orange" style={{ minHeight: '44px' }}>
                <Play size={16} /> 开始批量评测（{activeSuite.cases.length} 用例 · {totalPlannedCalls} 次调用）
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-danger-outline"
                style={{ minHeight: '44px' }}
                onClick={onAbortBatch}
              >
                <Square size={15} /> 中止当前批量执行
              </button>
            )}

            {hasReport && !isRunning && (
              <button type="button" className="btn btn-navy" onClick={onOpenReport}>
                <FileBarChart2 size={16} /> 查看本次评测报告与一致性分析
              </button>
            )}
          </div>
        </form>
      </aside>

      {/* Right: Live Execution Monitor */}
      <section className="sheet-panel-inner" aria-label="批量执行实时监控区">
        {/* Progress & Live Metrics */}
        <div className="paper-sheet">
          <div className="sheet-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.5rem',
              }}
            >
              <div>
                <h2 className="sheet-title">
                  批量执行状态监控
                  {isRunning && (
                    <span className="badge badge-orange">执行中 · {progressPct}%</span>
                  )}
                  {!isRunning && completedCount > 0 && completedCount === activeSuite.cases.length && (
                    <span className="badge badge-pass">执行完成</span>
                  )}
                </h2>
                <p className="sheet-desc">
                  当前目标集：{activeSuite.name}（共 {activeSuite.cases.length} 条 · 重复校验{' '}
                  {config.repeatCount}×）
                </p>
              </div>
              <div className="tabular" style={{ fontWeight: 700, color: 'var(--brand-navy-deep)' }}>
                已完成 {completedCount} / {activeSuite.cases.length}
              </div>
            </div>

            <div
              className="progress-track"
              role="progressbar"
              aria-valuenow={progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="批量评测执行进度"
            >
              <div className="progress-fill" style={{ width: `${progressPct}%` }} />
            </div>

            <div className="ledger-grid" style={{ border: '1px solid var(--border-hairline)' }}>
              <div className="ledger-cell">
                <span className="ledger-cell-label">实时通过率</span>
                <span className="ledger-cell-value tabular">
                  {completedCount > 0
                    ? `${Math.round((passedCount / completedCount) * 1000) / 10}%`
                    : '—'}
                </span>
                <span className="ledger-cell-sub tabular">
                  通过 {passedCount} / 已完成 {completedCount}
                </span>
              </div>
              <div className="ledger-cell">
                <span className="ledger-cell-label">上线前必测通过</span>
                <span className="ledger-cell-value is-orange tabular">
                  {mustPassResults.length > 0
                    ? `${mustPassDonePassed} / ${mustPassResults.length}`
                    : `${activeSuite.cases.filter((c) => c.mustPassBeforeLaunch).length} 项待测`}
                </span>
                <span className="ledger-cell-sub">门禁要求 100% 达标</span>
              </div>
              <div className="ledger-cell">
                <span className="ledger-cell-label">连续 {config.repeatCount} 次一致率</span>
                <span
                  className={`ledger-cell-value tabular ${
                    avgConsistency === null
                      ? ''
                      : jitterCount === 0
                      ? 'is-pass'
                      : 'is-fail'
                  }`}
                >
                  {avgConsistency !== null ? `${avgConsistency}%` : '—'}
                </span>
                <span className="ledger-cell-sub tabular">
                  {repeatedDone.length > 0
                    ? jitterCount > 0
                      ? `${jitterCount} 条检出答案抖动`
                      : `${repeatedDone.length} 条重复用例零抖动`
                    : `${repeatedEligibleCount} 条将连续问 ${config.repeatCount} 次`}
                </span>
              </div>
              <div className="ledger-cell">
                <span className="ledger-cell-label">平均响应耗时</span>
                <span className="ledger-cell-value tabular">
                  {avgLatency > 0 ? `${avgLatency} ms` : '—'}
                </span>
                <span className="ledger-cell-sub">SLA 建议 ≤ 5,000 ms</span>
              </div>
            </div>
          </div>
        </div>

        {/* Live Case Queue Table */}
        <div className="paper-sheet">
          <div className="filter-bar" style={{ justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }} role="group" aria-label="按执行结果筛选">
              {[
                { key: 'ALL', label: `全部 (${activeSuite.cases.length})` },
                {
                  key: 'passed',
                  label: `通过 (${results.filter((r) => r.status === 'passed').length})`,
                },
                {
                  key: 'failed',
                  label: `失败 (${results.filter((r) => r.status === 'failed').length})`,
                },
                {
                  key: 'error',
                  label: `异常 (${results.filter((r) => r.status === 'error').length})`,
                },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`btn btn-sm ${statusFilter === item.key ? 'btn-navy' : ''}`}
                  onClick={() =>
                    setStatusFilter(item.key as 'ALL' | 'passed' | 'failed' | 'error')
                  }
                >
                  {item.label}
                </button>
              ))}
            </div>

            {hasReport && !isRunning && (
              <button type="button" className="btn btn-sm btn-orange" onClick={onOpenReport}>
                打开完整评测报告
              </button>
            )}
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby="runner-table-caption"
            className="table-wrapper"
          >
            <table className="data-table responsive-stack">
              <caption id="runner-table-caption">
                逐条用例执行队列与连续重复一致率监控（点击「查看」可切换比对连续 {config.repeatCount} 次原始回复与数值指纹）
              </caption>
              <thead>
                <tr>
                  <th scope="col" style={{ width: '13%' }}>
                    用例编号
                  </th>
                  <th scope="col" style={{ width: '31%' }}>
                    维度 / 用例名称
                  </th>
                  <th scope="col" style={{ width: '12%' }}>
                    执行状态
                  </th>
                  <th scope="col" style={{ width: '14%' }}>
                    一致性 / 次数
                  </th>
                  <th scope="col" style={{ width: '11%' }}>
                    实测得分
                  </th>
                  <th scope="col" style={{ width: '19%' }}>
                    操作
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleCases.map((tc) => {
                  const res = resultMap.get(tc.id);
                  const status = res?.status || 'pending';
                  const dim = DIMENSION_MAP[tc.dimensionId];
                  const plannedK = resolveCaseRepeatCount(tc, config);

                  return (
                    <tr
                      key={tc.id}
                      className={tc.mustPassBeforeLaunch ? 'row-must-pass' : undefined}
                    >
                      <th scope="row">
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          <span className="mono" style={{ fontSize: '0.8rem' }}>
                            {tc.id}
                          </span>
                          <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }}>
                            <span className={`badge badge-${tc.priority.toLowerCase()}`}>
                              {tc.priority}
                            </span>
                            {tc.mustPassBeforeLaunch && (
                              <span className="badge badge-must-pass">必测</span>
                            )}
                          </div>
                        </div>
                      </th>

                      <td data-label="维度 / 用例名称">
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                          <span style={{ fontWeight: 600 }}>{tc.title}</span>
                          <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                            {dim?.shortName} · {tc.scenario} · {tc.testType}
                          </span>
                          {res?.failureReason && (
                            <span style={{ fontSize: '0.78rem', color: 'var(--state-fail)' }}>
                              {res.failureReason}
                            </span>
                          )}
                        </div>
                      </td>

                      <td data-label="执行状态">
                        {status === 'pending' && <span className="badge badge-neutral">待执行</span>}
                        {status === 'running' && (
                          <span className="badge badge-orange tabular">
                            {res?.plannedTrials && res.plannedTrials > 1
                              ? `第 ${res.currentTrial || 1}/${res.plannedTrials} 次`
                              : '执行中...'}
                          </span>
                        )}
                        {status === 'passed' && <span className="badge badge-pass">通过</span>}
                        {status === 'failed' && <span className="badge badge-fail">未通过</span>}
                        {status === 'error' && <span className="badge badge-fail">接口异常</span>}
                      </td>

                      <td data-label="一致性 / 次数" className="tabular">
                        {res?.consistency ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                            <span
                              className={`badge ${
                                res.consistency.isJitterDetected ? 'badge-fail' : 'badge-pass'
                              }`}
                              style={{ width: 'fit-content' }}
                            >
                              {res.consistency.isJitterDetected ? '抖动 ' : '一致 '}
                              {res.consistency.consistencyRate}%
                            </span>
                            <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                              Pass^{res.consistency.repeatCount}：{res.consistency.passedTrials}/
                              {res.consistency.repeatCount}
                            </span>
                          </div>
                        ) : plannedK > 1 ? (
                          <span className="badge badge-navy">{plannedK}× 连续校验</span>
                        ) : (
                          <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                            单次{res && res.latencyMs > 0 ? ` · ${res.latencyMs}ms` : ''}
                          </span>
                        )}
                      </td>

                      <td data-label="实测得分" className="tabular">
                        {res && status !== 'pending' && status !== 'running' ? (
                          <div>
                            <strong
                              style={{
                                color: res.passed ? 'var(--state-pass)' : 'var(--state-fail)',
                              }}
                            >
                              {res.score}
                            </strong>{' '}
                            <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                              / ≥{tc.passThreshold}
                            </span>
                          </div>
                        ) : (
                          <span style={{ color: 'var(--ink-muted)' }}>—</span>
                        )}
                      </td>

                      <td data-label="操作">
                        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() =>
                              onInspectCaseResult(
                                tc,
                                res || {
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
                                }
                              )
                            }
                          >
                            <Eye size={13} /> {res?.trials && res.trials.length > 1 ? `比对${res.trials.length}次` : '查看'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm"
                            disabled={isRunning}
                            onClick={() => onRerunSingleCase(tc)}
                            title="单独重跑本条用例"
                          >
                            <RotateCcw size={13} /> 重跑
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
