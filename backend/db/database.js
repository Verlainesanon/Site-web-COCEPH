const path = require('path');
const bcrypt = require('bcryptjs');
const Database = require('better-sqlite3');

const dbPath = process.env.SQLITE_DB_PATH || path.join(__dirname, 'data.db');
let db = null;

function getDB() {
  if (!db) {
    db = new Database(dbPath);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
  }
  return db;
}

function hasColumn(table, column) {
  return getDB().prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === column);
}

function ensureColumn(table, column, definition) {
  if (!hasColumn(table, column)) {
    getDB().exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function seedSetting(key, value) {
  getDB().prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)').run(key, String(value));
}

function initDB() {
  db = getDB();

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT DEFAULT 'owner',
      mfa_secret TEXT,
      mfa_enabled INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      last_login_at TEXT
    );

    CREATE TABLE IF NOT EXISTS news (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      title_en TEXT,
      title_ht TEXT,
      content TEXT NOT NULL,
      content_en TEXT,
      content_ht TEXT,
      slug TEXT UNIQUE,
      category TEXT DEFAULT 'General',
      excerpt TEXT,
      excerpt_en TEXT,
      excerpt_ht TEXT,
      image TEXT,
      image_url TEXT,
      author TEXT,
      status TEXT DEFAULT 'published',
      date TEXT NOT NULL,
      published_at TEXT,
      source_note TEXT,
      seo_title TEXT,
      seo_description TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      title_en TEXT,
      title_ht TEXT,
      description TEXT NOT NULL,
      description_en TEXT,
      description_ht TEXT,
      status TEXT DEFAULT 'active',
      publication_status TEXT DEFAULT 'published',
      date TEXT,
      published_at TEXT,
      department TEXT,
      city TEXT,
      theme TEXT DEFAULT 'General',
      year INTEGER,
      lat REAL,
      lng REAL,
      image TEXT,
      image_url TEXT,
      results TEXT,
      budget REAL,
      source_note TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS project_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      image_data TEXT,
      image_url TEXT,
      alt_text TEXT,
      sort_order INTEGER DEFAULT 0,
      FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS contacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT,
      subject TEXT,
      message TEXT NOT NULL,
      date TEXT NOT NULL,
      read INTEGER DEFAULT 0,
      status TEXT DEFAULT 'new',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS site_content (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key TEXT UNIQUE NOT NULL,
      page TEXT,
      content_fr TEXT,
      content_en TEXT,
      content_ht TEXT,
      image_data TEXT,
      image_url TEXT,
      status TEXT DEFAULT 'published',
      source_note TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );

    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      name TEXT,
      lang TEXT DEFAULT 'fr',
      status TEXT DEFAULT 'subscribed',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS volunteers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT,
      skills TEXT,
      availability TEXT,
      message TEXT,
      type TEXT DEFAULT 'volunteer',
      status TEXT DEFAULT 'new',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS donations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      donor_name TEXT,
      donor_email TEXT,
      amount REAL NOT NULL,
      currency TEXT DEFAULT 'USD',
      payment_method TEXT DEFAULT 'stripe',
      frequency TEXT DEFAULT 'once',
      status TEXT DEFAULT 'pending',
      provider TEXT,
      provider_session_id TEXT,
      provider_payment_id TEXT,
      checkout_url TEXT,
      receipt_url TEXT,
      metadata TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS donation_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      donation_id INTEGER,
      provider TEXT NOT NULL,
      event_type TEXT,
      event_id TEXT UNIQUE,
      payload TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(donation_id) REFERENCES donations(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS impact_stats (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key TEXT UNIQUE NOT NULL,
      label_fr TEXT NOT NULL,
      label_en TEXT,
      label_ht TEXT,
      value REAL NOT NULL DEFAULT 0,
      suffix TEXT,
      source_note TEXT,
      status TEXT DEFAULT 'draft',
      sort_order INTEGER DEFAULT 0,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS partners (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      logo_url TEXT,
      website_url TEXT,
      status TEXT DEFAULT 'draft',
      source_note TEXT,
      sort_order INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS team_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      role_fr TEXT,
      role_en TEXT,
      role_ht TEXT,
      bio_fr TEXT,
      bio_en TEXT,
      bio_ht TEXT,
      photo_url TEXT,
      linkedin_url TEXT,
      status TEXT DEFAULT 'draft',
      sort_order INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS testimonials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      author_name TEXT NOT NULL,
      author_context_fr TEXT,
      author_context_en TEXT,
      author_context_ht TEXT,
      quote_fr TEXT NOT NULL,
      quote_en TEXT,
      quote_ht TEXT,
      image_url TEXT,
      status TEXT DEFAULT 'draft',
      source_note TEXT,
      sort_order INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title_fr TEXT NOT NULL,
      title_en TEXT,
      title_ht TEXT,
      report_type TEXT,
      file_url TEXT,
      year INTEGER,
      status TEXT DEFAULT 'draft',
      source_note TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id INTEGER,
      actor_username TEXT,
      action TEXT NOT NULL,
      entity_type TEXT,
      entity_id TEXT,
      details TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS social_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      url TEXT NOT NULL,
      icon TEXT DEFAULT 'globe',
      status TEXT DEFAULT 'draft',
      sort_order INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS media_assets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT,
      url TEXT NOT NULL,
      mime_type TEXT,
      size_bytes INTEGER,
      alt_text TEXT,
      folder TEXT DEFAULT 'general',
      uploaded_by TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS mfa_backup_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      code_hash TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_news_status ON news(status);
    CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(publication_status);
    CREATE INDEX IF NOT EXISTS idx_donations_status ON donations(status);
  `);

  [
    ['users', 'mfa_secret', 'TEXT'],
    ['users', 'mfa_enabled', 'INTEGER DEFAULT 0'],
    ['users', 'created_at', 'TEXT'],
    ['users', 'last_login_at', 'TEXT'],
    ['users', 'token_version', 'INTEGER DEFAULT 0'],
    ['users', 'email', 'TEXT'],
    ['news', 'slug', 'TEXT'],
    ['news', 'category', "TEXT DEFAULT 'General'"],
    ['news', 'excerpt', 'TEXT'],
    ['news', 'excerpt_en', 'TEXT'],
    ['news', 'excerpt_ht', 'TEXT'],
    ['news', 'image_url', 'TEXT'],
    ['news', 'status', "TEXT DEFAULT 'published'"],
    ['news', 'published_at', 'TEXT'],
    ['news', 'source_note', 'TEXT'],
    ['news', 'seo_title', 'TEXT'],
    ['news', 'seo_description', 'TEXT'],
    ['news', 'created_at', 'TEXT'],
    ['news', 'updated_at', 'TEXT'],
    ['projects', 'publication_status', "TEXT DEFAULT 'published'"],
    ['projects', 'published_at', 'TEXT'],
    ['projects', 'theme', "TEXT DEFAULT 'General'"],
    ['projects', 'year', 'INTEGER'],
    ['projects', 'image_url', 'TEXT'],
    ['projects', 'results', 'TEXT'],
    ['projects', 'budget', 'REAL'],
    ['projects', 'source_note', 'TEXT'],
    ['projects', 'created_at', 'TEXT'],
    ['projects', 'updated_at', 'TEXT'],
    ['project_images', 'image_url', 'TEXT'],
    ['project_images', 'alt_text', 'TEXT'],
    ['project_images', 'sort_order', 'INTEGER DEFAULT 0'],
    ['contacts', 'phone', 'TEXT'],
    ['contacts', 'subject', 'TEXT'],
    ['contacts', 'status', "TEXT DEFAULT 'new'"],
    ['contacts', 'created_at', 'TEXT'],
    ['site_content', 'image_url', 'TEXT'],
    ['site_content', 'status', "TEXT DEFAULT 'published'"],
    ['site_content', 'source_note', 'TEXT'],
    ['site_content', 'created_at', 'TEXT'],
    ['site_content', 'updated_at', 'TEXT'],
    ['site_content', 'zone', 'TEXT'],
    ['site_content', 'sort_order', 'INTEGER DEFAULT 0'],
    ['site_content', 'block_type', "TEXT DEFAULT 'texte'"],
    ['site_content', 'niveau', 'TEXT']
  ].forEach(([table, column, definition]) => ensureColumn(table, column, definition));

  seedSetting('RATE_USD', '132.5');
  seedSetting('RATE_EUR', '144.2');
  seedSetting('SITE_NAME', 'COCPEH');
  seedSetting('CONTACT_EMAIL', 'cocpehorg@gmail.com');
  seedSetting('CONTACT_PHONE', '');
  seedSetting('ENABLE_STRIPE', process.env.STRIPE_SECRET_KEY ? 'true' : 'false');
  seedSetting('ENABLE_PAYPAL', process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_SECRET ? 'true' : 'false');

  if (process.env.ADMIN_USERNAME && process.env.ADMIN_PASSWORD) {
    if (process.env.ADMIN_PASSWORD.length < 12) {
      console.warn('ADMIN_PASSWORD is too short; skipping first admin creation.');
    } else {
      db.prepare(`
        INSERT INTO users (username, password, role, created_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(username) DO UPDATE SET password = excluded.password, role = excluded.role
      `).run(process.env.ADMIN_USERNAME, bcrypt.hashSync(process.env.ADMIN_PASSWORD, 12), 'owner', new Date().toISOString());
      console.log('Admin owner synced from ADMIN_USERNAME/ADMIN_PASSWORD.');
    }
  }

  const legacyUsers = db.prepare('SELECT id, username, password FROM users').all();
  legacyUsers.forEach((user) => {
    if (bcrypt.compareSync('admin123', user.password)) {
      db.prepare('UPDATE users SET password = ?, role = ? WHERE id = ?')
        .run(bcrypt.hashSync(cryptoRandomPassword(), 12), 'viewer', user.id);
      console.warn(`Legacy default password disabled for admin user "${user.username}".`);
    }
  });

  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get().count;
  if (userCount === 0) {
    console.warn('No admin user exists. Set ADMIN_USERNAME and ADMIN_PASSWORD to create the first owner.');
  }

  console.log(`SQLite fallback database ready at ${dbPath}`);
  return db;
}

function cryptoRandomPassword() {
  return require('crypto').randomBytes(32).toString('hex');
}

module.exports = { getDB, initDB };
