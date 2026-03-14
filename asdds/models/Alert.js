const mongoose = require('mongoose');

const alertSchema = new mongoose.Schema({
  type: { type: String, required: true },
  message: { type: String, required: true },
  severity: { type: String, enum: ['low', 'medium', 'high'], default: 'low' },
  data: { type: Object },
  status: { type: String, enum: ['open', 'acknowledged', 'dismissed'], default: 'open' },
  acknowledgedBy: { type: String },
  acknowledgedAt: { type: Date },
  dismissedAt: { type: Date },
  archived: { type: Boolean, default: false },
  archivedAt: { type: Date },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Alert', alertSchema);
