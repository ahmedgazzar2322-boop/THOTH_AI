'use strict';

// Proxy wrapper for us_evolution_engine.js
module.exports = require('./us_evolution_engine');

if (require.main === module) {
  module.exports.runDailyPostMarketEvolutionUS();
}
