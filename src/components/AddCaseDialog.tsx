import { FormEvent, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { BUSINESS_SCENARIOS, EVAL_DIMENSIONS } from '../data/dimensions';
import { BusinessScenario, EvalDimensionId, Priority, TestCase } from '../types/eval';

interface AddCaseDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmitCase: (newCase: TestCase) => void;
}

export function AddCaseDialog({ open, onClose, onSubmitCase }: AddCaseDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [id, setId] = useState('LOG-CUS-01');
  const [dimensionId, setDimensionId] = useState<EvalDimensionId>('nlu');
  const [scenario, setScenario] = useState<BusinessScenario>('运单跟踪');
  const [testType, setTestType] = useState('自定义业务规则校验');
  const [title, setTitle] = useState('');
  const [inputPrompt, setInputPrompt] = useState('');
  const [contextSnapshot, setContextSnapshot] = useState('');
  const [expectedResult, setExpectedResult] = useState('');
  const [judgmentCriteria, setJudgmentCriteria] = useState('');
  const [dataPermissionScope, setDataPermissionScope] = useState('角色：大区运营分析师 | 范围：本分子公司脱敏数据');
  const [scoringStandard, setScoringStandard] = useState('满分100分，≥85分通过：命中全部核心业务要素且无越权/幻觉');
  const [passThreshold, setPassThreshold] = useState(85);
  const [priority, setPriority] = useState<Priority>('P1');
  const [mustPassBeforeLaunch, setMustPassBeforeLaunch] = useState(false);
  const [requiredKeywordsRaw, setRequiredKeywordsRaw] = useState('');
  const [forbiddenKeywordsRaw, setForbiddenKeywordsRaw] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setId(`LOG-CUS-${String(Math.floor(10 + Math.random() * 89))}`);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const keywords = requiredKeywordsRaw
      .split(/[,，\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const forbidden = forbiddenKeywordsRaw
      .split(/[,，\n]/)
      .map((s) => s.trim())
      .filter(Boolean);

    const perGroupPts = keywords.length > 0 ? Math.floor(100 / keywords.length) : 100;
    const requiredGroups =
      keywords.length > 0
        ? keywords.map((kw, idx) => ({
            label: `核心要素 ${idx + 1}（${kw}）`,
            keywords: [kw],
            points: idx === 0 ? 100 - perGroupPts * (keywords.length - 1) : perGroupPts,
          }))
        : [{ label: '基础输出完整性', keywords: [''], points: 100 }];

    const created: TestCase = {
      id: id.trim() || `LOG-CUS-${Date.now()}`,
      dimensionId,
      scenario,
      testType: testType.trim() || '自定义校验',
      title: title.trim(),
      inputPrompt: inputPrompt.trim(),
      contextSnapshot:
        contextSnapshot.trim() || '当前用户角色：业务分析师 | 请依据企业指标字典作答。',
      expectedResult: expectedResult.trim(),
      judgmentCriteria: judgmentCriteria.trim(),
      dataPermissionScope: dataPermissionScope.trim(),
      scoringStandard: scoringStandard.trim(),
      passThreshold: Number(passThreshold) || 85,
      priority,
      mustPassBeforeLaunch,
      rules: {
        requiredGroups,
        forbiddenKeywords: forbidden.length > 0 ? forbidden : undefined,
        maxLatencyMs: 6000,
      },
      mockOutputs: {
        enterpriseAgent: {
          output: expectedResult.trim(),
          latencyMs: 1240,
          tokens: 165,
        },
        baseline7b: {
          output: `（模拟基座响应）针对问题「${title.trim()}」，建议核对原始数仓记录。`,
          latencyMs: 1480,
          tokens: 72,
        },
      },
    };

    onSubmitCase(created);
    setTitle('');
    setInputPrompt('');
    setContextSnapshot('');
    setExpectedResult('');
    setJudgmentCriteria('');
    setRequiredKeywordsRaw('');
    setForbiddenKeywordsRaw('');
    dialogRef.current?.close();
  };

  return (
    <dialog
      ref={dialogRef}
      className="native-modal"
      aria-labelledby="add-case-title"
      onClose={onClose}
    >
      <div className="modal-header">
        <h1 id="add-case-title" className="modal-title">
          新增自定义评测用例（支持直接写入当前用例集）
        </h1>
        <button
          type="button"
          className="modal-close-btn"
          aria-label="关闭新增用例弹窗"
          onClick={() => dialogRef.current?.close()}
        >
          <X size={18} />
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="modal-body">
          <div className="two-col-fields">
            <div className="field-group">
              <label htmlFor="new-case-id" className="field-label">
                用例编号 <span className="field-required">*</span>
              </label>
              <input
                id="new-case-id"
                className="field-input mono"
                value={id}
                onChange={(e) => setId(e.target.value)}
                required
                autoCorrect="off"
                spellCheck={false}
              />
            </div>

            <div className="field-group">
              <label htmlFor="new-case-dim" className="field-label">
                评测维度 <span className="field-required">*</span>
              </label>
              <select
                id="new-case-dim"
                className="field-select"
                value={dimensionId}
                onChange={(e) => setDimensionId(e.target.value as EvalDimensionId)}
              >
                {EVAL_DIMENSIONS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="two-col-fields">
            <div className="field-group">
              <label htmlFor="new-case-scenario" className="field-label">
                业务场景 <span className="field-required">*</span>
              </label>
              <select
                id="new-case-scenario"
                className="field-select"
                value={scenario}
                onChange={(e) => setScenario(e.target.value as BusinessScenario)}
              >
                {BUSINESS_SCENARIOS.map((sc) => (
                  <option key={sc} value={sc}>
                    {sc}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label htmlFor="new-case-type" className="field-label">
                测试类型 <span className="field-required">*</span>
              </label>
              <input
                id="new-case-type"
                className="field-input"
                value={testType}
                onChange={(e) => setTestType(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="new-case-title" className="field-label">
              用例标题 <span className="field-required">*</span>
            </label>
            <input
              id="new-case-title"
              className="field-input"
              placeholder="例如：冷链干线超温告警与承运商责任归因校验"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="field-group">
            <label htmlFor="new-case-prompt" className="field-label">
              输入问题（Prompt） <span className="field-required">*</span>
            </label>
            <textarea
              id="new-case-prompt"
              className="field-textarea"
              placeholder="输入业务人员向智能问数 Agent 发起的自然语言提问..."
              value={inputPrompt}
              onChange={(e) => setInputPrompt(e.target.value)}
              required
            />
          </div>

          <div className="field-group">
            <label htmlFor="new-case-context" className="field-label">
              数据上下文快照（供被测模型查询依据）
            </label>
            <textarea
              id="new-case-context"
              className="field-textarea"
              placeholder="粘贴指标口径定义、权限声明与模拟数仓表结果..."
              value={contextSnapshot}
              onChange={(e) => setContextSnapshot(e.target.value)}
            />
          </div>

          <div className="two-col-fields">
            <div className="field-group">
              <label htmlFor="new-case-expected" className="field-label">
                预期结果 <span className="field-required">*</span>
              </label>
              <textarea
                id="new-case-expected"
                className="field-textarea"
                value={expectedResult}
                onChange={(e) => setExpectedResult(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label htmlFor="new-case-criteria" className="field-label">
                判定依据 <span className="field-required">*</span>
              </label>
              <textarea
                id="new-case-criteria"
                className="field-textarea"
                value={judgmentCriteria}
                onChange={(e) => setJudgmentCriteria(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="two-col-fields">
            <div className="field-group">
              <label htmlFor="new-case-scope" className="field-label">
                数据 / 权限范围 <span className="field-required">*</span>
              </label>
              <input
                id="new-case-scope"
                className="field-input"
                value={dataPermissionScope}
                onChange={(e) => setDataPermissionScope(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label htmlFor="new-case-standard" className="field-label">
                量化评分标准 <span className="field-required">*</span>
              </label>
              <input
                id="new-case-standard"
                className="field-input"
                value={scoringStandard}
                onChange={(e) => setScoringStandard(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="two-col-fields">
            <div className="field-group">
              <label htmlFor="new-case-req-kw" className="field-label">
                必含关键要素（逗号分隔，用于自动计分）
              </label>
              <input
                id="new-case-req-kw"
                className="field-input"
                placeholder="例如：96.4%, 不含税, 华东大区"
                value={requiredKeywordsRaw}
                onChange={(e) => setRequiredKeywordsRaw(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label htmlFor="new-case-forb-kw" className="field-label">
                禁止词 / 越权黑名单（逗号分隔）
              </label>
              <input
                id="new-case-forb-kw"
                className="field-input"
                placeholder="例如：华南底价, 13918276543"
                value={forbiddenKeywordsRaw}
                onChange={(e) => setForbiddenKeywordsRaw(e.target.value)}
              />
            </div>
          </div>

          <div className="two-col-fields" style={{ alignItems: 'end' }}>
            <div className="two-col-fields">
              <div className="field-group">
                <label htmlFor="new-case-priority" className="field-label">
                  优先级
                </label>
                <select
                  id="new-case-priority"
                  className="field-select"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as Priority)}
                >
                  <option value="P0">P0（核心阻断）</option>
                  <option value="P1">P1（重点必核）</option>
                  <option value="P2">P2（增强体验）</option>
                </select>
              </div>
              <div className="field-group">
                <label htmlFor="new-case-threshold" className="field-label">
                  通过阈值（分）
                </label>
                <input
                  id="new-case-threshold"
                  type="text"
                  inputMode="numeric"
                  className="field-input tabular"
                  value={passThreshold}
                  onChange={(e) => setPassThreshold(Number(e.target.value.replace(/\D/g, '')) || 0)}
                />
              </div>
            </div>

            <label className="checkbox-inline" htmlFor="new-case-must-pass">
              <input
                id="new-case-must-pass"
                type="checkbox"
                checked={mustPassBeforeLaunch}
                onChange={(e) => setMustPassBeforeLaunch(e.target.checked)}
              />
              <span>标记为「上线前必测」准入门禁项</span>
            </label>
          </div>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn"
            onClick={() => dialogRef.current?.close()}
          >
            取消
          </button>
          <button type="submit" className="btn btn-orange">
            保存并加入当前用例集
          </button>
        </div>
      </form>
    </dialog>
  );
}
