const axios = require('axios');
const fs = require('fs');
const path = require('path');
const Redis = require('ioredis');
const ZapScan = require('../models/ZapScan');

// Simple ZAP integration controller with Redis locking and Mongo persistence
// Requires ZAP running with the API enabled. Configure via env vars:
// ZAP_HOST (default 127.0.0.1), ZAP_PORT (default 8080), ZAP_API_KEY (optional)
// REDIS_URL (optional) for distributed job locking

const ZAP_HOST = process.env.ZAP_HOST || '127.0.0.1';
const ZAP_PORT = process.env.ZAP_PORT || '8080';
const ZAP_API_KEY = process.env.ZAP_API_KEY || '';
const BASE_URL = `http://${ZAP_HOST}:${ZAP_PORT}`;

const REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
let redis;
try { redis = new Redis(REDIS_URL); } catch (e) { redis = null; }

function zapApi(pathname, params = {}) {
  const qp = new URLSearchParams(params);
  if (ZAP_API_KEY) qp.set('apikey', ZAP_API_KEY);
  return `${BASE_URL}${pathname}?${qp.toString()}`;
}

// Acquire a simple lock: prefer Redis, fall back to file-based lock
async function acquireLock(key, ttl = 30 * 60 * 1000) {
  const value = `${Date.now()}-${Math.random().toString(36).slice(2,8)}`;

  if (redis) {
    try {
      const ok = await redis.set(key, value, 'NX', 'PX', ttl);
      if (ok === 'OK') return value;
    } catch (e) {
      console.error('Redis lock failed, falling back to file lock:', e.message);
      try { redis.disconnect(); } catch (_) {}
      redis = null;
    }
  }

  // File-based lock fallback
  try {
    const lockDir = path.join(process.cwd(), 'locks');
    if (!fs.existsSync(lockDir)) fs.mkdirSync(lockDir, { recursive: true });
    const filePath = path.join(lockDir, encodeURIComponent(key) + '.lock');
    // Use exclusive flag to create file only if it doesn't exist
    fs.writeFileSync(filePath, value, { flag: 'wx' });
    return value;
  } catch (e) {
    return null;
  }
}

// Release lock: attempt Redis then file-based unlock
async function releaseLock(key, value) {
  if (redis) {
    const lua = `if redis.call("get",KEYS[1]) == ARGV[1] then return redis.call("del",KEYS[1]) else return 0 end`;
    try {
      const res = await redis.eval(lua, 1, key, value);
      return res === 1;
    } catch (e) {
      console.error('Redis release failed, attempting file unlock:', e.message);
      try { redis.disconnect(); } catch (_) {}
      redis = null;
    }
  }

  try {
    const filePath = path.join(process.cwd(), 'locks', encodeURIComponent(key) + '.lock');
    if (!fs.existsSync(filePath)) return false;
    const cur = fs.readFileSync(filePath, 'utf8');
    if (cur === value) {
      fs.unlinkSync(filePath);
      return true;
    }
    return false;
  } catch (e) {
    return false;
  }
}

async function startSpider(target) {
  const url = zapApi('/JSON/spider/action/scan/', { url: target });
  const res = await axios.get(url, { timeout: 5000 });
  return res.data.scan || res.data.scanId || null;
}

async function spiderStatus(scanId) {
  const url = zapApi('/JSON/spider/view/status/', { scanId });
  const res = await axios.get(url, { timeout: 5000 });
  return res.data.status || res.data || null;
}

async function startActiveScan(target) {
  const url = zapApi('/JSON/ascan/action/scan/', { url: target, recurse: true, inScopeOnly: false });
  const res = await axios.get(url, { timeout: 5000 });
  return res.data.scan || res.data.scanId || null;
}

async function ascanStatus(scanId) {
  const url = zapApi('/JSON/ascan/view/status/', { scanId });
  const res = await axios.get(url, { timeout: 5000 });
  return res.data.status || res.data || null;
}

async function fetchHtmlReport(savePath) {
  const url = zapApi('/OTHER/core/other/htmlreport/');
  const res = await axios.get(url, { responseType: 'arraybuffer', timeout: 20000 });
  fs.writeFileSync(savePath, res.data);
}

// Start a background ZAP scan: spider -> active scan. Returns a scanId we track.
exports.startScan = async (req, res) => {
  try {
    const { target } = req.body;
    if (!target) return res.status(400).json({ error: 'target required' });

    const lockKey = `zap:lock:${target}`;
    const lockValue = await acquireLock(lockKey, 30 * 60 * 1000);
    if (!lockValue) {
      return res.status(409).json({ error: 'Scan already running for target' });
    }

    // Persist scan record
    const scanDoc = await ZapScan.create({ target, status: 'starting', lockKey, lockValue });

    // Run in background and update DB for progress
    (async () => {
      try {
        await ZapScan.findByIdAndUpdate(scanDoc._id, { status: 'spidering' });
        const spiderId = await startSpider(target);
        await ZapScan.findByIdAndUpdate(scanDoc._id, { spiderId });

        // poll spider
        let s = '0';
        while (s !== '100') {
          try { s = await spiderStatus(spiderId); } catch (e) { s = '100'; }
          await ZapScan.findByIdAndUpdate(scanDoc._id, { spiderProgress: s });
          await new Promise(r => setTimeout(r, 2000));
        }

        await ZapScan.findByIdAndUpdate(scanDoc._id, { status: 'active' });
        const ascanId = await startActiveScan(target);
        await ZapScan.findByIdAndUpdate(scanDoc._id, { ascanId });

        let a = '0';
        while (a !== '100') {
          try { a = await ascanStatus(ascanId); } catch (e) { a = '100'; }
          await ZapScan.findByIdAndUpdate(scanDoc._id, { ascanProgress: a });
          await new Promise(r => setTimeout(r, 3000));
        }

        await ZapScan.findByIdAndUpdate(scanDoc._id, { status: 'reporting' });
        const reportDir = path.join(process.cwd(), 'logs');
        if (!fs.existsSync(reportDir)) fs.mkdirSync(reportDir, { recursive: true });
        const reportPath = path.join(reportDir, `zap-report-${scanDoc._id}.html`);
        try {
          await fetchHtmlReport(reportPath);
          await ZapScan.findByIdAndUpdate(scanDoc._id, { reportPath });
        } catch (e) {
          await ZapScan.findByIdAndUpdate(scanDoc._id, { reportError: e.message });
        }

        await ZapScan.findByIdAndUpdate(scanDoc._id, { status: 'done' });
      } catch (err) {
        await ZapScan.findByIdAndUpdate(scanDoc._id, { status: 'error', error: err.message });
      } finally {
        try { await releaseLock(lockKey, lockValue); } catch (e) { /* ignore */ }
      }
    })();

    res.json({ id: scanDoc._id, target });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

exports.getScan = async (req, res) => {
  const id = req.params.id;
  const rec = await ZapScan.findById(id).lean();
  if (!rec) return res.status(404).json({ error: 'not found' });
  res.json(rec);
};

exports.listScans = async (req, res) => {
  const list = await ZapScan.find().sort({ createdAt: -1 }).limit(200).lean();
  res.json(list);
};

exports.getReport = async (req, res) => {
  const id = req.params.id;
  const rec = await ZapScan.findById(id).lean();
  if (!rec) return res.status(404).json({ error: 'not found' });
  if (rec.reportPath && fs.existsSync(rec.reportPath)) return res.sendFile(rec.reportPath);
  if (rec.reportError) return res.status(500).json({ error: rec.reportError });
  return res.status(404).json({ error: 'report not ready' });
};

// Delete a persisted ZAP scan record (safe removal of metadata and optional report)
exports.deleteScan = async (req, res) => {
  try {
    const id = req.params.id;
    const rec = await ZapScan.findById(id);
    if (!rec) return res.status(404).json({ error: 'not found' });

    // attempt to remove associated report file if present
    if (rec.reportPath && fs.existsSync(rec.reportPath)) {
      try { fs.unlinkSync(rec.reportPath); } catch (e) { /* ignore */ }
    }

    await ZapScan.findByIdAndDelete(id);
    res.json({ deleted: id });
  } catch (err) { res.status(500).json({ error: err.message }); }
};
