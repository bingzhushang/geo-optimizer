const express = require('express');
const router = express.Router();
const fetch = require('node-fetch');
const { getDB } = require('../models/db');
const { saveAnalysis } = require('../models/helpers');
const geoAnalyzer = require('../services/geo-analyzer');
const { checkQuota } = require('../middleware/auth');

// Analyze a URL
router.post('/url', checkQuota('analyze'), async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) return res.status(400).json({ error: 'URL is required' });

    const response = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; GEO-Optimizer/1.0)' },
      timeout: 15000
    });
    if (!response.ok) return res.status(400).json({ error: `Failed to fetch URL: ${response.status}` });

    const html = await response.text();
    const result = geoAnalyzer.analyzeHTML(html, url);
    const id = saveAnalysis(result, url);
    res.json({ id, ...result });
  } catch (err) {
    console.error('URL analysis error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Analyze text content
router.post('/text', checkQuota('analyze'), (req, res) => {
  try {
    const { text, title } = req.body;
    if (!text) return res.status(400).json({ error: 'Text content is required' });

    const result = geoAnalyzer.analyzeText(text, title || '');
    const id = saveAnalysis(result);
    res.json({ id, ...result });
  } catch (err) {
    console.error('Text analysis error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Get analysis history
router.get('/history', (req, res) => {
  const db = getDB();
  const limit = parseInt(req.query.limit) || 50;
  const offset = parseInt(req.query.offset) || 0;

  const results = db.prepare(`
    SELECT id, url, title, geo_score, authority_score, structure_score,
           citation_score, statistics_score, readability_score, created_at,
           COUNT(*) OVER() as total
    FROM analyses ORDER BY created_at DESC LIMIT ? OFFSET ?
  `).all(limit, offset);

  const total = results.length > 0 ? results[0].total : 0;
  // Remove total from each row
  results.forEach(r => delete r.total);

  res.json({ results, total, limit, offset });
});

// Get single analysis detail
router.get('/:id', (req, res) => {
  const db = getDB();
  const analysis = db.prepare('SELECT * FROM analyses WHERE id = ?').get(req.params.id);
  if (!analysis) return res.status(404).json({ error: 'Analysis not found' });

  analysis.recommendations = JSON.parse(analysis.recommendations || '[]');
  res.json(analysis);
});

// Delete analysis
router.delete('/:id', (req, res) => {
  const db = getDB();
  const result = db.prepare('DELETE FROM analyses WHERE id = ?').run(req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Not found' });
  res.json({ success: true });
});

module.exports = router;
