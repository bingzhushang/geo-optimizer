const { getDB } = require('./db');
const { v4: uuid } = require('uuid');

// 保存分析记录
function saveAnalysis(result, url = '') {
  const id = uuid();
  const db = getDB();
  db.prepare(`
    INSERT INTO analyses (id, url, title, content, geo_score, authority_score, structure_score, citation_score, statistics_score, readability_score, recommendations)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, url, result.title, result.content, result.geo_score,
    result.authority_score, result.structure_score, result.citation_score,
    result.statistics_score, result.readability_score, JSON.stringify(result.recommendations));
  return id;
}

// 保存优化记录
function saveOptimization(analysisId, originalContent, optimizedContent, improvements, scoreBefore, scoreAfter) {
  const id = uuid();
  const db = getDB();
  db.prepare(`
    INSERT INTO optimizations (id, analysis_id, original_content, optimized_content, improvements, score_before, score_after)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, analysisId, originalContent.substring(0, 5000), optimizedContent.substring(0, 5000),
    JSON.stringify(improvements || []), scoreBefore, scoreAfter);
  return id;
}

module.exports = { saveAnalysis, saveOptimization };
