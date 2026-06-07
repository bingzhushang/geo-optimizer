const express = require('express');
const router = express.Router();
const { v4: uuid } = require('uuid');
const { getDB } = require('../models/db');

// List all keywords
router.get('/', (req, res) => {
  const db = getDB();
  const keywords = db.prepare(`
    SELECT k.*,
      (SELECT COUNT(*) FROM keyword_snapshots WHERE keyword_id = k.id) as snapshot_count,
      (SELECT visibility_score FROM keyword_snapshots WHERE keyword_id = k.id ORDER BY created_at DESC LIMIT 1) as latest_score
    FROM keywords k
    ORDER BY k.created_at DESC
  `).all();
  res.json(keywords);
});

// Add keyword
router.post('/', (req, res) => {
  const { keyword, search_engine = 'general', notes = '' } = req.body;
  if (!keyword) return res.status(400).json({ error: 'Keyword is required' });

  const id = uuid();
  const db = getDB();
  db.prepare(`
    INSERT INTO keywords (id, keyword, search_engine, notes)
    VALUES (?, ?, ?, ?)
  `).run(id, keyword, search_engine, notes);

  const result = db.prepare('SELECT * FROM keywords WHERE id = ?').get(id);
  res.json(result);
});

// Update keyword
router.put('/:id', (req, res) => {
  const { keyword, search_engine, status, notes } = req.body;
  const db = getDB();

  const existing = db.prepare('SELECT * FROM keywords WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Not found' });

  db.prepare(`
    UPDATE keywords SET
      keyword = ?, search_engine = ?, status = ?, notes = ?
    WHERE id = ?
  `).run(
    keyword || existing.keyword,
    search_engine || existing.search_engine,
    status || existing.status,
    notes !== undefined ? notes : existing.notes,
    req.params.id
  );

  const result = db.prepare('SELECT * FROM keywords WHERE id = ?').get(req.params.id);
  res.json(result);
});

// Delete keyword
router.delete('/:id', (req, res) => {
  const db = getDB();
  db.prepare('DELETE FROM keyword_snapshots WHERE keyword_id = ?').run(req.params.id);
  const result = db.prepare('DELETE FROM keywords WHERE id = ?').run(req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Not found' });
  res.json({ success: true });
});

// Add manual snapshot for keyword
router.post('/:id/snapshot', (req, res) => {
  const { visibility_score, competing_results, ai_citation_found, snapshot_data } = req.body;
  const db = getDB();

  const existing = db.prepare('SELECT * FROM keywords WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Keyword not found' });

  const result = db.prepare(`
    INSERT INTO keyword_snapshots (keyword_id, visibility_score, competing_results, ai_citation_found, snapshot_data)
    VALUES (?, ?, ?, ?, ?)
  `).run(
    req.params.id,
    visibility_score || 0,
    competing_results || 0,
    ai_citation_found ? 1 : 0,
    snapshot_data ? JSON.stringify(snapshot_data) : null
  );

  // Update keyword's latest info
  db.prepare(`
    UPDATE keywords SET visibility_score = ?, last_checked = CURRENT_TIMESTAMP WHERE id = ?
  `).run(visibility_score || 0, req.params.id);

  res.json({ id: result.lastInsertRowid, success: true });
});

// Get keyword snapshots (history)
router.get('/:id/snapshots', (req, res) => {
  const db = getDB();
  const limit = parseInt(req.query.limit) || 30;
  const snapshots = db.prepare(`
    SELECT * FROM keyword_snapshots
    WHERE keyword_id = ?
    ORDER BY created_at DESC LIMIT ?
  `).all(req.params.id, limit);

  res.json(snapshots);
});

module.exports = router;
