const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const crypto = require('crypto');

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['admin', 'viewer'], default: 'viewer' },
  otpSecret: String,

  // 🔑 API key for company integration
  apiKey: {
    type: String,
    unique: true,
    index: true
  },
  apiKeyCreatedAt: {
    type: Date,
    default: Date.now
  }
});

/**
 * Hash password before save
 */
userSchema.pre('save', async function(next) {
  if (this.isModified('password')) {
    this.password = await bcrypt.hash(this.password, 10);
  }
  next();
});

/**
 * Generate API key for new user
 */
userSchema.methods.generateApiKey = function () {
  this.apiKey = crypto.randomBytes(32).toString('hex');
};

module.exports = mongoose.model('User', userSchema);