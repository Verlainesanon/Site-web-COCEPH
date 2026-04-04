const express = require('express');
const cors = require('cors');
const path = require('path');
const rateLimit = require('express-rate-limit');

// Routes
const contactRoutes = require('./routes/contact');
const projectsRoutes = require('./routes/projects');
const newsRoutes = require('./routes/news');
const donationsRoutes = require('./routes/donations');
const newsletterRoutes = require('./routes/newsletter');
const volunteerRoutes = require('./routes/volunteer');

// Init DB
const { initDB } = require('./db/database');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors({ origin: '*' }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { error: 'Too many requests, please try again later.' }
});
app.use('/api/', limiter);

// Serve static frontend files
app.use(express.static(path.join(__dirname, '../public')));

// API Routes
app.use('/api/contact', contactRoutes);
app.use('/api/projects', projectsRoutes);
app.use('/api/news', newsRoutes);
app.use('/api/donations', donationsRoutes);
app.use('/api/newsletter', newsletterRoutes);
app.use('/api/volunteer', volunteerRoutes);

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
