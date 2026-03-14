const fs = require('fs');
const path = require('path');
const axios = require('axios');
const dns = require('dns').promises;
const Alert = require('../models/Alert');

async function sendEmailNotification(subject, content) {
  const sgKey = process.env.SENDGRID_API_KEY;
  const to = process.env.ALERT_EMAIL_TO;
  const from = process.env.ALERT_EMAIL_FROM;
  if (!sgKey || !to || !from) return;
  try {
    await axios.post('https://api.sendgrid.com/v3/mail/send', {
      personalizations: [{ to: [{ email: to }] }],
      from: { email: from },
      subject,
      content: [{ type: 'text/plain', value: content }]
    }, { headers: { Authorization: `Bearer ${sgKey}`, 'Content-Type': 'application/json' } });
  } catch (e) {
    console.error('SendGrid notify failed', e.message);
  }
}

async function sendSmsNotification(message) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM;
  const to = process.env.ALERT_SMS_TO;
  if (!sid || !token || !from || !to) return;
  try {
    const url = `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`;
    const params = new URLSearchParams();
    params.append('From', from);
    params.append('To', to);
    params.append('Body', message);
    await axios.post(url, params, { auth: { username: sid, password: token } });
  } catch (e) {
    console.error('Twilio notify failed', e.message);
  }
}

// Create an alert and optionally notify webhook/email/sms
exports.createAlert = async ({ type, message, severity = 'low', data = {} }) => {
  const alert = new Alert({ type, message, severity, data });
  await alert.save();

  // webhook
  const webhook = process.env.ALERT_WEBHOOK;
  if (webhook) {
    try { await axios.post(webhook, { type, message, severity, data, createdAt: alert.createdAt }); } catch (err) { console.error('Alert webhook failed:', err.message); }
  }
  // email
  await sendEmailNotification(`Alert: ${type}`, `${message}\n\nData: ${JSON.stringify(data || {})}`);
  // sms
  await sendSmsNotification(`${type}: ${message}`);

  return alert;
};

exports.createAlertHandler = async (req, res) => {
  try {
    const { type, message, severity, data } = req.body;
    const alert = await exports.createAlert({ type, message, severity, data });
    res.status(201).json(alert);
  } catch (err) { res.status(500).json({ error: err.message }); }
};

exports.listAlerts = async (req, res) => {
  const filter = {};
  // by default exclude archived unless requested
  if (req.query.archived && req.query.archived === '1') {
    // include archived
  } else {
    filter.archived = { $ne: true };
  }
  if (req.query.status) filter.status = req.query.status;
  const alerts = await Alert.find(filter).sort({ createdAt: -1 }).limit(500);
  res.json(alerts);
};

exports.ackAlert = async (req, res) => {
  try {
    const id = req.params.id;
    const by = req.body.by || req.ip || 'unknown';
    const alert = await Alert.findByIdAndUpdate(id, { status: 'acknowledged', acknowledgedBy: by, acknowledgedAt: new Date() }, { new: true });
    if (!alert) return res.status(404).json({ error: 'Not found' });
    res.json(alert);
  } catch (err) { res.status(500).json({ error: err.message }); }
};

exports.dismissAlert = async (req, res) => {
  try {
    const id = req.params.id;
    const alert = await Alert.findByIdAndUpdate(id, { status: 'dismissed', dismissedAt: new Date() }, { new: true });
    if (!alert) return res.status(404).json({ error: 'Not found' });
    res.json(alert);
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// Bulk actions: { action: 'ack'|'dismiss'|'archive', ids: [id...] }
exports.bulkAction = async (req, res) => {
  try {
    const { action, ids } = req.body;
    if (!action || !Array.isArray(ids) || ids.length === 0) return res.status(400).json({ error: 'action and ids required' });
    const ops = [];
    const now = new Date();
    if (action === 'ack') {
      for (const id of ids) ops.push(Alert.findByIdAndUpdate(id, { status: 'acknowledged', acknowledgedAt: now }, { new: true }));
    } else if (action === 'dismiss') {
      for (const id of ids) ops.push(Alert.findByIdAndUpdate(id, { status: 'dismissed', dismissedAt: now }, { new: true }));
    } else if (action === 'archive') {
      for (const id of ids) ops.push(Alert.findByIdAndUpdate(id, { archived: true, archivedAt: now }, { new: true }));
    } else {
      return res.status(400).json({ error: 'unknown action' });
    }
    const results = await Promise.all(ops);
    res.json({ updated: results.filter(Boolean).length, results });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// Detect simple anomalies in audit log: repeated 401s within last hour
exports.detectAttacks = async () => {
  try {
    const auditPath = path.join(process.cwd(), 'logs', 'audit.log');
    if (!fs.existsSync(auditPath)) return;
    const data = fs.readFileSync(auditPath, 'utf8');
    const lines = data.split(/\r?\n/).filter(Boolean);

    let recent401 = 0;
    for (let i = lines.length - 1; i >= 0; i--) {
      const line = lines[i];
      if (line.indexOf('401') !== -1 || /Unauthorized|Invalid credentials|Invalid OTP/.test(line)) {
        recent401++;
      }
      if (recent401 >= 50) break;
    }

    if (recent401 >= 10) {
      await exports.createAlert({ type: 'authentication_bruteforce', message: `Detected ${recent401} suspicious auth failures in audit.log`, severity: 'high', data: { recent401 } });
    } else if (recent401 >= 3) {
      await exports.createAlert({ type: 'authentication_failures', message: `Detected ${recent401} auth failures in audit.log`, severity: 'medium', data: { recent401 } });
    }
  } catch (err) { console.error('detectAttacks failed', err.message); }
};
exports.sendAlert = async ({ companyId, severity, title, description }) => {
  console.log(`
🚨 SECURITY ALERT 🚨
Company: ${companyId}
Severity: ${severity}
Issue: ${title}
Details: ${description}
  `);
};
