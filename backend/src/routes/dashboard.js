const express = require('express');
const router = express.Router();
const { getDB } = require('../models/db');

// Dashboard overview stats
router.get('/stats', (req, res) => {
  const db = getDB();

  const totalAnalyses = db.prepare('SELECT COUNT(*) as count FROM analyses').get().count;
  const totalKeywords = db.prepare('SELECT COUNT(*) as count FROM keywords').get().count;
  const activeKeywords = db.prepare("SELECT COUNT(*) as count FROM keywords WHERE status = 'active'").get().count;

  const avgScore = db.prepare('SELECT AVG(geo_score) as avg FROM analyses').get().avg || 0;

  const recentAnalyses = db.prepare(`
    SELECT id, url, title, geo_score, created_at
    FROM analyses ORDER BY created_at DESC LIMIT 5
  `).all();

  // Score distribution
  const scoreDistribution = db.prepare(`
    SELECT
      CASE
        WHEN geo_score >= 80 THEN 'excellent'
        WHEN geo_score >= 60 THEN 'good'
        WHEN geo_score >= 40 THEN 'average'
        WHEN geo_score >= 20 THEN 'poor'
        ELSE 'critical'
      END as category,
      COUNT(*) as count
    FROM analyses
    GROUP BY category
    ORDER BY MIN(geo_score) DESC
  `).all();

  // Average scores by dimension
  const avgDimensions = db.prepare(`
    SELECT
      ROUND(AVG(authority_score), 1) as authority,
      ROUND(AVG(structure_score), 1) as structure,
      ROUND(AVG(citation_score), 1) as citation,
      ROUND(AVG(statistics_score), 1) as statistics,
      ROUND(AVG(readability_score), 1) as readability
    FROM analyses
  `).get();

  // Keyword visibility trends (last 30 snapshots)
  const keywordTrends = db.prepare(`
    SELECT ks.keyword_id, k.keyword, ks.visibility_score, ks.created_at
    FROM keyword_snapshots ks
    JOIN keywords k ON k.id = ks.keyword_id
    ORDER BY ks.created_at DESC LIMIT 30
  `).all();

  res.json({
    totalAnalyses,
    totalKeywords,
    activeKeywords,
    avgScore: Math.round(avgScore * 10) / 10,
    recentAnalyses,
    scoreDistribution,
    avgDimensions,
    keywordTrends
  });
});

module.exports = router;
