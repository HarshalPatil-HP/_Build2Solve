// Express app setup — separated from server.js so tests can import without starting a listener.

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const config = require('./config');
const mountRoutes = require('./routes');
const { errorHandler } = require('./middleware');
const { ApiError } = require('./utils');

const app = express();
// Enable only behind a trusted proxy which overwrites forwarded client IPs.
if (process.env.TRUST_PROXY_HOP === '1') app.set('trust proxy', 1);
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

app.use(helmet({
  contentSecurityPolicy: { directives: {
    imgSrc: ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com'],
  } },
}));

app.use(
  cors({
    origin: config.corsOrigins,
    credentials: true,
  })
);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use(morgan(config.isDev() ? 'dev' : ':method :status :response-time ms'));

mountRoutes(app);

// Serve browser navigation on the same origin. API errors must stay JSON.
if (config.isProd()) {
  const dist = config.frontendDist;
  app.use(express.static(dist, { index: false }));
  app.get(/^\/(?!api(?:\/|$))[^.]*$/i, (req, res) => {
    res.set('Cache-Control', 'no-cache');
    res.sendFile('index.html', { root: dist });
  });
}

// 404 catch-all
app.use((req, res, next) => {
  next(new ApiError(404, `Route not found: ${req.method} ${req.path}`));
});

// Global error handler — must be last
app.use(errorHandler);

module.exports = app;
