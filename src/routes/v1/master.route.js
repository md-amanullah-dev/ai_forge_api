const router = require('express').Router();

const MasterCtrl = require('@/controllers/master.controller');

/**
 * Retrieves a list of master data based on the provided slug.
 * @route GET /master/list/:slug
 * @group Master Data
 * @param {string} slug.path.required - The slug to filter the master data list
 * @returns {object} 200 - An array of master data items
 * @returns {object} 500 - Internal server error
 */
router.get('/master/list/:slug', MasterCtrl.getMasterListAsync);

module.exports = router;
