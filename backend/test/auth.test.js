const test = require('node:test');
const assert = require('node:assert');
const crypto = require('node:crypto');
const path = require('node:path');
const os = require('node:os');

process.env.SQLITE_DB_PATH = path.join(os.tmpdir(), `cocpeh-auth-test-${Date.now()}.db`);
process.env.JWT_SECRET = 'test-secret-not-for-production';

const auth = require('../lib/auth');

test('un secret TOTP genere est en base32 et fait 20 caracteres', () => {
  const secret = auth.generateTotpSecret();
  assert.strictEqual(secret.length, 20);
  assert.match(secret, /^[A-Z2-7]+$/);
});

test('deux secrets TOTP consecutifs different', () => {
  assert.notStrictEqual(auth.generateTotpSecret(), auth.generateTotpSecret());
});

test("l'URI otpauth contient l'emetteur et le compte", () => {
  const uri = auth.totpUri('JBSWY3DPEHPK3PXP', 'marie@cocpeh.org');
  assert.match(uri, /^otpauth:\/\/totp\/COCPEH:/);
  assert.match(uri, /secret=JBSWY3DPEHPK3PXP/);
  assert.match(uri, /marie%40cocpeh\.org/);
});

test('un code TOTP calcule pour la periode courante est accepte', () => {
  const secret = auth.generateTotpSecret();
  const counter = Math.floor(Date.now() / 30000);

  // Recalcul independant du code attendu (RFC 6238).
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const char of secret) bits += alphabet.indexOf(char).toString(2).padStart(5, '0');
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  const buffer = Buffer.alloc(8);
  buffer.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', Buffer.from(bytes)).update(buffer).digest();
  const offset = hmac[hmac.length - 1] & 0xf;
  const binary = ((hmac[offset] & 0x7f) << 24) | ((hmac[offset + 1] & 0xff) << 16)
    | ((hmac[offset + 2] & 0xff) << 8) | (hmac[offset + 3] & 0xff);
  const code = String(binary % 1000000).padStart(6, '0');

  assert.strictEqual(auth.verifyTotp(secret, code), true);
});

test('un code TOTP faux est refuse', () => {
  assert.strictEqual(auth.verifyTotp(auth.generateTotpSecret(), '000000'), false);
});

test('un code TOTP vide est refuse', () => {
  assert.strictEqual(auth.verifyTotp(auth.generateTotpSecret(), ''), false);
});

test('dix codes de secours uniques sont generes', () => {
  const codes = auth.generateBackupCodes();
  assert.strictEqual(codes.length, 10);
  assert.strictEqual(new Set(codes).size, 10);
});

test("l'empreinte d'un code de secours ignore tirets, espaces et casse", () => {
  const [code] = auth.generateBackupCodes(1);
  assert.strictEqual(auth.hashBackupCode(code), auth.hashBackupCode(code.toLowerCase()));
  assert.strictEqual(auth.hashBackupCode(code), auth.hashBackupCode(code.replace(/-/g, ' ')));
});

test("l'empreinte d'un code de secours ne revele pas le code", () => {
  const [code] = auth.generateBackupCodes(1);
  const hash = auth.hashBackupCode(code);
  assert.strictEqual(hash.length, 64);
  assert.ok(!hash.includes(code.replace(/-/g, '')));
});

test('un mot de passe hache est verifiable et jamais stocke en clair', () => {
  const hash = auth.hashPassword('motdepasse-tres-long');
  assert.notStrictEqual(hash, 'motdepasse-tres-long');
  assert.strictEqual(auth.verifyPassword('motdepasse-tres-long', hash), true);
  assert.strictEqual(auth.verifyPassword('mauvais', hash), false);
});

test('le jeton admin embarque la version de session', () => {
  const jwt = require('jsonwebtoken');
  const token = auth.signAdminToken({ id: 7, username: 'marie', role: 'editor', token_version: 3 });
  const payload = jwt.verify(token, process.env.JWT_SECRET);
  assert.strictEqual(payload.tv, 3);
  assert.strictEqual(payload.role, 'editor');
});

test('le jeton admin ne contient jamais le mot de passe ni le secret 2FA', () => {
  const jwt = require('jsonwebtoken');
  const token = auth.signAdminToken({ id: 1, username: 'marie', role: 'owner', password: 'secret', mfa_secret: 'ABCDEF' });
  const payload = jwt.verify(token, process.env.JWT_SECRET);
  assert.strictEqual(payload.password, undefined);
  assert.strictEqual(payload.mfa_secret, undefined);
});
