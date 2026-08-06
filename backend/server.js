const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const contactRoutes = require('./routes/contact');
const projectsRoutes = require('./routes/projects');
const newsRoutes = require('./routes/news');
const donationsRoutes = require('./routes/donations');
const newsletterRoutes = require('./routes/newsletter');
const volunteerRoutes = require('./routes/volunteer');
const adminRoutes = require('./routes/admin');
const contentRoutes = require('./routes/content');
const settingsRoutes = require('./routes/settings');
const publicContentRoutes = require('./routes/public-content');
const sitemapRoutes = require('./routes/sitemap');
const store = require('./db/store');
const { initDB } = require('./db/database');

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3001;

const allowedOrigins = (process.env.ADMIN_ALLOWED_ORIGINS || process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

function corsOrigin(origin, callback) {
  if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
    return callback(null, true);
  }
  return callback(new Error('Origin not allowed by CORS.'));
}

// NOTE: HSTS headers requierent HTTPS pour fonctionner. En production, un
// reverse proxy (Nginx/Apache/Caddy) gere la terminaison TLS et transmet a ce serveur.
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", 'https://unpkg.com', 'https://cdn.jsdelivr.net'],
      // Helmet interdit les attributs onclick="..." par defaut (script-src-attr 'none'),
      // separement de scriptSrc. Le site utilise des onclick inline partout (boutons de
      // langue, fermeture de modales...) : sans cette ligne, ils sont tous silencieusement
      // bloques par le navigateur, sans erreur visible dans l'interface.
      scriptSrcAttr: ["'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://unpkg.com'],
      imgSrc: ["'self'", 'data:', 'blob:', 'https:', 'https://*.tile.openstreetmap.org', 'https://server.arcgisonline.com', 'https://*.tile.opentopomap.org'],
      connectSrc: ["'self'", 'https://*.supabase.co', 'https://api.stripe.com', 'https://api-m.paypal.com', 'https://api-m.sandbox.paypal.com', 'https://nominatim.openstreetmap.org', 'https://server.arcgisonline.com', 'https://*.tile.opentopomap.org'],
      fontSrc: ["'self'", 'https://unpkg.com', 'data:'],
      frameSrc: ["'self'", 'https://checkout.stripe.com', 'https://www.paypal.com', 'https://www.sandbox.paypal.com']
    }
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  },
  crossOriginEmbedderPolicy: false
}));
app.use(cors({
  origin: corsOrigin,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json({
  limit: '15mb',
  verify: (req, res, buf) => {
    if (req.originalUrl === '/api/donations/webhooks/stripe') req.rawBody = Buffer.from(buf);
  }
}));
app.use(express.urlencoded({ limit: '15mb', extended: true }));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.RATE_LIMIT_MAX || 120),
  message: { error: 'Too many requests, please try again later.' }
});
app.use('/api/', limiter);

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.LOGIN_RATE_LIMIT_MAX || 5),
  message: { error: 'Trop de tentatives de connexion, veuillez reessayer plus tard.' }
});
app.use('/api/admin/login', loginLimiter);

app.use(sitemapRoutes);

app.use(express.static(path.join(__dirname, '../public'), {
  extensions: ['html'],
  maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0
}));

app.use('/api/contact', contactRoutes);
app.use('/api/projects', projectsRoutes);
app.use('/api/news', newsRoutes);
app.use('/api/donations', donationsRoutes);
app.use('/api/newsletter', newsletterRoutes);
app.use('/api/volunteer', volunteerRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/content', contentRoutes);
app.use('/api', publicContentRoutes);

app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    message: 'COCPEH API is running',
    version: '2.0.0',
    dataSource: store.hasSupabase ? 'supabase' : 'sqlite-fallback'
  });
});

app.get('/api/stats', async (req, res) => {
  try {
    res.json(await store.publicStats());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Endpoint introuvable.' });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Server error.' });
});

initDB();

// N'ecoute que lance directement : les tests importent l'app et gerent leur propre port.
if (require.main === module) {
  // Rejoue la migration des zones de contenu a chaque demarrage : sans effet
  // si deja faite (upsertContent est idempotent), remet les zones en place
  // sur une base neuve (nouveau deploiement Render, bascule vers Supabase).
  const { migrer } = require('../tools/migrate-content-zones');
  migrer().catch((err) => console.warn('Migration des zones de contenu ignoree :', err.message));

  // Retire les projets d'exemple places par un ancien seed automatique
  // (voir tools/remove-seed-projects.js) -- ne touche a aucun projet reel.
  const { nettoyer } = require('../tools/remove-seed-projects');
  nettoyer().catch((err) => console.warn('Nettoyage des projets d\'exemple ignore :', err.message));

  app.listen(PORT, () => {
    console.log(`COCPEH server running at http://localhost:${PORT}`);
    console.log(`API available at http://localhost:${PORT}/api`);
    console.log(`Data source: ${store.hasSupabase ? 'Supabase' : 'SQLite fallback'}`);
  });
}

module.exports = app;
