const axios = require('axios');
const url = require('url');

const scanSessions = {}; // id -> { target, status, urls, issues, startTime }

async function spider(baseUrl, maxPages = 50) {
  const visited = new Set();
  const toVisit = [baseUrl];
  const urls = [];

  while (toVisit.length > 0 && visited.size < maxPages) {
    const currentUrl = toVisit.shift();
    if (visited.has(currentUrl)) continue;
    visited.add(currentUrl);
    urls.push(currentUrl);

    try {
      const res = await axios.get(currentUrl, { timeout: 5000, maxRedirects: 2 });
      const html = res.data || '';
      // extract links
      const linkRegex = /href=["']([^"']+)["']/gi;
      let match;
      while ((match = linkRegex.exec(html)) && visited.size < maxPages) {
        const link = match[1];
        if (link.startsWith('http')) {
          const parsed = new url.URL(link);
          if (parsed.origin === new url.URL(baseUrl).origin) toVisit.push(link);
        } else if (link.startsWith('/')) {
          const baseObj = new url.URL(baseUrl);
          toVisit.push(`${baseObj.origin}${link}`);
        }
      }
    } catch (err) {
      // skip unreachable pages
    }
  }
  return Array.from(urls);
}

async function passiveCheck(currentUrl, response) {
  const issues = [];
  const html = response.data || '';
  const headers = response.headers || {};

  // Check for sensitive patterns in HTML
  if (/password|secret|api[_-]key|token|authorization/i.test(html.slice(0, 10000))) {
    issues.push({ type: 'SENSITIVE_DATA', severity: 'medium', message: 'Possible sensitive keywords in response', url: currentUrl });
  }
  // Check for debug output
  if (/stacktrace|debug|error|exception/i.test(html.slice(0, 5000))) {
    issues.push({ type: 'DEBUG_OUTPUT', severity: 'low', message: 'Possible debug output in response', url: currentUrl });
  }
  // Check security headers
  if (!headers['x-content-type-options']) {
    issues.push({ type: 'MISSING_HEADER', severity: 'low', message: 'Missing X-Content-Type-Options header', url: currentUrl });
  }
  if (!headers['x-frame-options']) {
    issues.push({ type: 'MISSING_HEADER', severity: 'low', message: 'Missing X-Frame-Options header', url: currentUrl });
  }
  if (!headers['strict-transport-security'] && currentUrl.startsWith('https')) {
    issues.push({ type: 'MISSING_HEADER', severity: 'medium', message: 'Missing HSTS header', url: currentUrl });
  }
  // Check for reflected parameters (potential XSS)
  const urlObj = new url.URL(currentUrl);
  for (const [key, val] of urlObj.searchParams.entries()) {
    if (html.includes(val)) {
      issues.push({ type: 'REFLECTED_PARAM', severity: 'medium', message: `Parameter ${key} reflected in response (XSS risk)`, url: currentUrl });
    }
  }
  return issues;
}

async function activeCheck(baseUrl) {
  const issues = [];
  const testPayloads = {
    'sql': ["' OR '1'='1", "1' UNION SELECT NULL--", "admin' --"],
    'xss': ["<script>alert(1)</script>", "javascript:alert(1)", "'\"><script>alert(1)</script>"],
    'path': ["../../../etc/passwd", "..\\..\\..\\windows\\win.ini"]
  };

  for (const [type, payloads] of Object.entries(testPayloads)) {
    for (const payload of payloads) {
      try {
        const testUrl = `${baseUrl}?test=${encodeURIComponent(payload)}`;
        const res = await axios.get(testUrl, { timeout: 3000 });
        const html = res.data || '';
        // Check if payload echoed back (naive detection)
        if (html.includes(payload) || html.includes(encodeURIComponent(payload))) {
          issues.push({ type: type.toUpperCase(), severity: 'high', message: `Potential ${type} injection vulnerability detected`, url: testUrl });
        }
      } catch (err) {
        // ignore
      }
    }
  }
  return issues;
}

exports.startScan = async (req, res) => {
  const { target } = req.body;
  if (!target) return res.status(400).json({ error: 'target required' });
  
  const id = `${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
  scanSessions[id] = { target, status: 'starting', urls: [], issues: [], startTime: Date.now() };

  // Run scan in background
  (async () => {
    try {
      scanSessions[id].status = 'spidering';
      const urls = await spider(target, 30);
      scanSessions[id].urls = urls;
      scanSessions[id].status = 'passive_scanning';

      let passiveIssues = [];
      for (const u of urls.slice(0, 10)) {
        try {
          const res = await axios.get(u, { timeout: 5000 });
          const issues = await passiveCheck(u, res);
          passiveIssues = passiveIssues.concat(issues);
        } catch (e) { }
      }
      scanSessions[id].issues = passiveIssues;
      scanSessions[id].status = 'active_scanning';

      const activeIssues = await activeCheck(target);
      scanSessions[id].issues = [...passiveIssues, ...activeIssues];
      scanSessions[id].status = 'done';
    } catch (err) {
      scanSessions[id].status = 'error';
      scanSessions[id].error = err.message;
    }
  })();

  res.json({ id, target });
};

exports.getScan = async (req, res) => {
  const rec = scanSessions[req.params.id];
  if (!rec) return res.status(404).json({ error: 'not found' });
  res.json(rec);
};

exports.listScans = async (req, res) => {
  res.json(scanSessions);
};

exports.getScanReport = async (req, res) => {
  const rec = scanSessions[req.params.id];
  if (!rec) return res.status(404).json({ error: 'not found' });
  const html = `<!DOCTYPE html><html><head><title>Scan Report</title><style>body{font-family:Arial;padding:16px}h1{color:#333}.issue{border:1px solid #ddd;padding:8px;margin:8px 0}.high{border-left:4px solid #e53e3e}.medium{border-left:4px solid #dd6b20}.low{border-left:4px solid #38a169}</style></head><body><h1>Scan Report: ${rec.target}</h1><p>Status: ${rec.status}</p><p>URLs scanned: ${rec.urls.length}</p><p>Issues found: ${rec.issues.length}</p><div>${rec.issues.map(i => `<div class="issue ${i.severity.toLowerCase()}"><strong>${i.type}</strong> (${i.severity})<br>${i.message}<br><small>${i.url}</small></div>`).join('')}</div></body></html>`;
  res.set('Content-Type', 'text/html');
  res.send(html);
};
