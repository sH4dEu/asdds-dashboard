const fs = require('fs');
const path = require('path');
let Redis;
let redis = null;

function initRedis() {
  if (redis) return redis;
  try {
    Redis = require('ioredis');
    const REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
    redis = new Redis(REDIS_URL);
    redis.on('error', (e) => {
      console.error('Redis error:', e && e.message);
      try { redis.disconnect(); } catch (_) {}
      redis = null;
    });
    return redis;
  } catch (e) {
    return null;
  }
}

async function acquireLock(key, ttl = 30 * 60 * 1000) {
  const value = `${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
  const r = initRedis();
  if (r) {
    try {
      const ok = await r.set(key, value, 'NX', 'PX', ttl);
      if (ok === 'OK') return value;
    } catch (e) {
      console.error('Redis lock failed, falling back to file lock:', e.message);
      try { r.disconnect(); } catch (_) {}
      redis = null;
    }
  }

  try {
    const lockDir = path.join(process.cwd(), 'locks');
    if (!fs.existsSync(lockDir)) fs.mkdirSync(lockDir, { recursive: true });
    const filePath = path.join(lockDir, encodeURIComponent(key) + '.lock');
    fs.writeFileSync(filePath, value, { flag: 'wx' });
    return value;
  } catch (e) {
    return null;
  }
}

async function releaseLock(key, value) {
  const r = initRedis();
  if (r) {
    const lua = `if redis.call("get",KEYS[1]) == ARGV[1] then return redis.call("del",KEYS[1]) else return 0 end`;
    try {
      const res = await r.eval(lua, 1, key, value);
      return res === 1;
    } catch (e) {
      console.error('Redis release failed, attempting file unlock:', e.message);
      try { r.disconnect(); } catch (_) {}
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

module.exports = { acquireLock, releaseLock };
