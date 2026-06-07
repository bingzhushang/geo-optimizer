const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '../../data/geo.db');

let db;

function getDB() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
  }
  return db;
}

function initDB() {
  const db = getDB();

  db.exec(`
    CREATE TABLE IF NOT EXISTS analyses (
      id TEXT PRIMARY KEY,
      url TEXT,
      title TEXT,
      content TEXT,
      geo_score INTEGER,
      authority_score INTEGER,
      structure_score INTEGER,
      citation_score INTEGER,
      statistics_score INTEGER,
      readability_score INTEGER,
      recommendations TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS keywords (
      id TEXT PRIMARY KEY,
      keyword TEXT NOT NULL,
      search_engine TEXT DEFAULT 'general',
      status TEXT DEFAULT 'active',
      last_checked DATETIME,
      visibility_score INTEGER,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS keyword_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      keyword_id TEXT NOT NULL,
      visibility_score INTEGER,
      competing_results INTEGER,
      ai_citation_found INTEGER DEFAULT 0,
      snapshot_data TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (keyword_id) REFERENCES keywords(id)
    );

    CREATE TABLE IF NOT EXISTS optimizations (
      id TEXT PRIMARY KEY,
      analysis_id TEXT,
      original_content TEXT,
      optimized_content TEXT,
      improvements TEXT,
      score_before INTEGER,
      score_after INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (analysis_id) REFERENCES analyses(id)
    );
  `);

  console.log('Database initialized');
}

module.exports = { getDB, initDB };
