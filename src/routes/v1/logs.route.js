/**
 * @module LogsRoutes
 * @description Routes for log management operations.
 */

const router = require('express').Router();

const sysAuth = require('@/middleware');

const logsController = require('@/controllers/logs.controller');

// Protect all logs routes: allow user token or debug secret key
router.use('/logs', sysAuth.authenticateTokenOrSecretKey);

// Get all logs with pagination and filtering
router.get('/logs', logsController.getLogs);

// Get available log types
router.get('/logs/types', logsController.getLogTypes);

// Get logs by specific type with pagination and filtering
router.get('/logs/:type', logsController.getLogsByType);

// Clear all logs
router.delete('/logs', logsController.clearLogs);

// Clear logs of specific type
router.delete('/logs/:type', logsController.clearLogs);

module.exports = router;
