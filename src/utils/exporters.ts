import { DIMENSION_MAP } from '../data/dimensions';
import { EvalReport, TestSuite } from '../types/eval';

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** Export a TestSuite as reusable JSON */
export function exportSuiteAsJson(suite: TestSuite) {
  const filename = `${suite.id || 'eval-suite'}-${suite.version}.json`;
  triggerDownload(filename, JSON.stringify(suite, null, 2), 'application/json;charset=utf-8');
}

/** Escape CSV field safely */
function csvEscape(value: string): string {
  const escaped = value.replace(/"/g, '""');
  return `"${escaped}"`;
}

/** Export TestSuite as Excel-ready UTF-8 BOM CSV Test Plan */
export function exportSuiteAsCsv(suite: TestSuite) {
  const headers = [
    '用例编号',
    '评测维度',
    '业务场景',
    '测试类型',
    '用例标题',
    '输入问题',
    '多轮追问',
    '预期结果',
    '判定依据',
    '数据/权限范围',
    '评分/通过标准',
    '通过阈值',
    '优先级',
    '上线前必测',
  ];

  const rows = suite.cases.map((c) => [
    c.id,
    DIMENSION_MAP[c.dimensionId]?.name || c.dimensionId,
    c.scenario,
    c.testType,
    c.title,
    c.inputPrompt,
    (c.followUpTurns || []).join(' || '),
    c.expectedResult,
    c.judgmentCriteria,
    c.dataPermissionScope,
    c.scoringStandard,
    String(c.passThreshold),
    c.priority,
    c.mustPassBeforeLaunch ? '是（上线前必测）' : '否',
  ]);

  // Prepend UTF-8 BOM so Microsoft Excel on macOS/Windows renders Chinese cleanly
  const csvBody =
    '\uFEFF' +
    [headers, ...rows].map((row) => row.map(csvEscape).join(',')).join('\r\n');

  triggerDownload(
    `${suite.id}-test-plan.csv`,
    csvBody,
    'text/csv;charset=utf-8'
  );
}

/** Export full Evaluation Report as Markdown for SOE review & archiving */
export function exportReportAsMarkdown(report: EvalReport) {
  const decisionBadge =
    report.launchDecision === 'GO'
      ? '准予上线 (GO)'
      : report.launchDecision === 'CONDITIONAL'
      ? '有条件整改 (CONDITIONAL)'
      : '驳回上线 (NO-GO)';

  const lines: string[] = [
    `# 集团大模型物流智能问数能力评测报告`,
    ``,
    `- **报告编号**：\`${report.runId}\``,
    `- **评测用例集**：${report.suiteName}`,
    `- **被测模型**：${report.modelLabel}`,
    `- **执行时间**：${new Date(report.startedAt).toLocaleString('zh-CN')} — ${new Date(report.completedAt).toLocaleString('zh-CN')}`,
    `- **上线准入结论**：**${decisionBadge}** — ${report.launchHeadline}`,
    ``,
    `## 一、核心评测指标总览`,
    ``,
    `| 指标 | 实测结果 | 集团上线准入基线 |`,
    `| --- | --- | --- |`,
    `| 综合加权总分 | **${report.totalScore} / 100** | ≥ 88 分 |`,
    `| 总体通过率 | **${report.passRate}%** (${report.passedCases}/${report.completedCases}) | ≥ 90% |`,
    `| 上线前必测项通过率 | **${report.mustPassRate}%** (${report.mustPassPassed}/${report.mustPassTotal}) | 100%（零缺陷） |`,
    `| 连续 ${report.repeatCount} 次重复提问平均一致率 | ${
      report.avgConsistencyRate !== null
        ? `**${report.avgConsistencyRate}%**（抖动 ${report.jitterCasesCount}/${report.repeatedCasesCount} 题）`
        : '未开启'
    } | 100%（零抖动） |`,
    `| 平均响应时延 / P95 | ${report.avgLatencyMs}ms / ${report.p95LatencyMs}ms | ≤ 5,000ms |`,
    ``,
    `> **综合评语**：${report.launchSummary}`,
    ``,
    `## 二、八大维度量化得分明细`,
    ``,
    `| 评测维度 | 权重 | 均分 | 达标线 | 通过率 | 必测失败数 | 达标判定 |`,
    `| --- | --- | --- | --- | --- | --- | --- |`,
    ...report.dimensionRows.map(
      (d) =>
        `| ${d.name} | ${d.weight}% | ${d.avgScore} | ≥ ${d.targetScore} | ${d.passRate}% (${d.passCount}/${d.totalCount}) | ${d.mustPassFailed} | ${
          d.meetsTarget ? '达标' : '未达标'
        } |`
    ),
    ``,
  ];

  if (report.repeatedResults.length > 0) {
    lines.push(
      `## 三、模型稳定性 · 连续 ${report.repeatCount} 次重复提问一致性压测`,
      ``,
      `| 用例编号 | 场景 | 重复次数 | 结论一致率 | Pass^${report.repeatCount} | 得分波动 (Min–Max / σ) | 时延波动 | 判定 |`,
      `| --- | --- | :---: | :---: | :---: | :---: | :---: | :---: |`,
      ...report.repeatedResults.map((r) => {
        const c = r.consistency!;
        return `| \`${r.caseId}\` | ${r.scenario} | ${c.repeatCount} 次 | **${c.consistencyRate}%** | ${c.passedTrials}/${c.repeatCount} | ${c.scoreMin}–${c.scoreMax} (σ=${c.scoreStdDev}) | ${c.latencyMin}–${c.latencyMax}ms | ${
          c.isJitterDetected ? '检出抖动' : '稳定一致'
        } |`;
      }),
      ``
    );
  }

  lines.push(`## 四、风险问题与根因分级`, ``);

  if (report.risks.length === 0) {
    lines.push(`本次评测未检出高/中/低危风险项，所有维度与红线策略均正常达标。`, ``);
  } else {
    report.risks.forEach((risk) => {
      lines.push(
        `### [${risk.severity}] ${risk.title}（${risk.category}）`,
        `- **关联用例**：\`${risk.relatedCaseIds.join('`, `')}\``,
        `- **业务影响**：${risk.impact}`,
        `- **整改动作**：${risk.action}`,
        ``
      );
    });
  }

  lines.push(`## 四、失败用例清单`, ``);
  if (report.failedResults.length === 0) {
    lines.push(`无失败用例。`, ``);
  } else {
    lines.push(
      `| 用例编号 | 维度 | 场景 | 优先级 | 必测 | 实测得分 | 阈值 | 失分/异常原因 |`,
      `| --- | --- | --- | --- | --- | --- | --- | --- |`,
      ...report.failedResults.map(
        (r) =>
          `| \`${r.caseId}\` | ${DIMENSION_MAP[r.dimensionId]?.shortName || r.dimensionId} | ${r.scenario} | ${r.priority} | ${
            r.mustPassBeforeLaunch ? '是' : '否'
          } | ${r.score} | ${r.passThreshold} | ${(r.failureReason || r.errorMessage || '').replace(/\|/g, '/')} |`
      ),
      ``
    );
  }

  lines.push(
    `## 五、上线建议与后续行动计划`,
    ``,
    ...report.recommendations.map((rec, i) => `${i + 1}. ${rec}`),
    ``
  );

  triggerDownload(
    `logieval-report-${report.runId}.md`,
    lines.join('\n'),
    'text/markdown;charset=utf-8'
  );
}

/** Export raw report JSON */
export function exportReportAsJson(report: EvalReport) {
  triggerDownload(
    `logieval-report-${report.runId}.json`,
    JSON.stringify(report, null, 2),
    'application/json;charset=utf-8'
  );
}
