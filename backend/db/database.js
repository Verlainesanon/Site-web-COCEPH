const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const dbPath = path.join(__dirname, 'data.db');
let db = null;

function getDB() {
  if (!db) {
    db = new Database(dbPath);
    db.pragma('journal_mode = WAL');
  }
  return db;
}

function initDB() {
  db = getDB();

  // Création des tables
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT DEFAULT 'admin'
    );

    CREATE TABLE IF NOT EXISTS news (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      title_en TEXT, title_ht TEXT,
      content TEXT NOT NULL,
      content_en TEXT, content_ht TEXT,
      date TEXT NOT NULL,
      image TEXT,
      author TEXT
    );

    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL, title_en TEXT, title_ht TEXT,
      description TEXT NOT NULL, description_en TEXT, description_ht TEXT,
      status TEXT,
      date TEXT,
      department TEXT, city TEXT,
      lat REAL, lng REAL,
      image TEXT
    );

    CREATE TABLE IF NOT EXISTS project_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER,
      image_data TEXT
    );

    CREATE TABLE IF NOT EXISTS contacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      message TEXT NOT NULL,
      date TEXT NOT NULL,
      read INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS site_content (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key TEXT UNIQUE NOT NULL,
      page TEXT,
      content_fr TEXT, content_en TEXT, content_ht TEXT,
      image_data TEXT
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );
  `);

  // Setup default rates if empty
  const s = db.prepare('SELECT COUNT(*) as count FROM settings').get();
  if (s.count === 0) {
      db.prepare("INSERT INTO settings (key, value) VALUES ('RATE_USD', '132.5')").run();
      db.prepare("INSERT INTO settings (key, value) VALUES ('RATE_EUR', '144.2')").run();
  }

  // Insérer un admin par défaut si la table users est vide
  // Mot de passe: "admin123" haché avec bcrypt = $2a$10$Xn9A...
  const bcrypt = require('bcryptjs');
  const countStmt = db.prepare('SELECT COUNT(*) as count FROM users');
  const size = countStmt.get().count;

  if (size === 0) {
    const defaultPassword = bcrypt.hashSync('admin123', 10);
    const insertAdmin = db.prepare('INSERT INTO users (username, password) VALUES (?, ?)');
    insertAdmin.run('admin', defaultPassword);
    console.log('✅ Admin par défaut créé (username: admin, password: admin123)');
  }

  console.log('✅ Base de données SQLite initialisée avec succès (CMS Mode)');
  return db;
}

module.exports = { getDB, initDB };
