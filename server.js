'use strict';

const hof = require('hof');
const { imageTag } = require('./config');

let settings = require('./hof.settings');

settings = Object.assign({}, settings, {
  behaviours: settings.behaviours.map(require),
  routes: settings.routes.map(require)
});

const app = hof(settings);

app.use((req, res, next) => {
  res.locals.htmlLang = 'en';
  if (imageTag) {
    res.setHeader('X-Image-Tag', imageTag);
  }
  next();
});

module.exports = app;
