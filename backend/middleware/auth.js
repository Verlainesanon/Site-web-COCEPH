const { getDB } = require('../db/database');

const API_KEY = process.env.API_KEY || 'cocpeh-api-key-change-me';

const authMiddleware = (req, res, next) => {
  const key = req.headers['x-api-key'];
  if (!key) {
    return res.status(401).json({ error: 'API key required' });
  }
  if (key !== API_KEY) {
    return res.status(403).json({ error: 'Invalid API key' });
  }
  next();
};

const readOnlyAuth = (req, res, next) => {
  if (req.method !== 'GET') {
    const key = req.headers['x-api-key'];
    if (!key) return res.status(401).json({ error: 'API key required for write operations' });
    if (key !== API_KEY) return res.status(403).json({ error: 'Invalid API key' });
  }
  next();
};

const adminAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Admin token required' });
  }
  const token = authHeader.slice(7);
  try {
    const db = getDB();
    const admin = db.prepare('SELECT * FROM admins WHERE token = ? AND expires_at > datetime("now")').get(token);
    if (!admin) return res.status(401).json({ error: 'Invalid or expired token' });
    req.admin = admin;
    next();
  } catch (err) {
    return res.status(500).json({ error: 'Auth error' });
  }
};

module.exports = { authMiddleware, readOnlyAuth, adminAuth, API_KEY };