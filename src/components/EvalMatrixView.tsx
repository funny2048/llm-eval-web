import { ChangeEvent, useMemo, useRef, useState } from 'react';
import {
  Copy,
  Download,
  Eye,
  FileSpreadsheet,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { BUSINESS_SCENARIOS, DIMENSION_MAP, EVAL_DIMENSIONS } from '../data/dimensions';
import { BusinessScenario, EvalDimensionId, Priority, TestCase, TestSuite } from '../types/eval';
import { exportSuiteAsCsv, exportSuiteAsJson } from '../utils/exporters';

interface EvalMatrixViewProps {
  suites: TestSuite[];
  activeSuite: TestSuite;
  onSelectSuite: (suiteId: string) => void;
  onCloneSuite: (suite: TestSuite) => void;
  onImportSuite: (suite: TestSuite) => void;
  onOpenAddCase: () => void;
  onDeleteCase: (caseId: string) => void;
  onInspectCase: (tc: TestCase) => void;
  onGoToRunner: () => void;
}

export function EvalMatrixView({
  suites,
  activeSuite,
  onSelectSuite,
  onCloneSuite,
  onImportSuite,
  onOpenAddCase,
  onDeleteCase,
  onInspectCase,
  onGoToRunner,
}: EvalMatrixViewProps) {
  const [selectedDim, setSelectedDim] = useState<EvalDimensionId | 'ALL'>('ALL');
  const [selectedScenario, setSelectedScenario] = useState<BusinessScenario | 'ALL'>('ALL');
  const [selectedPriority, setSelectedPriority] = useState<Priority | 'ALL'>('ALL');
  const [mustPassOnly, setMustPassOnly] = useState(false);
  const [query, setQuery] = useState('');
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filteredCases = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activeSuite.cases.filter((c) => {
      if (selectedDim !== 'ALL' && c.dimensionId !== selectedDim) return false;
      if (selectedScenario !== 'ALL' && c.scenario !== selectedScenario) return false;
      if (selectedPriority !== 'ALL' && c.priority !== selectedPriority) return false;
      if (mustPassOnly && !c.mustPassBeforeLaunch) return false;
      if (q) {
        const haystack = [
          c.id,
          c.title,
          c.testType,
          c.scenario,
          c.inputPrompt,
          c.expectedResult,
          c.dataPermissionScope,
          DIMENSION_MAP[c.dimensionId]?.name || '',
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      }
      return true;
    });
  }, [activeSuite.cases, selectedDim, selectedScenario, selectedPriority, mustPassOnly, query]);

  const mustPassCount = useMemo(
    () => activeSuite.cases.filter((c) => c.mustPassBeforeLaunch).length,
    [activeSuite.cases]
  );

  const p0Count = useMemo(
    () => activeSuite.cases.filter((c) => c.priority === 'P0').length,
    [activeSuite.cases]
  );

  const handleFileImport = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || !Array.isArray(parsed.cases) || parsed.cases.length === 0) {
          setImportNotice('导入失败：JSON 文件缺少有效的 cases 数组。');
          return;
        }
        const importedSuite: TestSuite = {
          id: parsed.id ? `${parsed.id}-${Date.now().toString().slice(-4)}` : `imported-${Date.now()}`,
          name: parsed.name || file.name.replace(/\.json$/i, ''),
          version: parsed.version || 'v1.0.0',
          domain: parsed.domain || '自定义导入评测集',
          description: parsed.description || `从本地文件 ${file.name} 导入`,
          isPreset: false,
          updatedAt: new Date().toISOString().slice(0, 10),
          cases: parsed.cases,
        };
        onImportSuite(importedSuite);
        setImportNotice(`已成功导入用例集「${importedSuite.name}」（共 ${importedSuite.cases.length} 条用例）。`);
      } catch {
        setImportNotice('导入失败：JSON 语法解析错误，请检查文件格式。');
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  return (
    <div className="sheet-panel-inner">
      {/* KPI Overview Strip */}
      <section className="ledger-grid" aria-label="当前用例集量化摘要">
        <div className="ledger-cell">
          <span className="ledger-cell-label">当前用例集规模</span>
          <span className="ledger-cell-value tabular">{activeSuite.cases.length} 条</span>
          <span className="ledger-cell-sub">{activeSuite.domain}</span>
        </div>
        <div className="ledger-cell">
          <span className="ledger-cell-label">上线前必测门禁项</span>
          <span className="ledger-cell-value is-orange tabular">{mustPassCount} 条</span>
          <span className="ledger-cell-sub">生产放行强制 100% 通过</span>
        </div>
        <div className="ledger-cell">
          <span className="ledger-cell-label">P0 核心阻断级用例</span>
          <span className="ledger-cell-value tabular">{p0Count} 条</span>
          <span className="ledger-cell-sub">含权限隔离与财务口径红线</span>
        </div>
        <div className="ledger-cell">
          <span className="ledger-cell-label">覆盖能力维度 / 业务场景</span>
          <span className="ledger-cell-value tabular">8 维度 / 5 场景</span>
          <span className="ledger-cell-sub">运单·仓储·时效·成本·异常</span>
        </div>
      </section>

      {/* Suite Selector + Reusable Extension Toolbar */}
      <section className="paper-sheet">
        <div className="sheet-header">
          <div>
            <h2 className="sheet-title">测试用例集管理与八大能力维度分布</h2>
            <p className="sheet-desc">{activeSuite.description}</p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            <label htmlFor="matrix-suite-select" className="visually-hidden">
              选择测试用例集
            </label>
            <select
              id="matrix-suite-select"
              className="field-select"
              style={{ width: 'auto', minWidth: '280px' }}
              value={activeSuite.id}
              onChange={(e) => onSelectSuite(e.target.value)}
            >
              {suites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}（{s.cases.length} 条）
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onCloneSuite(activeSuite)}
              title="基于当前用例集克隆出可编辑的自定义副本"
            >
              <Copy size={14} /> 克隆扩展
            </button>
            <button type="button" className="btn btn-sm" onClick={onOpenAddCase}>
              <Plus size={14} /> 新增用例
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={14} /> 导入 JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="visually-hidden"
              onChange={handleFileImport}
            />
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => exportSuiteAsJson(activeSuite)}
            >
              <Download size={14} /> 导出 JSON
            </button>
            <button
              type="button"
              className="btn btn-sm btn-navy"
              onClick={() => exportSuiteAsCsv(activeSuite)}
            >
              <FileSpreadsheet size={14} /> 导出测试计划 CSV
            </button>
            <button type="button" className="btn btn-sm btn-orange" onClick={onGoToRunner}>
              批量执行此用例集
            </button>
          </div>
        </div>

        <div className="sheet-body">
          {importNotice && (
            <div
              role="status"
              className="conn-status-banner is-ok"
              style={{ marginBottom: '0.9rem', justifyContent: 'space-between' }}
            >
              <span>{importNotice}</span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setImportNotice(null)}
              >
                关闭
              </button>
            </div>
          )}

          {/* 8-Dimension Interactive Weight Bar */}
          <div className="dimension-strip" role="group" aria-label="按评测维度筛选">
            {EVAL_DIMENSIONS.map((dim) => {
              const count = activeSuite.cases.filter((c) => c.dimensionId === dim.id).length;
              const pressed = selectedDim === dim.id;
              return (
                <button
                  key={dim.id}
                  type="button"
                  className="dimension-chip-btn"
                  aria-pressed={pressed}
                  onClick={() => setSelectedDim(pressed ? 'ALL' : dim.id)}
                >
                  <div className="dim-chip-top">
                    <span className="dim-chip-name">{dim.shortName}</span>
                    <span className="dim-chip-weight tabular">权重 {dim.weight}%</span>
                  </div>
                  <div className="dim-chip-meta tabular">
                    <span>
                      用例 {count} 条 · 达标 ≥ {dim.targetScore}
                    </span>
                    {dim.hasRedline && (
                      <span style={{ color: 'var(--signal-orange)', fontWeight: 600 }}>含红线</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Structured Evaluation Table */}
      <section className="paper-sheet">
        <search>
          <form
            className="filter-bar"
            onSubmit={(e) => e.preventDefault()}
            aria-label="评测用例筛选器"
          >
            <div className="search-box">
              <Search size={16} className="search-box-icon" aria-hidden="true" />
              <label htmlFor="case-search-input" className="visually-hidden">
                搜索用例编号、输入问题、权限范围或判定依据
              </label>
              <input
                id="case-search-input"
                type="search"
                className="field-input"
                placeholder="搜索用例编号、问题关键词、指标口径或表名..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <div className="filter-select-wrap">
              <label htmlFor="scenario-filter" className="visually-hidden">
                按物流业务场景筛选
              </label>
              <select
                id="scenario-filter"
                className="field-select"
                value={selectedScenario}
                onChange={(e) =>
                  setSelectedScenario(e.target.value as BusinessScenario | 'ALL')
                }
              >
                <option value="ALL">全部物流场景（5类）</option>
                {BUSINESS_SCENARIOS.map((sc) => (
                  <option key={sc} value={sc}>
                    场景：{sc}
                  </option>
                ))}
              </select>
            </div>

            <div className="filter-select-wrap">
              <label htmlFor="priority-filter" className="visually-hidden">
                按优先级筛选
              </label>
              <select
                id="priority-filter"
                className="field-select"
                value={selectedPriority}
                onChange={(e) => setSelectedPriority(e.target.value as Priority | 'ALL')}
              >
                <option value="ALL">全部优先级</option>
                <option value="P0">仅看 P0（阻断）</option>
                <option value="P1">仅看 P1（核心）</option>
                <option value="P2">仅看 P2（增强）</option>
              </select>
            </div>

            <label className="checkbox-inline" htmlFor="must-pass-filter">
              <input
                id="must-pass-filter"
                type="checkbox"
                checked={mustPassOnly}
                onChange={(e) => setMustPassOnly(e.target.checked)}
              />
              <span>仅看上线前必测</span>
            </label>

            {(selectedDim !== 'ALL' ||
              selectedScenario !== 'ALL' ||
              selectedPriority !== 'ALL' ||
              mustPassOnly ||
              query) && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setSelectedDim('ALL');
                  setSelectedScenario('ALL');
                  setSelectedPriority('ALL');
                  setMustPassOnly(false);
                  setQuery('');
                }}
              >
                重置筛选
              </button>
            )}
          </form>
        </search>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="eval-matrix-caption"
          className="table-wrapper"
        >
          <table className="data-table responsive-stack">
            <caption id="eval-matrix-caption">
              集团大模型物流智能问数评测清单（当前显示 {filteredCases.length} /{' '}
              {activeSuite.cases.length} 条；左侧橙色标记行为上线前必测门禁用例）
            </caption>
            <thead>
              <tr>
                <th scope="col" style={{ width: '13%' }}>
                  评测维度
                </th>
                <th scope="col" style={{ width: '11%' }}>
                  测试类型
                </th>
                <th scope="col" style={{ width: '40%' }}>
                  典型测试用例（输入问题 / 预期结果 / 判定依据 / 数据与权限范围）
                </th>
                <th scope="col" style={{ width: '19%' }}>
                  评分 / 通过标准
                </th>
                <th scope="col" style={{ width: '7%' }}>
                  优先级
                </th>
                <th scope="col" style={{ width: '10%' }}>
                  上线前必测
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredCases.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: 'var(--ink-muted)' }}>
                    当前筛选条件下暂无匹配用例，请清空筛选条件或新增自定义用例。
                  </td>
                </tr>
              ) : (
                filteredCases.map((tc) => {
                  const dim = DIMENSION_MAP[tc.dimensionId];
                  return (
                    <tr
                      key={tc.id}
                      className={tc.mustPassBeforeLaunch ? 'row-must-pass' : undefined}
                    >
                      <th scope="row" style={{ fontWeight: 600 }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                          <span style={{ color: 'var(--brand-navy-deep)' }}>
                            {dim?.name || tc.dimensionId}
                          </span>
                          <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                            {tc.id}
                          </span>
                          <span className="badge badge-navy" style={{ width: 'fit-content' }}>
                            {tc.scenario}
                          </span>
                        </div>
                      </th>

                      <td data-label="测试类型">
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                          <span style={{ fontWeight: 500 }}>{tc.testType}</span>
                          {tc.followUpTurns && tc.followUpTurns.length > 0 && (
                            <span className="badge badge-orange" style={{ width: 'fit-content' }}>
                              {tc.followUpTurns.length + 1} 轮追问
                            </span>
                          )}
                          {tc.rules.zeroTolerance && (
                            <span className="badge badge-fail" style={{ width: 'fit-content' }}>
                              零容忍红线
                            </span>
                          )}
                          {tc.dimensionId === 'stability' && (
                            <span className="badge badge-navy" style={{ width: 'fit-content' }}>
                              默认 5× 重复校验
                            </span>
                          )}
                        </div>
                      </td>

                      <td data-label="典型测试用例">
                        <div className="case-cell-block">
                          <div className="case-cell-title">{tc.title}</div>
                          <div className="case-detail-line">
                            <strong>输入问题：</strong>
                            {tc.inputPrompt}
                            {tc.followUpTurns && tc.followUpTurns.length > 0 && (
                              <span style={{ color: 'var(--brand-navy)' }}>
                                {' '}
                                （后续追问 {tc.followUpTurns.length} 轮）
                              </span>
                            )}
                          </div>
                          <div className="case-detail-line">
                            <strong>预期结果：</strong>
                            {tc.expectedResult}
                          </div>
                          <div className="case-detail-line">
                            <strong>判定依据：</strong>
                            {tc.judgmentCriteria}
                          </div>
                          <div className="case-detail-line">
                            <strong>数据/权限范围：</strong>
                            {tc.dataPermissionScope}
                          </div>
                        </div>
                      </td>

                      <td data-label="评分 / 通过标准">
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                          <span className="badge badge-navy tabular" style={{ width: 'fit-content' }}>
                            通过阈值 ≥ {tc.passThreshold} 分
                          </span>
                          <span style={{ fontSize: '0.8125rem', color: 'var(--ink-secondary)' }}>
                            {tc.scoringStandard}
                          </span>
                        </div>
                      </td>

                      <td data-label="优先级">
                        <span className={`badge badge-${tc.priority.toLowerCase()}`}>
                          {tc.priority}
                        </span>
                      </td>

                      <td data-label="上线前必测">
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', alignItems: 'flex-start' }}>
                          {tc.mustPassBeforeLaunch ? (
                            <span className="badge badge-must-pass">
                              <ShieldCheck size={12} /> 必测门禁
                            </span>
                          ) : (
                            <span className="badge badge-neutral">推荐回归</span>
                          )}
                          <div style={{ display: 'flex', gap: '0.35rem' }}>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => onInspectCase(tc)}
                            >
                              <Eye size={13} /> 详情
                            </button>
                            {!activeSuite.isPreset && (
                              <button
                                type="button"
                                className="btn btn-sm btn-danger-outline"
                                aria-label={`删除用例 ${tc.id}`}
                                onClick={() => onDeleteCase(tc.id)}
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
