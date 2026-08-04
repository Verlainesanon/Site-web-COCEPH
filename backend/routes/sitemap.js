// Sitemap genere a la volee : les pages statiques + les contenus publies.

const express = require('express');
const store = require('../db/store');

const router = express.Router();

const STATIC_PAGES = [
  { path: '/', priority: '1.0', changefreq: 'weekly' },
  { path: '/pages/about.html', priority: '0.8', changefreq: 'monthly' },
  { path: '/pages/impact.html', priority: '0.8', changefreq: 'monthly' },
  { path: '/pages/projects.html', priority: '0.9', changefreq: 'weekly' },
  { path: '/pages/news.html', priority: '0.9', changefreq: 'daily' },
  { path: '/pages/get-involved.html', priority: '0.7', changefreq: 'monthly' },
  { path: '/pages/donate.html', priority: '0.9', changefreq: 'monthly' },
  { path: '/pages/contact.html', priority: '0.6', changefreq: 'yearly' }
];

function baseUrl(req) {
  return (process.env.PUBLIC_SITE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
}

function urlEntry(loc, { lastmod, priority = '0.6', changefreq = 'monthly' } = {}) {
  return `  <url>
    <loc>${loc}</loc>${lastmod ? `\n    <lastmod>${new Date(lastmod).toISOString().slice(0, 10)}</lastmod>` : ''}
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>
  </url>`;
}

router.get('/sitemap.xml', async (req, res) => {
  try {
    const base = baseUrl(req);
    const entries = STATIC_PAGES.map((page) => urlEntry(base + page.path, page));

    const news = await store.listNews({ admin: false, limit: 100 });
    news.articles.forEach((article) => {
      entries.push(urlEntry(`${base}/pages/news.html?article=${encodeURIComponent(article.slug)}`, {
        lastmod: article.published_at,
        priority: '0.7',
        changefreq: 'monthly'
      }));
    });

    const projects = await store.listProjects({ admin: false, limit: 100 });
    projects.projects.forEach((project) => {
      entries.push(urlEntry(`${base}/pages/projects.html?project=${project.id}`, {
        lastmod: project.published_at,
        priority: '0.7',
        changefreq: 'monthly'
      }));
    });

    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join('\n')}
</urlset>`);
  } catch (err) {
    res.status(500).type('text/plain').send(err.message);
  }
});

module.exports = router;
