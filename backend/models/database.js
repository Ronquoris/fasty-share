const Database = require('better-sqlite3');
const path = require('path');

// Create or open the SQLite database file
const dbPath = path.join(__dirname, '..', 'fastyshare.db');
const db = new Database(dbPath);

// Enable WAL mode for better concurrent performance
db.pragma('journal_mode = WAL');

// Create the Users table
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    peerId TEXT DEFAULT NULL,
    isOnline INTEGER DEFAULT 0,
    lastSeen TEXT DEFAULT (datetime('now')),
    createdAt TEXT DEFAULT (datetime('now'))
  )
`);

// Create the Transfer History table
db.exec(`
  CREATE TABLE IF NOT EXISTS transfer_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    senderId INTEGER NOT NULL,
    receiverId INTEGER NOT NULL,
    fileName TEXT NOT NULL,
    fileSize INTEGER NOT NULL,
    fileType TEXT NOT NULL,
    status TEXT DEFAULT 'pending',
    duration INTEGER DEFAULT 0,
    createdAt TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (senderId) REFERENCES users(id),
    FOREIGN KEY (receiverId) REFERENCES users(id)
  )
`);

console.log('✅ SQLite database initialized');

module.exports = db;
