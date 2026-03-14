const Asset = require('../models/Asset');
const net = require('net');
const dns = require('dns').promises;
const axios = require('axios');

async function probePort(host, port, timeout = 1000) {
  return new Promise(resolve => {
    const socket = new net.Socket();
    let done = false;
    socket.setTimeout(timeout);
    socket.once('connect', () => { done = true; socket.destroy(); resolve(true); });
    socket.once('timeout', () => { if (!done) { done = true; socket.destroy(); resolve(false); } });
    socket.once('error', () => { if (!done) { done = true; socket.destroy(); resolve(false); } });
    socket.connect(port, host);
  });
}

async function grabBanner(host, port, timeout = 1200) {
  return new Promise(resolve => {
    const socket = new net.Socket();
    let done = false;
    let collected = '';
    socket.setTimeout(timeout);
    socket.once('connect', () => {
      // try to read any immediate banner
    });
    socket.on('data', chunk => {
      collected += chunk.toString('utf8');
      if (collected.length > 512) {
        socket.destroy();
      }
    });
    socket.once('close', () => { if (!done) { done = true; resolve(collected.trim().slice(0,512)); } });
    socket.once('timeout', () => { if (!done) { done = true; socket.destroy(); resolve(collected.trim().slice(0,512)); } });
    socket.once('error', () => { if (!done) { done = true; socket.destroy(); resolve(''); } });
    socket.connect(port, host);
    // also end after small delay to flush banner for protocols that send immediately
    setTimeout(() => { try { socket.end(); } catch(e){} }, 400);
  });
}

async function enrichAsset(a, deep = false) {
  const out = a.toObject ? a.toObject() : a;
  const value = out.value || out.ip || out.hostname;
  if (!value) return out;
  try {
    // dns lookup
    try { out.dns = await dns.lookup(value); } catch (e) { out.dns = null; }

    const ports = [22,21,23,25,53,80,110,143,443,465,587,3306,5432,3389,8080,8443];
    // probe ports in parallel but limit concurrency
    const concurrency = 6;
    const open = [];
    for (let i = 0; i < ports.length; i += concurrency) {
      const slice = ports.slice(i, i + concurrency);
      const results = await Promise.all(slice.map(p => probePort(value, p, 800).then(ok => ({ p, ok }))));
      for (const r of results) if (r.ok) open.push(r.p);
    }
    out.openPorts = open;

    // banner grab for open ports (shallow)
    out.banners = {};
    for (const p of open.slice(0, 10)) {
      try { out.banners[p] = await grabBanner(value, p, 1200); } catch (e) { out.banners[p] = ''; }
    }

    // HTTP/S probes for server header and title
    out.http = [];
    for (const p of [80,8080,443,8443]) {
      if (!out.openPorts.includes(p)) continue;
      try {
        const proto = (p === 443 || p === 8443) ? 'https' : 'http';
        const url = `${proto}://${value}${(p===80||p===443)?'':`:${p}`}`;
        const res = await axios.get(url, { timeout: 2000, maxRedirects: 2 });
        const server = res.headers['server'] || '';
        const titleMatch = (res.data || '').toString().match(/<title>([^<]+)<\/title>/i);
        out.http.push({ url, status: res.status, server, title: titleMatch ? titleMatch[1] : '' });
      } catch (e) {
        // ignore
      }
    }

    // external IP enrichment via ipinfo if token provided
    const ipinfo = process.env.IPINFO_TOKEN;
    if (ipinfo && out.dns && out.dns.address) {
      try {
        const token = ipinfo.trim();
        const res = await axios.get(`https://ipinfo.io/${out.dns.address}/json?token=${token}`, { timeout: 2000 });
        out.ipinfo = res.data;
      } catch (e) { out.ipinfo = null; }
    }

    if (deep) {
      // optional deeper checks: reverse DNS, whois, etc. (placeholder)
      try { out.reverse = await dns.reverse(value).catch(()=>null); } catch(e){ out.reverse = null; }
    }
  } catch (err) { out._enrichErr = err.message; }
  return out;
}

exports.getAttackSurface = async (req, res) => {
  const assets = await Asset.find().select('-__v');
  const enrichMode = req.query.enrich || '0';
  if (enrichMode === '0') return res.json({ count: assets.length, assets });

  const deep = enrichMode === '2';
  const enriched = [];
  // perform enrichment sequentially to avoid network bursts; can be parallelized later
  for (const a of assets) {
    enriched.push(await enrichAsset(a, deep));
  }
  return res.json({ count: enriched.length, assets: enriched });
};
