// Server entry point — connects to MongoDB Atlas, starts Express, handles graceful shutdown.

require('dotenv').config();

if (process.env.NODE_ENV === 'production') {
  const missing = ['MONGODB_URI', 'JWT_SECRET', 'CLOUDINARY_CLOUD_NAME',
    'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'].filter(name => !process.env[name]?.trim());
  if (missing.length) throw new Error('Missing configuration: ' + missing.join(', '));
  if (process.env.JWT_SECRET.trim().length < 32) throw new Error('Use a strong JWT_SECRET of at least 32 characters');
  require('node:fs').accessSync(require('node:path').join(require('./config').frontendDist, 'index.html'));
}

const app = require('./app');
const config = require('./config');
const connectDB = require('./config/db');

let server;

const startServer = async () => {
  await connectDB();

  server = app.listen(config.port, () => {
    console.log(`[server] ${config.nodeEnv} | port ${config.port} | health path /api/health`);
  });
};

startServer();

const shutdown = (signal) => {
  console.log(`\n${signal} received — shutting down gracefully…`);
  if (server) {
    server.close(() => {
      console.log('HTTP server closed.');
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (err) => {
  console.error('[UNHANDLED REJECTION]');
  if (server) {
    server.close(() => process.exit(1));
  } else {
    process.exit(1);
  }
});

process.on('uncaughtException', (err) => {
  console.error('[UNCAUGHT EXCEPTION]');
  process.exit(1);
});
