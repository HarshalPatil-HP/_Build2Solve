// Health-check route — GET /api/health (no auth required).

const { Router } = require('express');
const { getHealth } = require('../controllers/health.controller');

const router = Router();

router.get('/', getHealth);
// Keep liveness independent of the database during a temporary outage.
router.get('/ready', (req, res) => {
  const ready = require('mongoose').connection.readyState === 1;
  res.set('Cache-Control', 'no-store').status(ready ? 200 : 503).json({ ready });
});

module.exports = router;
