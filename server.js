// Load environment variables from .env and module aliases
require('dotenv/config');
require('module-alias/register');

// Core modules
const cluster = require('node:cluster');
const http = require('node:http');
const os = require('node:os');

const ENV = require('@/config/env');

const { logger } = require('@/logger');

/**
 * Cluster Configuration
 * When ENV.CLUSTER.ENABLED is true, the application will run in cluster mode,
 * spawning worker processes equal to the number of CPU cores.
 * When false, the application runs as a single instance.
 */
const USE_CLUSTER = ENV.CLUSTER.ENABLED;

/**
 * Determines the number of available CPU cores on the system, or defaults to 3 if the number of CPUs cannot be determined.
 * This value is used to create a cluster of worker processes to run the application.
 */
let totalCPUs = os.cpus().length;

if (!totalCPUs) {
  totalCPUs = 3;
}

/**
 * Creates a cluster of worker processes based on the number of available CPUs.
 * In the primary process, workers are forked and managed.
 * In worker processes, the Express server is started.
 */
if (USE_CLUSTER && cluster.isPrimary) {
  logger.always(`Primary Server ${process.pid} is running`, {
    env: ENV.NODE_ENV,
    nodeVersion: process.version,
    totalCPUs,
  });

  // Fork workers based on CPU count
  for (let i = 0; i < totalCPUs; i++) {
    cluster.fork();
  }

  /**
   * Handles the event when a worker process dies.
   * When a worker process dies, this function will fork a new worker process
   * to replace the dead one, maintaining the cluster of worker processes.
   */
  cluster.on('exit', (worker, code, signal) => {
    logger.error(`Worker ${worker.process.pid} died`, {
      code,
      signal,
    });
    logger.info('Starting a new worker...');
    cluster.fork();
  });

  // Graceful shutdown for primary process
  function shutdownPrimary(signal) {
    logger.info(`Primary received ${signal}. Shutting down gracefully...`);

    // Disconnect all workers
    for (const id in cluster.workers) {
      cluster.workers[id].disconnect();
    }

    // Force shutdown if workers don't close in time
    setTimeout(() => {
      logger.error('Forcing primary shutdown');
      process.exit(1);
    }, 10000).unref();
  }

  // Handle all workers exited
  cluster.on('disconnect', () => {
    const activeWorkers = Object.keys(cluster.workers).length;
    if (activeWorkers === 0) {
      logger.info('All workers disconnected. Exiting primary process.');
      process.exit(0);
    }
  });

  process.on('SIGINT', () => shutdownPrimary('SIGINT'));
  process.on('SIGTERM', () => shutdownPrimary('SIGTERM'));
} else {
  // Worker process: Initialize and start the Express server
  const pool = require('@/config/db');
  const { app, validApiVersions } = require('@/app');

  // Determine port and start server
  const port = normalizePort(ENV.PORT);
  const server = http.createServer(app).listen(port);

  logger.always(`Worker ${process.pid} is up and running on port: ${port}`, {
    env: ENV.NODE_ENV,
    nodeVersion: process.version,
    apiVersions: validApiVersions.join(', '),
  });

  server.on('error', onError);

  // Graceful shutdown for worker process
  function shutdownWorker(signal) {
    logger.info(`Worker ${process.pid} received ${signal}. Shutting down gracefully...`);
    server.close(() => {
      logger.info(`Worker ${process.pid}: HTTP server closed`);
      // Close DB connections
      if (pool && typeof pool.end === 'function') {
        pool.end((err) => {
          if (err) logger.error(`Worker ${process.pid}: Error closing DB pool`, { error: err.message });
          else logger.info(`Worker ${process.pid}: DB pool closed`);
          process.exit(0);
        });
      } else {
        process.exit(0);
      }
    });

    // Force shutdown if not closed in time
    setTimeout(() => {
      logger.error(`Worker ${process.pid}: Forcing shutdown`);
      process.exit(1);
    }, 10000).unref();
  }

  process.on('SIGINT', () => shutdownWorker('SIGINT'));
  process.on('SIGTERM', () => shutdownWorker('SIGTERM'));

  // Normalize port function
  function normalizePort(val) {
    let port = parseInt(val, 10);
    if (isNaN(port)) {
      // Named pipe
      return val;
    }
    if (port >= 0) {
      // Port number
      return port;
    }
    return false;
  }

  // Error handling for server
  function onError(error) {
    if (error.syscall !== 'listen') {
      throw error;
    }
    let bind = typeof port === 'string' ? 'Pipe ' + port : 'Port ' + port;
    // Handle specific listen errors with friendly messages
    switch (error.code) {
      case 'EACCES':
        logger.error(`${bind} requires elevated privileges`, { error: error.code });
        process.exit(1);
        break;
      case 'EADDRINUSE':
        logger.error(`${bind} is already in use`, { error: error.code });
        process.exit(1);
        break;
      default:
        logger.error('Server error', { error: error.message, code: error.code });
        throw error;
    }
  }
}
