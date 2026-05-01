import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const DB_DIR = path.join(process.cwd(), 'data');
const DB_PATH = path.join(DB_DIR, 'workflow.db');

if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

let db;

function getDb() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    initTables(db);
  }
  return db;
}

function initTables(database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL DEFAULT '未命名会话',
      current_step TEXT NOT NULL DEFAULT 'phase1_design',
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('user','assistant','system')),
      content TEXT NOT NULL,
      step TEXT,
      metadata TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (session_id) REFERENCES sessions(id)
    );

    CREATE TABLE IF NOT EXISTS kb_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kb_name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT '未分类',
      content TEXT NOT NULL,
      source TEXT DEFAULT '',
      file_name TEXT DEFAULT '',
      pinned INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    );
  `);

  // 迁移：旧表动态加列
  try {
    const columns = database.prepare("PRAGMA table_info(kb_documents)").all();
    const colNames = columns.map(c => c.name);
    if (!colNames.includes('category')) {
      database.exec("ALTER TABLE kb_documents ADD COLUMN category TEXT NOT NULL DEFAULT '未分类'");
    }
    if (!colNames.includes('file_name')) {
      database.exec("ALTER TABLE kb_documents ADD COLUMN file_name TEXT DEFAULT ''");
    }
    if (!colNames.includes('pinned')) {
      database.exec("ALTER TABLE kb_documents ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0");
    }
  } catch (e) { /* ignore */ }
}

// --- Session ---

export function createSession(id, title) {
  const database = getDb();
  database.prepare('INSERT INTO sessions (id, title) VALUES (?, ?)').run(id, title || '未命名会话');
  return { id, title: title || '未命名会话', current_step: 'phase1_design' };
}

export function getSession(id) {
  return getDb().prepare('SELECT * FROM sessions WHERE id = ?').get(id);
}

export function getAllSessions() {
  return getDb().prepare('SELECT * FROM sessions ORDER BY updated_at DESC').all();
}

export function updateSessionStep(id, step) {
  getDb().prepare("UPDATE sessions SET current_step = ?, updated_at = datetime('now','localtime') WHERE id = ?").run(step, id);
}

export function updateSessionTitle(id, title) {
  getDb().prepare("UPDATE sessions SET title = ?, updated_at = datetime('now','localtime') WHERE id = ?").run(title, id);
}

export function deleteSession(id) {
  const database = getDb();
  database.prepare('DELETE FROM messages WHERE session_id = ?').run(id);
  database.prepare('DELETE FROM sessions WHERE id = ?').run(id);
}

// --- Messages ---

export function addMessage(sessionId, role, content, step, metadata) {
  getDb().prepare(
    'INSERT INTO messages (session_id, role, content, step, metadata) VALUES (?, ?, ?, ?, ?)'
  ).run(sessionId, role, content, step || null, metadata ? JSON.stringify(metadata) : null);
}

export function getMessages(sessionId, limit = 50) {
  return getDb().prepare(
    'SELECT * FROM messages WHERE session_id = ? ORDER BY created_at ASC LIMIT ?'
  ).all(sessionId, limit);
}

export function getRecentContext(sessionId, count = 10) {
  const rows = getDb().prepare(
    'SELECT role, content FROM messages WHERE session_id = ? ORDER BY created_at DESC LIMIT ?'
  ).all(sessionId, count);
  return rows.reverse();
}

export function getSessionMessages(sessionId) {
  return getDb().prepare(
    'SELECT role, content, step FROM messages WHERE session_id = ? ORDER BY created_at ASC'
  ).all(sessionId);
}

// --- Knowledge Base ---

export function addKBDocument(kbName, content, source, category, fileName) {
  const info = getDb().prepare(
    'INSERT INTO kb_documents (kb_name, content, source, category, file_name) VALUES (?, ?, ?, ?, ?)'
  ).run(kbName, content, source || '', category || '未分类', fileName || '');
  return info.lastInsertRowid;
}

export function getKBDocuments(kbName, category) {
  if (category && category !== '全部') {
    return getDb().prepare(
      'SELECT * FROM kb_documents WHERE kb_name = ? AND category = ? ORDER BY pinned DESC, created_at DESC'
    ).all(kbName, category);
  }
  return getDb().prepare(
    'SELECT * FROM kb_documents WHERE kb_name = ? ORDER BY pinned DESC, created_at DESC'
  ).all(kbName);
}

export function searchKBDocuments(kbName, keyword) {
  const keywords = keyword.split(/[\s,，。、;；]+/).filter(k => k.length > 1).slice(0, 5);
  if (keywords.length === 0) {
    return getDb().prepare(
      "SELECT * FROM kb_documents WHERE kb_name = ? ORDER BY pinned DESC, created_at DESC LIMIT 15"
    ).all(kbName);
  }
  const conditions = keywords.map(() => 'content LIKE ?').join(' OR ');
  const params = keywords.map(k => `%${k}%`);
  return getDb().prepare(
    `SELECT * FROM kb_documents WHERE kb_name = ? AND (${conditions}) ORDER BY pinned DESC, created_at DESC LIMIT 15`
  ).all(kbName, ...params);
}

export function getPinnedDocuments(kbName) {
  return getDb().prepare(
    'SELECT * FROM kb_documents WHERE kb_name = ? AND pinned = 1 ORDER BY created_at DESC'
  ).all(kbName);
}

export function togglePinDocument(id, pinned) {
  getDb().prepare('UPDATE kb_documents SET pinned = ? WHERE id = ?').run(pinned ? 1 : 0, id);
}

export function getKBStats() {
  return getDb().prepare(
    'SELECT kb_name, COUNT(*) as count FROM kb_documents GROUP BY kb_name'
  ).all();
}

export function getKBCategories(kbName) {
  return getDb().prepare(
    'SELECT category, COUNT(*) as count FROM kb_documents WHERE kb_name = ? GROUP BY category ORDER BY count DESC'
  ).all(kbName);
}

export function deleteKBDocument(id) {
  getDb().prepare('DELETE FROM kb_documents WHERE id = ?').run(id);
}

export function clearKBDocuments(kbName, category) {
  if (category && category !== '全部') {
    getDb().prepare('DELETE FROM kb_documents WHERE kb_name = ? AND category = ?').run(kbName, category);
  } else {
    getDb().prepare('DELETE FROM kb_documents WHERE kb_name = ?').run(kbName);
  }
}

export function getAllKBDocumentsForExport(kbName) {
  return getDb().prepare(
    'SELECT content, source, category, created_at FROM kb_documents WHERE kb_name = ? ORDER BY created_at ASC'
  ).all(kbName);
}
