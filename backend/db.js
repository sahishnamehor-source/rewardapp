import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.resolve(__dirname, 'database.db');

// Enable verbose mode for debugging
const sqliteVerbose = sqlite3.verbose();

const db = new sqliteVerbose.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err);
  } else {
    console.log('Connected to SQLite database at:', dbPath);
  }
});

// Wrap DB methods in Promises
export const query = {
  run(sql, params = []) {
    return new Promise((resolve, reject) => {
      db.run(sql, params, function (err) {
        if (err) {
          console.error(`DB Run Error on [${sql}]:`, err);
          reject(err);
        } else {
          resolve({ lastID: this.lastID, changes: this.changes });
        }
      });
    });
  },
  get(sql, params = []) {
    return new Promise((resolve, reject) => {
      db.get(sql, params, (err, row) => {
        if (err) {
          console.error(`DB Get Error on [${sql}]:`, err);
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  },
  all(sql, params = []) {
    return new Promise((resolve, reject) => {
      db.all(sql, params, (err, rows) => {
        if (err) {
          console.error(`DB All Error on [${sql}]:`, err);
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  },
  exec(sql) {
    return new Promise((resolve, reject) => {
      db.exec(sql, (err) => {
        if (err) {
          console.error(`DB Exec Error on [${sql}]:`, err);
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }
};

// Transaction wrapper helper
export async function runTransaction(callback) {
  try {
    await query.run('BEGIN TRANSACTION');
    const result = await callback();
    await query.run('COMMIT');
    return result;
  } catch (err) {
    await query.run('ROLLBACK').catch(() => {});
    throw err;
  }
}

// Database schema initialization
export async function initDb() {
  // Enable foreign keys
  await query.run('PRAGMA foreign_keys = ON;');

  // Users Table
  await query.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      points INTEGER DEFAULT 0 CHECK(points >= 0),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Answers Table
  await query.exec(`
    CREATE TABLE IF NOT EXISTS answers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      question_title TEXT NOT NULL,
      content TEXT NOT NULL,
      upvotes INTEGER DEFAULT 0 CHECK(upvotes >= 0),
      downvotes INTEGER DEFAULT 0 CHECK(downvotes >= 0),
      points_contributed INTEGER DEFAULT 5,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // Transfers Table
  await query.exec(`
    CREATE TABLE IF NOT EXISTS transfers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_id INTEGER NOT NULL,
      recipient_id INTEGER NOT NULL,
      amount INTEGER NOT NULL CHECK(amount > 0),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (recipient_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // Transactions / Log Table
  await query.exec(`
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      type TEXT NOT NULL,
      points_changed INTEGER NOT NULL,
      reference_id INTEGER,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  console.log('Database tables successfully initialized.');
}
