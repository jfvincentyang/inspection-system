const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'inspection.db');
const db = new Database(dbPath);

// 初始化数据库表
function initDB() {
  // 用户表
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      userid TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      role TEXT DEFAULT 'inspector',
      avatar TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 任务模板表
  db.exec(`
    CREATE TABLE IF NOT EXISTS task_templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      check_items TEXT NOT NULL,
      created_by INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 任务表
  db.exec(`
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      template_id INTEGER,
      title TEXT NOT NULL,
      description TEXT,
      assignee_id INTEGER,
      status TEXT DEFAULT 'pending',
      due_date DATETIME,
      created_by INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (template_id) REFERENCES task_templates(id),
      FOREIGN KEY (assignee_id) REFERENCES users(id)
    )
  `);

  // 巡查记录表
  db.exec(`
    CREATE TABLE IF NOT EXISTS inspection_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL,
      inspector_id INTEGER NOT NULL,
      results TEXT NOT NULL,
      photos TEXT,
      notes TEXT,
      location TEXT,
      submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (task_id) REFERENCES tasks(id),
      FOREIGN KEY (inspector_id) REFERENCES users(id)
    )
  `);

  // 报告表
  db.exec(`
    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL,
      record_id INTEGER NOT NULL,
      content TEXT,
      pdf_path TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (task_id) REFERENCES tasks(id),
      FOREIGN KEY (record_id) REFERENCES inspection_records(id)
    )
  `);

  console.log('✅ 数据库初始化完成');
}

module.exports = { db, initDB };