// Core modules
const fs = require('node:fs');
const path = require('node:path');

// Third-party modules
const cors = require('cors');
const express = require('express');
const helmet = require('helmet');
const morgan = require('morgan');

// Local configuration
const constants = require('./config/constants');
const { requestLogger, logger, LogLevel } = require('./logger');
const { rateLimiter } = require('./middleware');

// Initialize Express app
const app = express();

// Middleware: Body parsing
app.use(express.json({ limit: '50mb', extended: true }));
app.use(express.urlencoded({ limit: '100mb', parameterLimit: 10000000, extended: true }));

// Middleware: Security and logging
app.use(cors());
app.use(helmet());
app.use(morgan('dev'));
app.use(requestLogger);
app.use(rateLimiter);

// Middleware: Set custom response headers
app.use(function (req, res, next) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, PATCH, DELETE');
  res.setHeader('Access-Control-Allow-Headers', 'X-Requested-With,content-type');
  res.setHeader('Access-Control-Allow-Credentials', true);
  res.setHeader('Content-Security-Policy', 'frame-ancestors *');
  next();
});

// Static file routing
app.use(`/uploads`, express.static('uploads'));
app.use('/public', express.static('public'));

const validApiVersions = [];
// Load dynamic routes for each API version
(constants.apiVersions || []).forEach((apiVersion) => {
  const routesPath = path.join(__dirname, 'routes', apiVersion);

  if (fs.existsSync(routesPath)) {
    const routes = require(routesPath);
    Object.keys(routes).forEach((router) => {
      app.use(`/${apiVersion}/`, routes[router]);
    });

    validApiVersions.push(apiVersion);
  } else {
    logger.always(`⚠️  Routes folder for ${apiVersion} not found.`, { apiVersion }, LogLevel.WARN);
  }
});

// Expose valid API versions
constants.apiVersions = validApiVersions;

// API version validation middleware
app.use((req, res, next) => {
  const version = req.path.split('/')[1];
  if (version && !validApiVersions.includes(version) && !['public', 'uploads'].includes(version)) {
    return res.status(400).json({
      error: `Unsupported API version: ${version}`,
      supportedVersions: validApiVersions,
    });
  }
  next();
});

// Root route
validApiVersions.forEach((apiVersion) => {
  app.get(`/${apiVersion}`, async (req, res) => {
    res.send(`Welcome to API - ${apiVersion}`);
  });
});

// General root route
app.get(`/`, async (req, res) => {
  res.send(`Welcome to API - Available versions: ${validApiVersions.join(', ') || 'None'}`);
});

module.exports = { app, validApiVersions };
