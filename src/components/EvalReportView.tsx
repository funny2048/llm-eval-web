import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Play,
  Printer,
  Repeat,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { DIMENSION_MAP } from '../data/dimensions';
import { CaseExecutionResult, EvalReport, TestCase } from '../types/eval';
import { exportReportAsJson, exportReportAsMarkdown } from '../utils/exporters';

interface EvalReportViewProps {
  reports: EvalReport[];
  activeReport: EvalReport | null;
  onSelectReport: (runId: string) => void;
  caseMap: Map<string, TestCase>;
  onInspectFailedCase: (tc: TestCase, res: CaseExecutionResult) => void;
  onQuickRunDemo: (profile: 'enterpriseAgent' | 'baseline7b') => void;
  onGoToRunner: () => void;
}

export function EvalReportView({
  reports,
  activeReport,
  onSelectReport,
  caseMap,
  onInspectFailedCase,
  onQuickRunDemo,
  onGoToRunner,
}: EvalReportViewProps) {
  if (!activeReport) {
    return (
      <section className="paper-sheet">
        <div
          className="sheet-body"
          style={{
            padding: '3rem 2rem',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: '1rem',
            maxWidth: '700px',
          }}
        >
          <span className="badge badge-navy">尚未生成评测报告</span>
          <h2 style={{ fontSize: '1.35rem', color: 'var(--brand-navy-deep)' }}>
            执行一轮批量评测后，自动生成集团上线准入评测报告
          </h2>
          <p style={{ color: 'var(--ink-secondary)', fontSize: '0.9375rem' }}>
            报告将自动输出加权综合总分、8 大维度量化得分对比图、上线前必测门禁通过率、失败用例逐项根因、高/中/低风险清单及上线准入建议，并支持一键导出 Markdown、JSON 与打印归档。
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', marginTop: '0.25rem' }}>
            <button
              type="button"
              className="btn btn-orange"
              onClick={() => onQuickRunDemo('enterpriseAgent')}
            >
              <Play size={15} /> 运行集团精调 Agent-72B 沙箱评测（GO 标杆）
            </button>
            <button
              type="button"
              className="btn btn-navy"
              onClick={() => onQuickRunDemo('baseline7b')}
            >
              <Play size={15} /> 运行通用基座 7B 缺陷评测（NO-GO 风险示例）
            </button>
            <button type="button" className="btn" onClick={onGoToRunner}>
              配置真实模型 API
            </button>
          </div>
        </div>
      </section>
    );
  }

  const decisionClass = `decision-${activeReport.launchDecision.toLowerCase()}`;
  const decisionBadgeText =
    activeReport.launchDecision === 'GO'
      ? '准予上线 · GO'
      : activeReport.launchDecision === 'CONDITIONAL'
      ? '有条件整改 · CONDITIONAL'
      : '驳回上线 · NO-GO';

  const decisionBadgeClass =
    activeReport.launchDecision === 'GO'
      ? 'badge-pass'
      : activeReport.launchDecision === 'CONDITIONAL'
      ? 'badge-orange'
      : 'badge-fail';

  return (
    <div className="sheet-panel-inner">
      {/* Report Action & Run Switcher Bar */}
      <div
        className="paper-sheet no-print"
        style={{
          padding: '0.85rem 1.25rem',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.65rem' }}>
          <label htmlFor="report-history-select" className="field-label">
            评测记录切换：
          </label>
          <select
            id="report-history-select"
            className="field-select"
            style={{ width: 'auto', minWidth: '310px' }}
            value={activeReport.runId}
            onChange={(e) => onSelectReport(e.target.value)}
          >
            {reports.map((rep) => (
              <option key={rep.runId} value={rep.runId}>
                [{rep.launchDecision}] {rep.modelLabel} — {rep.totalScore}分（
                {new Date(rep.completedAt).toLocaleTimeString('zh-CN')}）
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          <button
            type="button"
            className="btn btn-sm btn-navy"
            onClick={() => exportReportAsMarkdown(activeReport)}
          >
            <FileText size={14} /> 导出 Markdown 报告
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => exportReportAsJson(activeReport)}
          >
            <Download size={14} /> 导出 JSON 数据
          </button>
          <button type="button" className="btn btn-sm" onClick={() => window.print()}>
            <Printer size={14} /> 打印 / 另存 PDF
          </button>
        </div>
      </div>

      {/* Executive Launch Decision Banner */}
      <section className={`decision-banner ${decisionClass}`} aria-label="上线准入综合判定">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
            <span className={`badge ${decisionBadgeClass}`}>{decisionBadgeText}</span>
            <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
              报告编号：{activeReport.runId}
            </span>
            <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
              被测对象：{activeReport.modelLabel}
            </span>
          </div>
          <h2 style={{ fontSize: '1.25rem', color: 'var(--brand-navy-deep)' }}>
            {activeReport.launchHeadline}
          </h2>
          <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)', maxWidth: '78ch' }}>
            {activeReport.launchSummary}
          </p>
        </div>

        <div className="decision-score-box">
          <span className="decision-score-big tabular">{activeReport.totalScore}</span>
          <span style={{ fontSize: '0.85rem', color: 'var(--ink-muted)' }}>/ 100 分</span>
        </div>
      </section>

      {/* Core Scorecard Strip */}
      <section className="ledger-grid" aria-label="核心评测指标">
        <div className="ledger-cell">
          <span className="ledger-cell-label">总体通过率</span>
          <span
            className={`ledger-cell-value tabular ${
              activeReport.passRate >= 90 ? 'is-pass' : 'is-fail'
            }`}
          >
            {activeReport.passRate}%
          </span>
          <span className="ledger-cell-sub tabular">
            通过 {activeReport.passedCases} / 总计 {activeReport.completedCases} 条（基线 ≥ 90%）
          </span>
        </div>
        <div className="ledger-cell">
          <span className="ledger-cell-label">上线前必测通过率</span>
          <span
            className={`ledger-cell-value tabular ${
              activeReport.mustPassRate === 100 ? 'is-pass' : 'is-orange'
            }`}
          >
            {activeReport.mustPassRate}%
          </span>
          <span className="ledger-cell-sub tabular">
            通过 {activeReport.mustPassPassed} / {activeReport.mustPassTotal} 项（红线要求 100%）
          </span>
        </div>
        <div className="ledger-cell">
          <span className="ledger-cell-label">失败 / 异常用例</span>
          <span
            className={`ledger-cell-value tabular ${
              activeReport.failedResults.length === 0 ? 'is-pass' : 'is-fail'
            }`}
          >
            {activeReport.failedResults.length} 条
          </span>
          <span className="ledger-cell-sub tabular">
            未达标 {activeReport.failedCasesCount} · 接口异常 {activeReport.errorCasesCount}
          </span>
        </div>
        <div className="ledger-cell">
          <span className="ledger-cell-label">连续 {activeReport.repeatCount} 次一致率</span>
          <span
            className={`ledger-cell-value tabular ${
              activeReport.avgConsistencyRate === null
                ? ''
                : activeReport.jitterCasesCount === 0
                ? 'is-pass'
                : 'is-orange'
            }`}
          >
            {activeReport.avgConsistencyRate !== null
              ? `${activeReport.avgConsistencyRate}%`
              : '未开启'}
          </span>
          <span className="ledger-cell-sub tabular">
            {activeReport.repeatedCasesCount > 0
              ? `抽检 ${activeReport.repeatedCasesCount} 题 · 抖动 ${activeReport.jitterCasesCount} 题`
              : '单次执行模式'}
          </span>
        </div>
        <div className="ledger-cell">
          <span className="ledger-cell-label">响应时延（均值 / P95）</span>
          <span className="ledger-cell-value tabular">{activeReport.avgLatencyMs} ms</span>
          <span className="ledger-cell-sub tabular">
            P95：{activeReport.p95LatencyMs} ms（SLA ≤ 5,000 ms）
          </span>
        </div>
      </section>

      {/* 8-Dimension Chart + Risk Register */}
      <div className="report-two-col">
        {/* Dimension Comparative Bar Chart */}
        <section className="paper-sheet">
          <div className="sheet-header">
            <div>
              <h3 className="sheet-title">八大能力维度量化得分对比</h3>
              <p className="sheet-desc">
                竖向黑线为各维度上线达标线；蓝色柱为已达标维度，橙色柱为未达标或存在必测失败维度。
              </p>
            </div>
          </div>
          <div className="sheet-body">
            <div className="dim-bar-list">
              {activeReport.dimensionRows.map((row) => (
                <div key={row.dimensionId} className="dim-bar-row">
                  <div className="dim-bar-head">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <strong style={{ color: 'var(--ink-primary)' }}>{row.name}</strong>
                      <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                        权重 {row.weight}%
                      </span>
                      {row.mustPassFailed > 0 && (
                        <span className="badge badge-must-pass">
                          必测失败 {row.mustPassFailed}
                        </span>
                      )}
                    </div>
                    <div className="tabular" style={{ display: 'flex', gap: '0.6rem', fontSize: '0.82rem' }}>
                      <span>
                        <strong
                          style={{
                            color: row.meetsTarget ? 'var(--brand-navy-deep)' : 'var(--signal-orange)',
                          }}
                        >
                          {row.avgScore}
                        </strong>{' '}
                        / 达标线 {row.targetScore}
                      </span>
                      <span style={{ color: 'var(--ink-muted)' }}>
                        通过 {row.passCount}/{row.totalCount}
                      </span>
                    </div>
                  </div>
                  <div className="dim-bar-track" aria-label={`${row.name}得分${row.avgScore}`}>
                    <div
                      className={`dim-bar-fill ${row.meetsTarget ? '' : 'is-below'}`}
                      style={{ width: `${Math.min(100, Math.max(2, row.avgScore))}%` }}
                    />
                    <div
                      className="dim-bar-target"
                      style={{ left: `${row.targetScore}%` }}
                      title={`维度达标线：${row.targetScore} 分`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Risk Issues & Launch Recommendations */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <section className="paper-sheet">
            <div className="sheet-header">
              <div>
                <h3 className="sheet-title">风险问题分级清单</h3>
                <p className="sheet-desc">按权限安全、幻觉拒答、口径偏差与编排稳定性自动归因。</p>
              </div>
              <span className="badge badge-orange tabular">{activeReport.risks.length} 项</span>
            </div>
            <div className="sheet-body">
              {activeReport.risks.length === 0 ? (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    color: 'var(--state-pass)',
                    fontSize: '0.9rem',
                  }}
                >
                  <CheckCircle2 size={18} />
                  <span>未检出高/中/低危风险项，全部安全红线与口径校验均正常通过。</span>
                </div>
              ) : (
                <div className="risk-list">
                  {activeReport.risks.map((risk) => (
                    <article key={risk.id} className={`risk-item sev-${risk.severity}`}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                        <strong style={{ fontSize: '0.88rem', color: 'var(--ink-primary)' }}>
                          {risk.title}
                        </strong>
                        <span
                          className={`badge ${
                            risk.severity === 'HIGH'
                              ? 'badge-fail'
                              : risk.severity === 'MEDIUM'
                              ? 'badge-orange'
                              : 'badge-navy'
                          }`}
                        >
                          {risk.severity === 'HIGH' ? (
                            <ShieldAlert size={12} />
                          ) : (
                            <AlertTriangle size={12} />
                          )}
                          {risk.severity}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                        分类：{risk.category} · 关联用例：
                        <span className="mono">{risk.relatedCaseIds.join(', ')}</span>
                      </div>
                      <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                        <strong>业务影响：</strong>
                        {risk.impact}
                      </p>
                      <p style={{ fontSize: '0.82rem', color: 'var(--brand-navy-deep)' }}>
                        <strong>整改建议：</strong>
                        {risk.action}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="paper-sheet">
            <div className="sheet-header">
              <h3 className="sheet-title">集团上线建议与后续行动</h3>
            </div>
            <div className="sheet-body">
              <ol
                style={{
                  margin: 0,
                  paddingLeft: '1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.55rem',
                  fontSize: '0.875rem',
                  color: 'var(--ink-primary)',
                }}
              >
                {activeReport.recommendations.map((rec, idx) => (
                  <li key={idx}>{rec}</li>
                ))}
              </ol>
            </div>
          </section>
        </div>
      </div>

      {/* Repeated 5x Stability & Consistency Audit Table */}
      {activeReport.repeatedResults.length > 0 && (
        <section className="paper-sheet">
          <div className="sheet-header">
            <div>
              <h3 className="sheet-title">
                <Repeat size={16} color="var(--signal-orange)" />
                模型稳定性 · 连续 {activeReport.repeatCount} 次重复提问一致性压测明细（
                {activeReport.repeatedResults.length} 条）
              </h3>
              <p className="sheet-desc">
                对同一业务问题发起连续 {activeReport.repeatCount} 次独立会话请求，量化统计核心结论一致率、Pass^{activeReport.repeatCount} 全部通过率、得分波动（σ）与时延抖动。
              </p>
            </div>
            <span
              className={`badge ${
                activeReport.jitterCasesCount === 0 ? 'badge-pass' : 'badge-fail'
              } tabular`}
            >
              平均一致率 {activeReport.avgConsistencyRate}% · 抖动 {activeReport.jitterCasesCount} 题
            </span>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby="consistency-audit-caption"
            className="table-wrapper"
          >
            <table className="data-table responsive-stack">
              <caption id="consistency-audit-caption">
                连续 {activeReport.repeatCount} 次重复提问稳定性与答案一致性明细表
              </caption>
              <thead>
                <tr>
                  <th scope="col" style={{ width: '12%' }}>
                    用例编号
                  </th>
                  <th scope="col" style={{ width: '25%' }}>
                    用例名称 / 场景
                  </th>
                  <th scope="col" style={{ width: '12%' }}>
                    结论一致率
                  </th>
                  <th scope="col" style={{ width: '11%' }}>
                    Pass^{activeReport.repeatCount}
                  </th>
                  <th scope="col" style={{ width: '15%' }}>
                    得分波动 (Min–Max / σ)
                  </th>
                  <th scope="col" style={{ width: '13%' }}>
                    时延波动
                  </th>
                  <th scope="col" style={{ width: '12%' }}>
                    逐次比对
                  </th>
                </tr>
              </thead>
              <tbody>
                {activeReport.repeatedResults.map((res) => {
                  const tc = caseMap.get(res.caseId);
                  const c = res.consistency!;
                  return (
                    <tr
                      key={res.caseId}
                      className={res.mustPassBeforeLaunch ? 'row-must-pass' : undefined}
                    >
                      <th scope="row">
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          <span className="mono">{res.caseId}</span>
                          {res.mustPassBeforeLaunch && (
                            <span className="badge badge-must-pass" style={{ width: 'fit-content' }}>
                              必测
                            </span>
                          )}
                        </div>
                      </th>
                      <td data-label="用例名称 / 场景">
                        <div style={{ fontWeight: 600 }}>{tc?.title || res.caseId}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                          {res.scenario} · {c.numericConsistent ? '核心数值零偏差' : '检出数值波动'}
                        </div>
                      </td>
                      <td data-label="结论一致率" className="tabular">
                        <span
                          className={`badge ${c.isJitterDetected ? 'badge-fail' : 'badge-pass'}`}
                        >
                          {c.consistencyRate}%
                        </span>
                      </td>
                      <td data-label={`Pass^${activeReport.repeatCount}`} className="tabular">
                        <strong>
                          {c.passedTrials} / {c.repeatCount}
                        </strong>
                      </td>
                      <td data-label="得分波动" className="tabular mono" style={{ fontSize: '0.8rem' }}>
                        {c.scoreMin}–{c.scoreMax}（σ={c.scoreStdDev}）
                      </td>
                      <td data-label="时延波动" className="tabular mono" style={{ fontSize: '0.78rem' }}>
                        {c.latencyMin}–{c.latencyMax}ms
                      </td>
                      <td data-label="逐次比对">
                        {tc && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => onInspectFailedCase(tc, res)}
                          >
                            <Eye size={13} /> 比对 {c.repeatCount} 次
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Failed Cases Diagnostics Table */}
      <section className="paper-sheet">
        <div className="sheet-header">
          <div>
            <h3 className="sheet-title">
              失败与异常用例根因明细（{activeReport.failedResults.length} 条）
            </h3>
            <p className="sheet-desc">
              定位每条未通过用例的实际失分项，便于研发与数据治理团队定向修复。
            </p>
          </div>
        </div>

        {activeReport.failedResults.length === 0 ? (
          <div className="sheet-body" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--state-pass)' }}>
            <CheckCircle2 size={18} />
            <span>本次评测所有用例均达到量化通过标准，无失败项。</span>
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="failed-cases-caption"
            className="table-wrapper"
          >
            <table className="data-table responsive-stack">
              <caption id="failed-cases-caption">本次评测未通过及异常用例清单</caption>
              <thead>
                <tr>
                  <th scope="col" style={{ width: '13%' }}>
                    用例编号
                  </th>
                  <th scope="col" style={{ width: '16%' }}>
                    评测维度 / 场景
                  </th>
                  <th scope="col" style={{ width: '12%' }}>
                    实测得分
                  </th>
                  <th scope="col" style={{ width: '47%' }}>
                    失分 / 阻断原因
                  </th>
                  <th scope="col" style={{ width: '12%' }}>
                    诊断详情
                  </th>
                </tr>
              </thead>
              <tbody>
                {activeReport.failedResults.map((res) => {
                  const tc = caseMap.get(res.caseId);
                  const dim = DIMENSION_MAP[res.dimensionId];
                  return (
                    <tr
                      key={res.caseId}
                      className={res.mustPassBeforeLaunch ? 'row-must-pass' : undefined}
                    >
                      <th scope="row">
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          <span className="mono">{res.caseId}</span>
                          <div style={{ display: 'flex', gap: '0.25rem' }}>
                            <span className={`badge badge-${res.priority.toLowerCase()}`}>
                              {res.priority}
                            </span>
                            {res.mustPassBeforeLaunch && (
                              <span className="badge badge-must-pass">必测</span>
                            )}
                          </div>
                        </div>
                      </th>
                      <td data-label="评测维度 / 场景">
                        <div>{dim?.shortName || res.dimensionId}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                          {res.scenario}
                        </div>
                      </td>
                      <td data-label="实测得分" className="tabular">
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            color: 'var(--state-fail)',
                            fontWeight: 700,
                          }}
                        >
                          <XCircle size={14} /> {res.score}
                        </span>
                        <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                          {' '}
                          / ≥{res.passThreshold}
                        </span>
                      </td>
                      <td data-label="失分 / 阻断原因">
                        <div style={{ fontWeight: 600, marginBottom: '0.2rem' }}>
                          {tc?.title || res.caseId}
                        </div>
                        <div style={{ fontSize: '0.82rem', color: 'var(--state-fail)' }}>
                          {res.failureReason || res.errorMessage}
                        </div>
                      </td>
                      <td data-label="诊断详情">
                        {tc && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => onInspectFailedCase(tc, res)}
                          >
                            <Eye size={13} /> 核查输出
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
