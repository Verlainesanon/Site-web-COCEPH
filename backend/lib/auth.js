const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const store = require('../db/store');

const ROLE_LEVELS = {
  viewer: 1,
  treasurer: 2,
  editor: 3,
  owner: 4,
  admin: 4
};

function getJwtSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET is required in production.');
  }
  return 'dev-only-change-me-before-deploy';
}

function sanitizeUser(user) {
  return {
    id: user.id,
    username: user.username,
    role: user.role || 'viewer',
    mfa_enabled: Boolean(user.mfa_enabled)
  };
}

function signAdminToken(user) {
  const payload = { ...sanitizeUser(user), tv: Number(user.token_version || 0) };
  return jwt.sign(payload, getJwtSecret(), { expiresIn: process.env.ADMIN_TOKEN_TTL || '8h' });
}

function verifyPassword(password, hash) {
  return bcrypt.compareSync(password || '', hash || '');
}

function hashPassword(password) {
  return bcrypt.hashSync(password, 12);
}

function base32Decode(secret) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = String(secret || '').replace(/=+$/g, '').replace(/\s+/g, '').toUpperCase();
  let bits = '';
  for (const char of clean) {
    const value = alphabet.indexOf(char);
    if (value === -1) continue;
    bits += value.toString(2).padStart(5, '0');
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(Number.parseInt(bits.slice(i, i + 8), 2));
  }
  return Buffer.from(bytes);
}

function totpCode(secret, counter) {
  const key = base32Decode(secret);
  const buffer = Buffer.alloc(8);
  buffer.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', key).update(buffer).digest();
  const offset = hmac[hmac.length - 1] & 0xf;
  const binary = ((hmac[offset] & 0x7f) << 24)
    | ((hmac[offset + 1] & 0xff) << 16)
    | ((hmac[offset + 2] & 0xff) << 8)
    | (hmac[offset + 3] & 0xff);
  return String(binary % 1000000).padStart(6, '0');
}

function timingSafeTextEqual(a, b) {
  const aBuffer = Buffer.from(String(a));
  const bBuffer = Buffer.from(String(b));
  if (aBuffer.length !== bBuffer.length) return false;
  return crypto.timingSafeEqual(aBuffer, bBuffer);
}

function verifyTotp(secret, token) {
  if (!secret || !token) return false;
  const counter = Math.floor(Date.now() / 30000);
  for (let drift = -1; drift <= 1; drift += 1) {
    if (timingSafeTextEqual(totpCode(secret, counter + drift), String(token).replace(/\s+/g, ''))) {
      return true;
    }
  }
  return false;
}

// --- Enrolement 2FA ---

function generateTotpSecret(length = 20) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bytes = crypto.randomBytes(length);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

function totpUri(secret, username, issuer = 'COCPEH') {
  return `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(username)}`
    + `?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

function generateBackupCodes(count = 10) {
  return Array.from({ length: count }, () => crypto.randomBytes(5).toString('hex').toUpperCase().match(/.{1,5}/g).join('-'));
}

function hashBackupCode(code) {
  return crypto.createHash('sha256').update(String(code).replace(/[\s-]/g, '').toUpperCase()).digest('hex');
}

async function authenticateToken(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'Admin authentication required.' });

    const payload = jwt.verify(token, getJwtSecret());
    const user = await store.getAdminUserById(payload.id);
    if (!user) return res.status(401).json({ error: 'Admin user not found.' });
    if (Number(user.token_version || 0) !== Number(payload.tv || 0)) {
      return res.status(401).json({ error: 'Session revoquee, reconnectez-vous.' });
    }

    req.user = sanitizeUser(user);
    return next();
  } catch (err) {
    // 401 (non-authentifie), pas 403 (interdit) : le front ne se deconnecte
    // et ne repropose l'ecran de connexion que sur 401. Un jeton expire
    // renvoye en 403 laissait l'utilisateur coince avec un jeton mort en
    // localStorage, sans jamais revoir le formulaire de connexion.
    return res.status(401).json({ error: 'Invalid or expired token.' });
  }
}

function requireRole(roles) {
  const allowed = Array.isArray(roles) ? roles : [roles];
  return (req, res, next) => {
    const userRole = req.user && req.user.role ? req.user.role : 'viewer';
    const userLevel = ROLE_LEVELS[userRole] || 0;
    const hasAccess = allowed.some((role) => userRole === role || userLevel >= (ROLE_LEVELS[role] || 999));
    if (!hasAccess) return res.status(403).json({ error: 'Insufficient admin role.' });
    return next();
  };
}

module.exports = {
  authenticateToken,
  requireRole,
  signAdminToken,
  verifyPassword,
  hashPassword,
  verifyTotp,
  sanitizeUser,
  generateTotpSecret,
  totpUri,
  generateBackupCodes,
  hashBackupCode
};
