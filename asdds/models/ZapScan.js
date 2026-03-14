const mongoose = require('mongoose');

const zapScanSchema = new mongoose.Schema({
  target: { type: String, required: true },
  status: { type: String, default: 'pending' },
  spiderId: String,
  spiderProgress: String,
  ascanId: String,
  ascanProgress: String,
  reportPath: String,
  reportError: String,
  error: String,
  lockKey: String,
  lockValue: String
}, { timestamps: true });

module.exports = mongoose.model('ZapScan', zapScanSchema);
