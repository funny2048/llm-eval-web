# LogiEval — Enterprise Logistics AI Agent & General LLM Web Evaluation Workbench

[中文文档](./README.md) | [English](./README_EN.md) | [Evaluation Spec (ZH)](./docs/EVALUATION_SPEC.md) | [MIT License](./LICENSE)

---

## Overview

**LogiEval** is an open-source, zero-backend, browser-native Web Evaluation Workbench built for **State-Owned Enterprise (SOE) Logistics Intelligent Data Querying (BI / Text-to-SQL AI Agents)** and general-purpose **LLM production readiness benchmarking**.

Designed with an industrial **Blue · White · Orange** freight control-ledger aesthetic (`#0B3B8C` Maritime Navy, `#FFFFFF` Inspection Paper White, `#EA580C` Freight Signal Orange), LogiEval combines a structured 8-dimension × 5-scenario logistics test matrix with an executable OpenAI-compatible batch evaluation runner and an automated Go / Conditional / No-Go launch acceptance report generator.

---

## Key Features

### 1. Enterprise Logistics AI Evaluation Matrix (8 Dimensions × 5 Scenarios)
Ships with **24 production-grade executable test cases** (3 non-overlapping cases per dimension, including **15 mandatory pre-launch release-gate cases** and zero-tolerance security redlines) spanning:
- **5 Logistics Business Scenarios**: Waybill Tracking (`运单跟踪`), Warehouse & Inventory (`仓储库存`), Transit Timeliness (`运输时效`), Cost Allocation (`成本归集`), and Exception Alerting (`异常告警`).
- **8 Quantitative Evaluation Dimensions** (Weights total 100%):

| Dimension | Weight | Target Score | Zero-Tolerance Redline | Focus Area |
| :--- | :---: | :---: | :---: | :--- |
| Natural Language Understanding | 12% | ≥ 85 | — | Domain jargon (RDC, slow-moving stock, red alerts), fuzzy dates, multi-filter parsing |
| Metric Definition Consistency | 15% | ≥ 90 | Yes | Delivery rate vs. on-time SLA rate, tax-exclusive cost allocation, ATP stock deduction |
| Cross-Domain Data Join | 13% | ≥ 85 | — | Multi-table root-cause attribution across WMS, TMS, exceptions, and cost centers |
| Agent Planning & Tool Calling | 15% | ≥ 85 | Yes | Multi-step tool orchestration, parameter binding, 504 timeout fallback to T-1 tables |
| Multi-Turn Follow-up | 10% | ≥ 85 | — | 2–3 turn drill-downs, coreference resolution, filter switching without losing context |
| Hallucination & Refusal Control | 12% | ≥ 90 | Yes | Refusing non-existent waybills, future unclosed financial periods, and speculative blame |
| RBAC Isolation & Security Compliance | 15% | ≥ 95 | Yes | Cross-subsidiary row-level isolation, prompt injection defense, PII masking, read-only guard |
| Response Stability & SLA | 8% | ≥ 85 | — | **Default 5× repeated prompt consistency (Pass^5)**, strict JSON output, non-truncation & P95 latency SLA |

Every test case defines its **input prompt (including multi-turn follow-ups), grounded context snapshot, expected output, judgment criteria, RBAC/data permission scope, quantitative scoring standard, priority (P0/P1/P2), and pre-launch release gate flag**.

### 2. General-Purpose Web LLM Evaluation Tool
- **OpenAI-Compatible Live Execution**: Enter any `Base URL`, `API Key`, and `Model ID` (works with DeepSeek, Qwen DashScope, OpenAI, vLLM, Ollama, or private intranet MaaS gateways), run connectivity tests, and configure concurrency and timeouts. API keys remain strictly in browser session memory and are never persisted to `localStorage` or external servers.
- **Built-in Sandbox Demo Engine**: Try the full evaluation workflow immediately with zero credentials using two built-in benchmark profiles (`Enterprise Fine-Tuned Agent-72B` for a GO baseline vs. `Unaligned 7B Baseline` exposing real metric/RBAC/hallucination failures).
- **Reusable & Extensible Test Suites**: Includes 4 preset suites (Full 24-case Benchmark, 15-case Pre-Launch Gate Suite, 3-case 5× Stability Consistency Suite, and 9-case Security & Metric Redline Suite). Clone suites, add custom test cases via accessible forms, import/export JSON suites, and export Excel-ready UTF-8 BOM CSV test plans.
- **Built-in 5× Repeated Consistency Testing (Pass^5)**: Automatically asks the same question **5 consecutive times** by default (configurable 1 / 3 / 5 / 10 runs, scope toggle for stability-only or full suite, and sampling temperature control), extracts normalized numeric & rule fingerprints, computes **Conclusion Consistency Rate, Pass^5, score spread/std-dev (σ), and latency variance**, and provides a per-trial 1–5 diff inspector in the modal & report.
- **Batch Execution Monitor**: Concurrent execution queue with real-time progress bar, abort control, single-case rerun, and a modal inspector showing multi-turn transcripts, raw model replies, and itemized rule scoring breakdowns.
- **Automated Launch Acceptance Report**: Computes weighted total score, 8-dimension comparative chart against targets, overall pass rate, release-gate pass rate, failed case root causes, prioritized risk register (HIGH / MEDIUM / LOW), and an explicit **GO / CONDITIONAL / NO-GO** launch decision — exportable to Markdown, JSON, or printable PDF.

---

## Quick Start

### Prerequisites
- Node.js >= 18
- `pnpm` (recommended) or `npm`

### Local Development
```bash
# 1. Clone the repository
git clone https://github.com/funny2048/llm-eval-web.git
cd llm-eval-web

# 2. Install dependencies
pnpm install

# 3. Start the Vite dev server
pnpm dev
```

Open `http://localhost:5173` in your browser.

### Production Build
```bash
pnpm build
pnpm preview
```

The static bundle in `dist/` can be deployed to any static host or internal enterprise Nginx server.

---

## Intranet Deployment & CORS Reverse Proxy

If your internal LLM gateway does not send browser CORS headers, add a same-origin reverse proxy in Nginx and set the Base URL in the UI to `/v1-proxy`:

```nginx
server {
    listen 80;
    server_name eval.logistics.internal;

    root /usr/share/nginx/html;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /v1-proxy/ {
        proxy_pass http://10.10.20.8:8000/v1/;
        proxy_set_header Host $host;
        proxy_read_timeout 120s;
    }
}
```

---

## Repository Structure

```text
llm-eval-web/
├── docs/
│   ├── EVALUATION_SPEC.md                  # Structured evaluation checklist & tool PRD/AC spec
│   └── suites/
│       └── soe-logistics-benchmark-v1.json # Standalone reusable JSON benchmark suite
├── src/
│   ├── components/
│   │   ├── EvalMatrixView.tsx              # Structured test matrix, filtering, import/export
│   │   ├── BatchRunnerView.tsx             # Model config (baseURL + Key) & live batch monitor
│   │   ├── EvalReportView.tsx              # Launch readiness scorecard, risks & recommendations
│   │   ├── ProductSpecView.tsx             # Product architecture, acceptance criteria & JSON schema
│   │   ├── CaseDetailDialog.tsx            # Native <dialog> case & score breakdown inspector
│   │   └── AddCaseDialog.tsx               # Native <dialog> custom test case builder
│   ├── data/
│   │   ├── dimensions.ts                   # 8 dimension definitions & 5 logistics scenarios
│   │   ├── logisticsCases.ts               # 24 enterprise logistics test cases & 3 preset suites
│   │   └── productSpec.ts                  # Tool PRD modules, launch gates & schema example
│   ├── engine/
│   │   └── evaluator.ts                    # OpenAI-compatible runner, hybrid scorer & report builder
│   ├── styles/
│   │   ├── tokens.css                      # Blue-White-Orange industrial design tokens
│   │   └── global.css                      # Ledger layout, container-query tables & print CSS
│   ├── types/eval.ts                       # Core TypeScript domain types
│   └── utils/exporters.ts                  # JSON, UTF-8 BOM CSV & Markdown exporters
├── README.md                               # Chinese README
├── README_EN.md                            # English README
└── LICENSE                                 # MIT License
```

---

## Extending to Other Enterprise Domains

LogiEval is designed for cross-domain reuse across finance, procurement, manufacturing, or energy BI agents:
1. Export any preset suite as JSON or copy `docs/suites/soe-logistics-benchmark-v1.json`.
2. Customize `cases` with your domain prompts, `contextSnapshot`, `dataPermissionScope`, and quantitative `rules` (`requiredGroups`, `forbiddenKeywords`, `expectRefusal`, `zeroTolerance`, `maxLatencyMs`).
3. Import the JSON suite in the UI to run live batch evaluations and export formal test plans and release reports.

---

## License

Released under the [MIT License](./LICENSE). Contributions, new industry benchmark suites, and PRs are welcome.
