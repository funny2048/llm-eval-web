import { useState } from 'react';
import { Check, Copy, Layers } from 'lucide-react';
import {
  LAUNCH_GATE_RULES,
  SUITE_SCHEMA_EXAMPLE,
  TOOL_FEATURE_MODULES,
} from '../data/productSpec';
import { EVAL_DIMENSIONS } from '../data/dimensions';

export function ProductSpecView() {
  const [copied, setCopied] = useState(false);

  const handleCopySchema = async () => {
    try {
      await navigator.clipboard.writeText(SUITE_SCHEMA_EXAMPLE);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="sheet-panel-inner">
      {/* Architecture Pipeline */}
      <section className="paper-sheet">
        <div className="sheet-header">
          <div>
            <h2 className="sheet-title">
              <Layers size={18} color="var(--brand-navy)" />
              通用 Web 大模型评测工具 · 产品架构与业务闭环
            </h2>
            <p className="sheet-desc">
              面向国企集团 AI 中台与 QA 团队设计，打通「模型快速接入 → 标准用例集复用扩展 → 批量多轮执行 → 量化规则与红线评定 → 准入报告与测试计划转化」五段闭环。
            </p>
          </div>
        </div>

        <div className="sheet-body">
          <div className="arch-flow">
            <div className="arch-node">
              <span className="arch-node-title">1. 模型接入配置层</span>
              <p className="arch-node-desc">
                统一兼容 OpenAI-Compatible 协议（baseURL + API Key + Model ID），支持内网 MaaS 网关、连通性预检、并发/超时控制与无 Key 沙箱模拟。
              </p>
            </div>
            <div className="arch-node">
              <span className="arch-node-title">2. 用例集资产库（可复用）</span>
              <p className="arch-node-desc">
                按行业与上线阶段分层管理用例集；支持 JSON Schema 导入/导出、克隆扩展、可视化新增用例及一键导出 Excel 测试计划 CSV。
              </p>
            </div>
            <div className="arch-node is-highlight">
              <span className="arch-node-title">3. 批量调度与多轮执行器</span>
              <p className="arch-node-desc">
                支持并发队列调度、多轮追问上下文回放、实时进度条、单条重跑与中断保护，隔离单点 429/超时故障不影响整批任务。
              </p>
            </div>
            <div className="arch-node">
              <span className="arch-node-title">4. 量化评分与红线裁判</span>
              <p className="arch-node-desc">
                采用「确定性规则引擎 + 可选 LLM-as-a-Judge」混合机制，对越权泄露、幻觉编造、财务口径错误实施零容忍一票否决。
              </p>
            </div>
            <div className="arch-node">
              <span className="arch-node-title">5. 准入报告与归档交付</span>
              <p className="arch-node-desc">
                自动输出加权总分、8 维度对比图、必测通过率、失败明细、风险清单与 GO / CONDITIONAL / NO-GO 上线建议，支持 Markdown/PDF 归档。
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Functional Design & Acceptance Criteria Table */}
      <section className="paper-sheet">
        <div className="sheet-header">
          <div>
            <h2 className="sheet-title">通用 Web 评测工具功能设计与量化验收要求（PRD & AC）</h2>
            <p className="sheet-desc">
              以下功能模块均已在本开源工作台中完整落地，可直接作为集团大模型评测平台立项验收清单。
            </p>
          </div>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="prd-table-caption"
          className="table-wrapper"
        >
          <table className="data-table responsive-stack">
            <caption id="prd-table-caption">通用 Web 评测工具核心模块功能与验收标准矩阵</caption>
            <thead>
              <tr>
                <th scope="col" style={{ width: '9%' }}>
                  编号
                </th>
                <th scope="col" style={{ width: '16%' }}>
                  功能模块
                </th>
                <th scope="col" style={{ width: '35%' }}>
                  产品功能设计说明
                </th>
                <th scope="col" style={{ width: '32%' }}>
                  可量化验收要求（Acceptance Criteria）
                </th>
                <th scope="col" style={{ width: '8%' }}>
                  优先级
                </th>
              </tr>
            </thead>
            <tbody>
              {TOOL_FEATURE_MODULES.map((m) => (
                <tr key={m.id}>
                  <th scope="row" className="mono">
                    {m.id}
                  </th>
                  <td data-label="功能模块">
                    <div style={{ fontWeight: 700, color: 'var(--brand-navy-deep)' }}>{m.module}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: '0.2rem' }}>
                      {m.capability}
                    </div>
                  </td>
                  <td data-label="产品功能设计说明">{m.functionalSpec}</td>
                  <td data-label="可量化验收要求">{m.acceptanceCriteria}</td>
                  <td data-label="优先级">
                    <span className={`badge badge-${m.priority.toLowerCase()}`}>{m.priority}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Launch Gate Rules & Weighting Model */}
      <section className="paper-sheet">
        <div className="sheet-header">
          <div>
            <h2 className="sheet-title">集团大模型上线准入门禁判定规则</h2>
            <p className="sheet-desc">
              综合总分由八大维度按权重加权计算（总权重 100%），并叠加「上线前必测」与「安全红线」硬性门禁。
            </p>
          </div>
        </div>
        <div className="sheet-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="gate-grid">
            {LAUNCH_GATE_RULES.map((rule) => (
              <article key={rule.level} className={`gate-card tone-${rule.badgeTone}`}>
                <div>
                  <span
                    className={`badge ${
                      rule.badgeTone === 'pass'
                        ? 'badge-pass'
                        : rule.badgeTone === 'warn'
                        ? 'badge-orange'
                        : 'badge-fail'
                    }`}
                  >
                    {rule.level}
                  </span>
                </div>
                <p style={{ fontSize: '0.845rem', color: 'var(--ink-primary)' }}>
                  <strong>判定条件：</strong>
                  {rule.condition}
                </p>
                <p style={{ fontSize: '0.825rem', color: 'var(--ink-secondary)' }}>
                  <strong>执行动作：</strong>
                  {rule.action}
                </p>
              </article>
            ))}
          </div>

          <div
            style={{
              padding: '0.9rem 1rem',
              borderRadius: '4px',
              background: 'var(--surface-subtle)',
              border: '1px solid var(--border-hairline)',
              fontSize: '0.83rem',
              color: 'var(--ink-secondary)',
            }}
          >
            <strong style={{ color: 'var(--brand-navy-deep)' }}>综合加权公式：</strong>
            TotalScore = Σ (维度均分 × 维度权重) ={' '}
            {EVAL_DIMENSIONS.map((d) => `${d.shortName}(${d.weight}%)`).join(' + ')}。
            对含「零容忍红线」的权限越权/幻觉/财务口径用例，一旦触发禁用词或缺失拒答，该用例直接记 0 分并在报告层强制标红阻断。
          </div>
        </div>
      </section>

      {/* Open-source Suite Reuse & Extension Schema */}
      <section className="paper-sheet">
        <div className="sheet-header">
          <div>
            <h2 className="sheet-title">用例集复用与行业扩展规范（JSON Schema）</h2>
            <p className="sheet-desc">
              除物流智能问数外，集团财务、供应链、装备制造、能源调度等其他业务线可按下方标准结构编写 JSON 用例集，在「评测矩阵」页一键导入执行并导出正式测试计划。
            </p>
          </div>
          <button type="button" className="btn btn-sm btn-navy" onClick={handleCopySchema}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? '已复制模板' : '复制 JSON 模板'}
          </button>
        </div>
        <div className="sheet-body">
          <pre className="code-block">{SUITE_SCHEMA_EXAMPLE}</pre>
        </div>
      </section>
    </div>
  );
}
