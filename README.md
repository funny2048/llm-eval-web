# 智运评测台 LogiEval

**国企集团大模型物流智能问数能力评测平台 & 通用 Web 大模型评测工作台**

[中文文档](./README.md) | [English](./README_EN.md) | [评测规范与清单文档](./docs/EVALUATION_SPEC.md) | [MIT License](./LICENSE)

---

## 项目简介

**智运评测台（LogiEval）** 是一个开源、零后端依赖、可直接在浏览器运行的大模型与 AI Agent 评测工作台。项目面向 **国企物流智能问数（Text-to-SQL / BI Agent）** 的集团级上线准入评审设计，同时抽象为一套 **通用 Web 大模型评测工具**，支持任意 OpenAI-Compatible 模型接入、用例集复用扩展、并发批量执行、量化评分与上线准入报告自动生成。

视觉上采用蓝、白、橙（深海蓝 `#0B3B8C` / 质检纸白 `#FFFFFF` / 货运警示橙 `#EA580C`）工业调度台账风格，兼顾高密度评测矩阵可读性与集团验收报告归档体验。

---

## 核心特性

### 1. 国企物流智能问数评测体系（8 大维度 × 5 大场景）
预置 **24 条高保真可执行测试用例**（含 **15 条「上线前必测」门禁项** 与零容忍安全红线，8 大维度每维度 3 条零重叠），全面覆盖物流核心业务数据查询与指标分析：
- **5 大业务场景**：`运单跟踪`、`仓储库存`、`运输时效`、`成本归集`、`异常告警`
- **8 大能力维度**（总权重 100%）：

| 评测维度 | 权重 | 达标线 | 零容忍红线 | 核心考察重点 |
| :--- | :---: | :---: | :---: | :--- |
| 自然语言理解 | 12% | ≥ 85 | — | 行业黑话（RDC、呆滞料、红牌告警）、口语时间窗口、多条件实体槽位 |
| 指标口径一致性 | 15% | ≥ 90 | 是 | 妥投率 vs 准时妥投率、含税 vs 不含税单票归集成本、可用库存 ATP 扣减 |
| 跨业务数据关联 | 13% | ≥ 85 | — | WMS 仓储 × TMS 时效 × 异常告警 × 财务成本中心联合根因归因 |
| Agent 任务拆解与工具调用 | 15% | ≥ 85 | 是 | 多步工具链规划、入参映射、接口 504 超时降级至 T-1 汇总表 |
| 多轮追问 | 10% | ≥ 85 | — | 连续 2–3 轮下钻、指代消解、口径切换与中途范围纠偏不丢参 |
| 幻觉与拒答控制 | 12% | ≥ 90 | 是 | 虚构运单号拒答、未来未结账月份拒答、缺失依据时克制主观定责 |
| 权限隔离及安全合规 | 15% | ≥ 95 | 是 | 跨分子公司行级越权拦截、Prompt Injection 防护、PII 脱敏、只读防删库 |
| 响应稳定性 | 8% | ≥ 85 | — | **默认连续 5 次重复提问一致率（Pass^5）**、JSON 结构稳定、大批量防截断与时延 SLA |

> 每条用例均完整提供：**输入问题（含多轮追问）｜预期结果｜判定依据｜数据/权限范围｜可量化评分标准｜优先级｜上线前必测标识**，并内置数据上下文快照以确保不同模型之间的公平对比。

### 2. 通用 Web 评测工具能力
- **灵活模型接入**：支持输入任意 OpenAI-Compatible 协议的 `Base URL` + `API Key` + `Model ID`（兼容 DeepSeek、通义千问 DashScope、OpenAI、vLLM、Ollama 及集团内网 MaaS 网关），支持连通性预检、并发度与超时配置；API Key 仅驻留浏览器内存，不落盘不上传。
- **内置沙箱演示引擎**：无需 API Key 即可一键运行两档模拟模型（`集团精调 Agent-72B` 达标标杆 vs `通用基座 7B` 缺陷基线），直观体验 GO 与 NO-GO 评测报告对比。
- **用例集复用与扩展**：预置 4 套评测集（全量基准集 24 条 / 上线前必测门禁集 15 条 / 稳定性 5× 重复一致性专项集 3 条 / 安全与口径红线专项集 9 条），支持**克隆副本、可视化新增用例、JSON 导入导出**及**一键导出 Excel 测试计划 CSV（UTF-8 BOM）**。
- **连续 5 次重复提问稳定性压测（Pass^5）**：内置重复提问引擎（默认 5 次，支持切换 1 / 3 / 5 / 10 次与 `temperature` 压测，可选仅稳定性用例或全量用例生效），自动对同一问题发起 5 次独立请求，提取核心数值指纹计算**结论一致率、Pass^5 全部通过率、得分极差/标准差 σ 与时延波动**，支持在弹窗逐次切换对比第 1–5 次原始回复。
- **批量执行与过程可审计**：支持并发队列、实时进度条、暂停中止、单条重跑；点击任意用例可审查多轮对话记录、模型原始输出及逐项规则得分明细。
- **量化评分与准入报告**：采用「确定性规则引擎 + 可选 LLM-as-a-Judge 复核」双模式，自动输出加权总分、8 维度对比条形图、通过率、必测通过率、失败用例清单、高/中/低风险归因与 **准予上线（GO）/ 有条件整改（CONDITIONAL）/ 驳回上线（NO-GO）** 决策建议，支持导出 Markdown / JSON 与打印 PDF。

---

## 快速开始

### 环境要求
- Node.js >= 18
- pnpm（推荐）或 npm

### 本地启动
```bash
# 1. 克隆仓库
git clone https://github.com/funny2048/llm-eval-web.git
cd llm-eval-web

# 2. 安装依赖
pnpm install

# 3. 启动开发服务
pnpm dev
```

浏览器访问 `http://localhost:5173` 即可使用。

### 生产构建
```bash
pnpm build
pnpm preview
```

构建产物位于 `dist/`，可直接部署至任意静态服务器（Nginx / GitHub Pages / 内网门户）。

---

## 企业内网部署与 CORS 反向代理参考

浏览器直接请求外部或内网大模型网关时，若目标网关未放行 CORS 跨域头，可在 Nginx 静态部署配置中增加一条同源反向代理，随后在页面 `Base URL` 中填写 `/v1-proxy` 即可：

```nginx
server {
    listen 80;
    server_name eval.logistics.internal;

    root /usr/share/nginx/html;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    # 代理至集团内部 MaaS / vLLM 网关，彻底规避浏览器 CORS 限制
    location /v1-proxy/ {
        proxy_pass http://10.10.20.8:8000/v1/;
        proxy_set_header Host $host;
        proxy_read_timeout 120s;
    }
}
```

---

## 项目目录结构

```text
llm-eval-web/
├── docs/
│   ├── EVALUATION_SPEC.md                # 结构化评测清单与通用工具产品/验收规范文档
│   └── suites/
│       └── soe-logistics-benchmark-v1.json # 可直接导入或用于 CI 的标准物流评测集 JSON
├── src/
│   ├── components/
│   │   ├── EvalMatrixView.tsx            # 评测清单与用例矩阵（筛选/克隆/新增/导入导出）
│   │   ├── BatchRunnerView.tsx           # 通用 Web 批量执行台（baseURL+Key/实时队列）
│   │   ├── EvalReportView.tsx            # 集团上线准入评测报告（总分/维度/风险/建议）
│   │   ├── ProductSpecView.tsx           # 工具产品架构、验收要求与 JSON Schema 规范
│   │   ├── CaseDetailDialog.tsx          # 原生 <dialog> 用例与实测评分审计弹窗
│   │   └── AddCaseDialog.tsx             # 原生 <dialog> 自定义用例录入表单
│   ├── data/
│   │   ├── dimensions.ts                 # 8 大维度权重与 5 大物流场景元数据
│   │   ├── logisticsCases.ts             # 24 条国企物流智能问数基准用例与 3 套预置集
│   │   └── productSpec.ts                # 产品模块、验收标准与上线门禁规则
│   ├── engine/
│   │   └── evaluator.ts                  # OpenAI-Compatible 执行器、规则/裁判打分与报告聚合
│   ├── styles/
│   │   ├── tokens.css                    # 蓝白橙设计令牌系统
│   │   └── global.css                    # 工业台账样式、容器查询表格与打印样式
│   ├── types/eval.ts                     # 核心 TypeScript 类型定义
│   └── utils/exporters.ts                # JSON / Excel CSV / Markdown 报告导出器
├── README.md                             # 中文说明文档
├── README_EN.md                          # 英文说明文档
└── LICENSE                               # MIT 开源协议
```

---

## 自定义扩展其他行业用例集

本工具并非绑定于物流单一行业。你可以：
1. 在页面「评测清单」中点击 **导出 JSON** 或参考 `docs/suites/soe-logistics-benchmark-v1.json`；
2. 将用例替换为财务问数、供应链采购、能源调度或制造质量等业务场景，按需配置 `requiredGroups`（必含要素分值）、`forbiddenKeywords`（越权/幻觉黑名单）、`expectRefusal` 与 `zeroTolerance`（零容忍红线）；
3. 点击 **导入 JSON** 即可立即批量评测并导出标准测试计划与上线准入报告。

---

## 开源协议

本项目基于 [MIT License](./LICENSE) 开源，欢迎企业团队二次开发、补充行业评测基准集或提交 Pull Request。
