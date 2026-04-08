const fs = require('node:fs');

const router = require('express').Router();

/* Start - Dynamic linking of multiple routes */
let routes = {};
fs.readdirSync(__dirname).forEach(function (file) {
  if (file != 'index.js') {
    const baseName = file.replace(/\.[^/.]+$/, '');
    routes[baseName] = require(__dirname + '/' + baseName);
  }
});
/* End - Dynamic linking of multiple routes */

/**** Keep this together *****/
routes.router = router;
module.exports = routes;
