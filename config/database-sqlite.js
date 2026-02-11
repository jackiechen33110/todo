const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// 创建或打开数据库
const dbPath = path.join(__dirname, '../task-center.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('SQLite连接失败:', err.message);
  } else {
    console.log('SQLite数据库连接成功');
    initDatabase();
  }
});

// 初始化数据库表
function initDatabase() {
  db.serialize(() => {
    // 用户表
    db.run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        name TEXT NOT NULL,
        email TEXT,
        role TEXT DEFAULT 'employee',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 任务表
    db.run(`
      CREATE TABLE IF NOT EXISTS tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT,
        assignee_id INTEGER NOT NULL,
        creator_id INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        priority TEXT NOT NULL DEFAULT 'P1',
        category TEXT,
        due_at DATETIME NOT NULL,
        estimated_hours REAL DEFAULT 0,
        actual_hours REAL DEFAULT 0,
        delay_count INTEGER DEFAULT 0,
        started_at DATETIME,
        completed_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        source_type TEXT,
        source_id INTEGER,
        FOREIGN KEY (assignee_id) REFERENCES users(id),
        FOREIGN KEY (creator_id) REFERENCES users(id)
      )
    `);

    // 任务日志表
    db.run(`
      CREATE TABLE IF NOT EXISTS task_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        task_id INTEGER NOT NULL,
        operator_id INTEGER NOT NULL,
        action TEXT NOT NULL,
        old_value TEXT,
        new_value TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (task_id) REFERENCES tasks(id),
        FOREIGN KEY (operator_id) REFERENCES users(id)
      )
    `);

    // 延期日志表
    db.run(`
      CREATE TABLE IF NOT EXISTS task_delay_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        task_id INTEGER NOT NULL,
        operator_id INTEGER NOT NULL,
        old_due_at DATETIME NOT NULL,
        new_due_at DATETIME NOT NULL,
        reason TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (task_id) REFERENCES tasks(id),
        FOREIGN KEY (operator_id) REFERENCES users(id)
      )
    `);

    // 通知表
    db.run(`
      CREATE TABLE IF NOT EXISTS notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        task_id INTEGER,
        type TEXT NOT NULL,
        content TEXT NOT NULL,
        is_read INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id),
        FOREIGN KEY (task_id) REFERENCES tasks(id)
      )
    `);

    // 打卡记录表
    db.run(`
      CREATE TABLE IF NOT EXISTS attendance_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        type TEXT NOT NULL,
        location_lat REAL,
        location_lng REAL,
        tasks_confirmed INTEGER DEFAULT 0,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
      )
    `);

    // 插入测试用户
    db.run(`
      INSERT OR IGNORE INTO users (id, username, password, name, email, role)
      VALUES 
        (1, 'admin', 'admin123', '管理员', 'admin@company.com', 'admin'),
        (2, 'employee1', 'employee123', '员工一', 'emp1@company.com', 'employee'),
        (3, 'employee2', 'employee123', '员工二', 'emp2@company.com', 'employee')
    `);

    console.log('数据库表初始化完成');
  });
}

// Promise包装器
const dbAsync = {
  all: (sql, params = []) => {
    return new Promise((resolve, reject) => {
      db.all(sql, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  },
  
  get: (sql, params = []) => {
    return new Promise((resolve, reject) => {
      db.get(sql, params, (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  },
  
  run: (sql, params = []) => {
    return new Promise((resolve, reject) => {
      db.run(sql, params, function(err) {
        if (err) reject(err);
        else resolve({ lastID: this.lastID, changes: this.changes });
      });
    });
  },
  
  execute: async (sql, params = []) => {
    const result = await dbAsync.run(sql, params);
    return [result, null];
  }
};

module.exports = dbAsync;
