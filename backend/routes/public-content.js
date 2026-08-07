// Lecture publique des entites editoriales : seules les fiches publiees sortent.

const express = require('express');
const store = require('../db/store');

const router = express.Router();

const PUBLIC_ENTITIES = {
  team: 'team',
  testimonials: 'testimonials',
  partners: 'partners',
  impact: 'impact',
  reports: 'reports',
  social: 'social_links'
};

Object.entries(PUBLIC_ENTITIES).forEach(([path, repoName]) => {
  router.get(`/${path}`, async (req, res) => {
    try {
      res.json(await store.repositories[repoName].list({ admin: false }));
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
});

module.exports = router;
