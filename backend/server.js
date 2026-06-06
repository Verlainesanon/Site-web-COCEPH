const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');

// Routes
const contactRoutes = require('./routes/contact');
const projectsRoutes = require('./routes/projects');
const newsRoutes = require('./routes/news');
const donationsRoutes = require('./routes/donations');
const newsletterRoutes = require('./routes/newsletter');
const volunteerRoutes = require('./routes/volunteer');
const adminRoutes = require('./routes/admin');
const contentRoutes = require('./routes/content');
const settingsRoutes = require('./routes/settings');

// Init DB
const { initDB } = require('./db/database');

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3001;

// NOTE: HSTS headers (configured below) require HTTPS to function properly.
// For production deployment, use a reverse proxy (Nginx/Apache/Caddy) for TLS termination.
// The reverse proxy handles HTTPS certificates (Let's Encrypt, etc.) and forwards to this server.

// Middleware
const helmet = require('helmet');

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://unpkg.com"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://unpkg.com"],
      imgSrc: ["'self'", "data:", "https://unpkg.com", "https://*.tile.openstreetmap.org"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'", "https:", "data:"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: [],
    },
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  },
  xFrameOptions: 'DENY',
  xContentTypeOptions: 'nosniff',
  xPoweredBy: false,
  referrerPolicy: 'strict-origin-when-cross-origin'
}));
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '').split(',').filter(Boolean);
app.use(cors({
  origin: allowedOrigins.length > 0 ? allowedOrigins : false,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ limit: '2mb', extended: true }));

// Global Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { error: 'Too many requests, please try again later.' }
});
app.use('/api/', limiter);

// Strict Rate limiting for Admin Login
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5, // Limite à 5 tentatives
  message: { error: 'Trop de tentatives de connexion, veuillez réessayer plus tard.' }
});
app.use('/api/admin/login', loginLimiter);

// Serve static frontend files
app.use(express.static(path.join(__dirname, '../public')));

// API Routes
app.use('/api/contact', contactRoutes);
app.use('/api/projects', projectsRoutes);
app.use('/api/news', newsRoutes);
app.use('/api/donations', donationsRoutes);
app.use('/api/newsletter', newsletterRoutes);
app.use('/api/volunteer', volunteerRoutes);
app.use('/api/admin', adminRoutes);

app.use('/api/settings', settingsRoutes);
app.use('/api/content', contentRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'COCPEH API is running', version: '1.0.0' });
});

// Stats endpoint
app.get('/api/stats', (req, res) => {
  res.json({
    beneficiaries: 12500,
    activeProjects: 24,
    countries: 3,
    volunteers: 350,
    yearsActive: 12,
    partnerOrgs: 18
  });
});

// SPA fallback - serve index.html for all non-API routes
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, '../public/index.html'));
  }
});

// Init DB then start server
initDB();
app.listen(PORT, () => {
  console.log(`\n🌍 COCPEH Server running at http://localhost:${PORT}`);
  console.log(`📡 API available at http://localhost:${PORT}/api`);
  console.log(`🎨 Frontend served at http://localhost:${PORT}\n`);
});

module.exports = app;
