const express = require('express');
const store = require('../db/store');

const router = express.Router();

// GET /api/projects - List published projects with filtering
router.get('/', async (req, res) => {
  try {
    const data = await store.listProjects({
      region: req.query.region,
      theme: req.query.theme,
      year: req.query.year,
      status: req.query.status,
      limit: req.query.limit,
      offset: req.query.offset
    });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/projects/:id - Single project
router.get('/:id', async (req, res) => {
  try {
    const project = await store.getProject(req.params.id);
    if (!project || project.publication_status !== 'published') {
      return res.status(404).json({ error: 'Project not found' });
    }
    res.json(project);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
