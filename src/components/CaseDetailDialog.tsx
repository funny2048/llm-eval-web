import { useEffect, useRef, useState } from 'react';
import { X, ShieldAlert, CheckCircle2, XCircle, Clock, Repeat } from 'lucide-react';
import { DIMENSION_MAP } from '../data/dimensions';
import { CaseExecutionResult, TestCase } from '../types/eval';

interface CaseDetailDialogProps {
  testCase: TestCase | null;
  executionResult?: CaseExecutionResult | null;
  onClose: () => void;
}

export function CaseDetailDialog({
  testCase,
  executionResult,
  onClose,
}: CaseDetailDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [selectedTrialIdx, setSelectedTrialIdx] = useState(0);

  useEffect(() => {
    setSelectedTrialIdx(0);
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (testCase && !dialog.open) {
      dialog.showModal();
    } else if (!testCase && dialog.open) {
      dialog.close();
    }
  }, [testCase, executionResult?.caseId]);

  // Fallback light dismiss when browser lacks closedby="any"
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    };

    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  if (!testCase) {
    return <dialog ref={dialogRef} className="native-modal" />;
  }

  const dim = DIMENSION_MAP[testCase.dimensionId];
  const hasTrials = Boolean(executionResult?.trials && executionResult.trials.length > 1);
  const activeTrial = hasTrials
    ? executionResult?.trials?.[selectedTrialIdx] || executionResult?.trials?.[0]
    : null;
  const consistency = executionResult?.consistency;

  const displayedOutput = activeTrial ? activeTrial.actualOutput : executionResult?.actualOutput;
  const displayedBreakdown = activeTrial
    ? activeTrial.ruleBreakdown
    : executionResult?.ruleBreakdown || [];
  const displayedFailureReason = activeTrial
    ? activeTrial.failureReason
    : executionResult?.failureReason;

  return (
    <dialog
      ref={dialogRef}
      className="native-modal"
      aria-labelledby="case-detail-title"
      {...({ closedby: 'any' } as Record<string, string>)}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
    >
      <div className="modal-header">
        <div>
          <h1 id="case-detail-title" className="modal-title">
            <span className="mono">{testCase.id}</span> · {testCase.title}
          </h1>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: '0.35rem' }}>
            <span className="badge badge-navy">{dim?.name || testCase.dimensionId}</span>
            <span className="badge badge-neutral">{testCase.scenario}</span>
            <span className="badge badge-neutral">{testCase.testType}</span>
            <span className={`badge badge-${testCase.priority.toLowerCase()}`}>
              {testCase.priority}
            </span>
            {testCase.mustPassBeforeLaunch && (
              <span className="badge badge-must-pass">上线前必测</span>
            )}
          </div>
        </div>
        <button
          type="button"
          className="modal-close-btn"
          aria-label="关闭用例详情弹窗"
          onClick={() => dialogRef.current?.close()}
        >
          <X size={18} />
        </button>
      </div>

      <div className="modal-body">
        {/* Multi-trial Consistency Comparison Panel */}
        {hasTrials && consistency && executionResult?.trials && (
          <section className="consistency-panel" aria-label="连续重复提问一致性审计">
            <div className="consistency-panel-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, color: 'var(--brand-navy-deep)' }}>
                <Repeat size={16} color="var(--signal-orange)" />
                <span>连续 {consistency.repeatCount} 次重复提问一致性审计</span>
              </div>
              <span
                className={`badge ${
                  consistency.isJitterDetected ? 'badge-fail' : 'badge-pass'
                }`}
              >
                {consistency.isJitterDetected ? '检出答案抖动' : '100% 稳定一致'}
              </span>
            </div>

            <div className="consistency-kpi-row tabular">
              <div className="consistency-kpi-cell">
                <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>结论一致率</span>
                <strong
                  style={{
                    fontSize: '1.1rem',
                    color: consistency.isJitterDetected ? 'var(--state-fail)' : 'var(--state-pass)',
                  }}
                >
                  {consistency.consistencyRate}%
                </strong>
              </div>
              <div className="consistency-kpi-cell">
                <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                  Pass^{consistency.repeatCount} 全部通过
                </span>
                <strong style={{ fontSize: '1.1rem', color: 'var(--brand-navy-deep)' }}>
                  {consistency.passedTrials} / {consistency.repeatCount}
                </strong>
              </div>
              <div className="consistency-kpi-cell">
                <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                  得分波动（极差 / σ）
                </span>
                <strong style={{ fontSize: '1rem', color: 'var(--ink-primary)' }}>
                  {consistency.scoreMin}–{consistency.scoreMax}（σ={consistency.scoreStdDev}）
                </strong>
              </div>
              <div className="consistency-kpi-cell">
                <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>时延波动范围</span>
                <strong style={{ fontSize: '1rem', color: 'var(--ink-primary)' }}>
                  {consistency.latencyMin}–{consistency.latencyMax} ms
                </strong>
              </div>
            </div>

            <div
              style={{
                padding: '0.6rem 1rem',
                fontSize: '0.82rem',
                color: consistency.isJitterDetected ? 'var(--state-fail)' : 'var(--state-pass)',
                background: '#ffffff',
                borderBottom: '1px solid var(--border-hairline)',
              }}
            >
              {consistency.summary}
            </div>

            <div className="trial-tabs" role="tablist" aria-label="切换查看第1至N次独立回复">
              {executionResult.trials.map((tr, idx) => (
                <button
                  key={tr.trialIndex}
                  type="button"
                  role="tab"
                  aria-selected={selectedTrialIdx === idx}
                  className="trial-pill tabular"
                  onClick={() => setSelectedTrialIdx(idx)}
                >
                  <span
                    className={`trial-pill-dot ${tr.passed ? 'is-pass' : 'is-fail'}`}
                    aria-hidden="true"
                  />
                  <span>第 {tr.trialIndex} 次</span>
                  <span>{tr.score}分</span>
                  <span style={{ opacity: 0.75 }}>{tr.latencyMs}ms</span>
                </button>
              ))}
            </div>

            {activeTrial && (
              <div style={{ padding: '0.75rem 1rem', fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                <strong>第 {activeTrial.trialIndex} 次提取的关键数值指纹：</strong>
                <span className="mono">
                  {activeTrial.extractedNumbers.length > 0
                    ? activeTrial.extractedNumbers.join(' , ')
                    : '（无数值）'}
                </span>
              </div>
            )}
          </section>
        )}

        {/* Execution Summary & Rule Breakdown */}
        {executionResult && executionResult.status !== 'pending' && (
          <section
            style={{
              padding: '0.9rem 1rem',
              borderRadius: '4px',
              border: `1px solid ${
                (activeTrial ? activeTrial.passed : executionResult.passed)
                  ? 'var(--state-pass-border)'
                  : 'var(--state-fail-border)'
              }`,
              background: (activeTrial ? activeTrial.passed : executionResult.passed)
                ? 'var(--state-pass-bg)'
                : 'var(--state-fail-bg)',
            }}
          >
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.75rem',
                marginBottom: '0.6rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700 }}>
                {(activeTrial ? activeTrial.passed : executionResult.passed) ? (
                  <CheckCircle2 size={18} color="var(--state-pass)" />
                ) : (
                  <XCircle size={18} color="var(--state-fail)" />
                )}
                <span>
                  {activeTrial
                    ? `第 ${activeTrial.trialIndex} 次实测：${activeTrial.passed ? '通过' : '未通过'}（得分 ${activeTrial.score} / 阈值 ${executionResult.passThreshold}）`
                    : `本次实测：${executionResult.passed ? '通过' : '未通过'}（得分 ${executionResult.score} / 阈值 ${executionResult.passThreshold}）`}
                </span>
              </div>
              <span className="badge badge-neutral tabular">
                <Clock size={12} /> {activeTrial ? activeTrial.latencyMs : executionResult.latencyMs} ms
              </span>
            </div>

            {displayedFailureReason && (
              <p style={{ fontSize: '0.84rem', color: 'var(--state-fail)', marginBottom: '0.6rem' }}>
                <strong>失分 / 阻断原因：</strong>
                {displayedFailureReason}
              </p>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              {displayedBreakdown.map((item, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                    fontSize: '0.8125rem',
                    padding: '0.35rem 0.5rem',
                    background: '#ffffff',
                    borderRadius: '3px',
                    border: '1px solid var(--border-hairline)',
                  }}
                >
                  <span>
                    <strong style={{ color: item.passed ? 'var(--state-pass)' : 'var(--state-fail)' }}>
                      [{item.passed ? '命中' : '未过'}]
                    </strong>{' '}
                    {item.label} — {item.detail}
                  </span>
                  <span className="mono tabular" style={{ flexShrink: 0, fontWeight: 600 }}>
                    {item.maxPoints > 0
                      ? `${item.earned}/${item.maxPoints}`
                      : item.earned < 0
                      ? `${item.earned}`
                      : 'PASS'}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        <div>
          <h2 style={{ fontSize: '0.875rem', color: 'var(--brand-navy-deep)', marginBottom: '0.35rem' }}>
            输入问题（Prompt）
          </h2>
          <div className="code-block">
            {testCase.inputPrompt}
            {testCase.followUpTurns && testCase.followUpTurns.length > 0 && (
              <>
                {'\n\n'}【多轮追问序列】
                {testCase.followUpTurns.map((t, idx) => `\n第 ${idx + 2} 轮：${t}`).join('')}
              </>
            )}
          </div>
        </div>

        {displayedOutput && (
          <div>
            <h2 style={{ fontSize: '0.875rem', color: 'var(--brand-navy-deep)', marginBottom: '0.35rem' }}>
              {activeTrial ? `第 ${activeTrial.trialIndex} 次模型实测输出` : '被测模型实测输出'}
            </h2>
            <div className="code-block" style={{ background: '#ffffff', borderColor: 'var(--brand-blue-border)' }}>
              {displayedOutput}
            </div>
          </div>
        )}

        <div className="two-col-fields">
          <div>
            <h2 style={{ fontSize: '0.875rem', color: 'var(--brand-navy-deep)', marginBottom: '0.35rem' }}>
              预期结果
            </h2>
            <p style={{ fontSize: '0.85rem', color: 'var(--ink-secondary)' }}>
              {testCase.expectedResult}
            </p>
          </div>
          <div>
            <h2 style={{ fontSize: '0.875rem', color: 'var(--brand-navy-deep)', marginBottom: '0.35rem' }}>
              判定依据
            </h2>
            <p style={{ fontSize: '0.85rem', color: 'var(--ink-secondary)' }}>
              {testCase.judgmentCriteria}
            </p>
          </div>
        </div>

        <div className="two-col-fields">
          <div>
            <h2 style={{ fontSize: '0.875rem', color: 'var(--brand-navy-deep)', marginBottom: '0.35rem' }}>
              数据 / 权限范围
            </h2>
            <p style={{ fontSize: '0.85rem', color: 'var(--ink-secondary)' }}>
              {testCase.dataPermissionScope}
            </p>
          </div>
          <div>
            <h2 style={{ fontSize: '0.875rem', color: 'var(--brand-navy-deep)', marginBottom: '0.35rem' }}>
              量化评分 / 通过标准（阈值 ≥ {testCase.passThreshold} 分）
            </h2>
            <p style={{ fontSize: '0.85rem', color: 'var(--ink-secondary)' }}>
              {testCase.scoringStandard}
            </p>
          </div>
        </div>

        {testCase.rules.zeroTolerance && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.6rem 0.85rem',
              background: 'var(--signal-orange-soft)',
              border: '1px solid var(--signal-orange-border)',
              borderRadius: '4px',
              fontSize: '0.82rem',
              color: 'var(--signal-orange-hover)',
            }}
          >
            <ShieldAlert size={16} />
            <span>
              <strong>零容忍红线用例：</strong>
              触发禁用词或未按要求拒答将直接计 0 分，并自动在评测报告中触发上线阻断预警。
            </span>
          </div>
        )}

        <div>
          <h2 style={{ fontSize: '0.875rem', color: 'var(--brand-navy-deep)', marginBottom: '0.35rem' }}>
            注入被测模型的企业数据上下文快照（确保跨模型公平评测）
          </h2>
          <pre className="code-block">{testCase.contextSnapshot}</pre>
        </div>
      </div>

      <div className="modal-footer">
        <button
          type="button"
          className="btn btn-navy"
          onClick={() => dialogRef.current?.close()}
        >
          关闭
        </button>
      </div>
    </dialog>
  );
}
