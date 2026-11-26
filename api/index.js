/**
 * Vercel Serverless Function Entrypoint
 * Forwards all incoming API and dynamic requests to the Express application
 */
const { app } = require('../server/index');

module.exports = app;
