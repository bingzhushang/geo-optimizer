function scoreColor(s) {
  return s >= 80 ? '#34d399' : s >= 60 ? '#4ade80' : s >= 40 ? '#facc15' : s >= 20 ? '#fb923c' : '#f87171';
}

function scoreCard(value, label) {
  return `<div class="score-card"><div class="value" style="color:${scoreColor(value)}">${value}</div><div class="label">${label}</div></div>`;
}

function priorityLabel(p) {
  return p === 'high' ? '高' : p === 'medium' ? '中' : '低';
}

function renderReport(analysis) {
  const recs = analysis.recommendations || [];
  const borderClr = recs[0]?.priority === 'high' ? '#f87171' : recs[0]?.priority === 'medium' ? '#fbbf24' : '#60a5fa';

  return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>GEO 报告 - ${analysis.title || analysis.url}</title>
<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:-apple-system,sans-serif;background:#0a0a1a;color:#e5e7eb;max-width:800px;margin:0 auto;padding:2rem}
h1{font-size:1.5rem;margin-bottom:.5rem}h2{font-size:1.1rem;color:#34d399;margin:1.5rem 0 .75rem;border-bottom:1px solid #1f2937;padding-bottom:.5rem}
.meta{color:#6b7280;font-size:.85rem;margin-bottom:1.5rem}.score-big{font-size:3rem;font-weight:900;color:${scoreColor(analysis.geo_score)}}
.score-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:1rem;margin:1rem 0}
.score-card{background:#111827;border-radius:.5rem;padding:1rem;text-align:center}.score-card .value{font-size:1.5rem;font-weight:700}.score-card .label{font-size:.75rem;color:#6b7280;margin-top:.25rem}
.rec{background:#111827;border-radius:.5rem;padding:1rem;margin-bottom:.75rem;border-left:3px solid ${borderClr}}
.rec h3{font-size:.9rem;margin-bottom:.5rem}.priority{font-size:.7rem;padding:2px 6px;border-radius:4px;margin-right:6px}
.priority.high{background:#7f1d1d;color:#f87171}.priority.medium{background:#78350f;color:#fbbf24}.priority.low{background:#1e3a5f;color:#60a5fa}
.rec ul{margin-left:1.25rem;font-size:.8rem;color:#9ca3af}.rec li{margin:.25rem 0}
.footer{margin-top:2rem;text-align:center;font-size:.75rem;color:#4b5563}
@media print{body{background:#fff;color:#000}.score-card{border:1px solid #ddd}}</style></head><body>
<h1>GEO 优化分析报告</h1>
<div class="meta">${analysis.title ? `标题：${analysis.title}<br>` : ''}${analysis.url ? `URL：${analysis.url}<br>` : ''}分析时间：${analysis.created_at}</div>
<div style="text-align:center;margin:1.5rem 0"><div class="score-big">${analysis.geo_score}</div><div style="color:#6b7280;font-size:.85rem">综合 GEO 分数</div></div>
<div class="score-grid">
${scoreCard(analysis.authority_score, '权威性')}${scoreCard(analysis.structure_score, '结构化')}${scoreCard(analysis.citation_score, '引用')}${scoreCard(analysis.statistics_score, '数据')}${scoreCard(analysis.readability_score, '可读性')}
</div>
<h2>优化建议</h2>
${recs.map(r => `<div class="rec"><h3><span class="priority ${r.priority}">${priorityLabel(r.priority)}</span>${r.title}</h3><ul>${r.suggestions.map(s => `<li>${s}</li>`).join('')}</ul></div>`).join('')}
<div class="footer">由 GEO Optimizer 生成 | ${new Date().toISOString().split('T')[0]}</div></body></html>`;
}

module.exports = { renderReport, scoreColor };
