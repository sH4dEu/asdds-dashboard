const mongoose = require('mongoose');

const driftSchema = new mongoose.Schema({
  changeType: { type: String, required: true }, // 'addition', 'removal', 'modification', or vulnerability types
  assetType: String,
  assetValue: String,
  severity: { type: String, enum: ['low', 'medium', 'high', 'critical'], required: true },
  description: String,
  metadata: { type: mongoose.Schema.Types.Mixed },
  evidence: { type: mongoose.Schema.Types.Mixed },
  timestamp: { type: Date, default: Date.now },
  resolved: { type: Boolean, default: false }
});

module.exports = mongoose.model('Drift', driftSchema);
