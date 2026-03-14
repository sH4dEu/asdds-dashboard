const mongoose = require('mongoose');

const toolSchema = new mongoose.Schema({
  name: String,
  status: { type: String, default: 'pending' },
  outputPath: String,
  summary: String,
  meta: mongoose.Schema.Types.Mixed,
  updatedAt: { type: Date, default: Date.now }
});

const scanRunSchema = new mongoose.Schema({
  target: String,
  startedBy: String,
  status: { type: String, default: 'started' },
  tools: [toolSchema],
  findingsCount: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('ScanRun', scanRunSchema);
