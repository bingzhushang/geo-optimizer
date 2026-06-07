const express = require('express');
const router = express.Router();
const { getDB } = require('../models/db');
const { saveOptimization } = require('../models/helpers');
const geoAnalyzer = require('../services/geo-analyzer');
const llmOptimizer = require('../services/llm-optimizer');
const ruleOptimizer = require('../services/rule-optimizer');
const { checkQuota } = require('../middleware/auth');
const { renderReport } = require('../services/report-renderer');

// Check LLM status (no quota)
router.get('/status', (req, res) => {
  res.json({ configured: llmOptimizer.isConfigured() });
});

// Rule-based optimization
router.post('/rule-optimize', checkQuota('optimize'), (req, res) => {
  try {
    const { content, title } = req.body;
    if (!content) return res.status(400).json({ error: 'Content is required' });

    const before = geoAnalyzer.analyzeText(content, title || '');
    const result = ruleOptimizer.optimize(content, title || '');
    const after = geoAnalyzer.analyzeText(result.optimized_content, title || '');

    const id = saveOptimization(null, content, result.optimized_content, result.improvements, before.geo_score, after.geo_score);

    res.json({
      id, method: 'rule-based',
      optimized_content: result.optimized_content,
      improvements: result.improvements || [],
      score_before: before.geo_score, score_after: after.geo_score,
      actual_boost: after.geo_score - before.geo_score
    });
  } catch (err) {
    console.error('Rule optimization error:', err);
    res.status(500).json({ error: err.message });
  }
});

// LLM optimization
router.post('/optimize', checkQuota('ai_optimize'), async (req, res) => {
  try {
    const { content, title, analysis_id } = req.body;
    if (!content) return res.status(400).json({ error: 'Content is required' });

    let scores = null;
    if (analysis_id) {
      const db = getDB();
      const a = db.prepare('SELECT * FROM analyses WHERE id = ?').get(analysis_id);
      if (a) scores = { authority: a.authority_score, structure: a.structure_score, citation: a.citation_score, statistics: a.statistics_score, readability: a.readability_score };
    }

    const result = await llmOptimizer.optimizeContent(content, title || '', scores);
    const before = geoAnalyzer.analyzeText(content, title || '');
    const after = geoAnalyzer.analyzeText(result.optimized_content, title || '');

    const id = saveOptimization(analysis_id, content, result.optimized_content, result.improvements, before.geo_score, after.geo_score);

    res.json({
      id, method: 'llm',
      optimized_content: result.optimized_content,
      improvements: result.improvements || [],
      estimated_score_boost: result.estimated_score_boost || 0,
      score_before: before.geo_score, score_after: after.geo_score,
      actual_boost: after.geo_score - before.geo_score
    });
  } catch (err) {
    console.error('Optimization error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Generate outline
router.post('/outline', checkQuota('outline'), async (req, res) => {
  try {
    const { keyword } = req.body;
    if (!keyword) return res.status(400).json({ error: 'Keyword is required' });
    res.json(await llmOptimizer.generateOutline(keyword));
  } catch (err) {
    console.error('Outline error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Competitor analysis
router.post('/competitor', checkQuota('competitor'), async (req, res) => {
  try {
    const { query } = req.body;
    if (!query) return res.status(400).json({ error: 'Query is required' });
    res.json(await llmOptimizer.analyzeCompetitor(query));
  } catch (err) {
    console.error('Competitor analysis error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Export report as HTML (no quota)
router.get('/report/:id', (req, res) => {
  const db = getDB();
  const analysis = db.prepare('SELECT * FROM analyses WHERE id = ?').get(req.params.id);
  if (!analysis) return res.status(404).json({ error: 'Not found' });
  analysis.recommendations = JSON.parse(analysis.recommendations || '[]');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(renderReport(analysis));
});

// Get optimization history (no quota)
router.get('/history', (req, res) => {
  const db = getDB();
  const limit = parseInt(req.query.limit) || 20;
  const results = db.prepare(`
    SELECT id, analysis_id, score_before, score_after, improvements, created_at
    FROM optimizations ORDER BY created_at DESC LIMIT ?
  `).all(limit);
  results.forEach(r => { try { r.improvements = JSON.parse(r.improvements || '[]'); } catch (e) { r.improvements = []; } });
  res.json(results);
});

module.exports = router;
