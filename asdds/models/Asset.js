const mongoose = require('mongoose');
const crypto = require('crypto');

const assetSchema = new mongoose.Schema({
  // 🔗 Company ownership (CRITICAL)
  companyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },

  // Asset classification
  type: {
    type: String,
    enum: ['domain', 'ip', 'port', 'cloud'],
    required: true
  },

  value: {
    type: String,
    required: true
  },

  // Baseline for drift detection
  baseline: {
    type: Boolean,
    default: true
  },

  // 🔐 Encrypted sensitive data (cloud assets)
  encryptedData: {
    type: String
  },

  // ⏱️ Scan scheduling
  scanIntervalMinutes: {
    type: Number,
    min: 1,
    max: 10,
    default: 10
  },

  lastScanAt: {
    type: Date
  },

  // 📊 Risk scoring
  riskScore: {
    type: Number,
    default: 0
  },

  // Enable / disable scanning
  active: {
    type: Boolean,
    default: true
  }

}, { timestamps: true });

/**
 * Encrypt sensitive cloud asset data before save
 */
assetSchema.pre('save', function (next) {
  if (this.type === 'cloud' && this.value) {
    const cipher = crypto.createCipher(
      'aes-256-cbc',
      process.env.JWT_SECRET
    );

    this.encryptedData =
      cipher.update(this.value, 'utf8', 'hex') +
      cipher.final('hex');
  }
  next();
});

module.exports = mongoose.model('Asset', assetSchema);