const Drift = require('../models/Drift');
const { URL } = require('url');
const http = require('http');
const https = require('https');
const fs = require('fs');
const { spawn, spawnSync } = require('child_process');
const axios = require('axios');
const config = require('../config/constants');
const ZapScan = require('../models/ZapScan');
const ScanRun = require('../models/ScanRun');
const { crawlWithPuppeteer } = require('../utils/puppeteerCrawler');
const { acquireLock, releaseLock } = require('../utils/lock');

function isLocalhostTarget(u) {
  try {
    const h = new URL(u).hostname;
    return ['localhost', '127.0.0.1', '::1'].includes(h);
  } catch (e) { return false; }
}

function sleep(ms){ return new Promise(r=>setTimeout(r, ms)); }

async function fetchUrl(url){
  try{
    const res = await fetch(url, { redirect: 'follow' });
    const text = await res.text();
    return { status: res.status, headers: Object.fromEntries(res.headers.entries()), body: text };
  }catch(e){
    return { error: e.message };
  }
}

function isWordPressBody(body){
  if (!body) return false;
  return /wp-content|wp-includes|wp-admin|content="WordPress|\?rest_route=\//i.test(body);
}

function commandExists(cmd, args){
  try {
    const res = spawnSync(cmd, args, { stdio: 'ignore' });
    return res.status === 0 || res.status === 1;
  } catch (e) {
    return false;
  }
}

function summarizeOutput(stdout, stderr, maxLines = 40){
  const combined = [stdout, stderr].filter(Boolean).join('\n');
  const lines = combined.split(/\r?\n/).filter(Boolean);
  return lines.slice(0, maxLines).join('\n');
}

function parseNmapOpenPorts(output){
  if (!output) return [];
  const lines = output.split(/\r?\n/);
  const openLines = lines.filter(l => /\bopen\b/i.test(l) && /\/(tcp|udp)\b/i.test(l));
  return openLines.map(l => l.trim()).filter(Boolean);
}

function runCommand(cmd, args, timeoutMs = 300000){
  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    const child = spawn(cmd, args, { shell: true });

    const timer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch (e) {}
    }, timeoutMs);

    child.stdout.on('data', (d) => { stdout += d.toString(); });
    child.stderr.on('data', (d) => { stderr += d.toString(); });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    });
  });
}

function getHostFromTarget(target){
  try {
    const u = new URL(target);
    return u.hostname;
  } catch (e) {
    return target;
  }
}

function extractLinks(base, html){
  const links = new Set();
  if (!html) return [];
  const hrefRegex = /href\s*=\s*"([^"]+)"/ig;
  let m;
  while((m = hrefRegex.exec(html))){
    try{
      const u = new URL(m[1], base).toString();
      links.add(u);
    }catch(e){ }
  }
  const srcRegex = /src\s*=\s*"([^"]+)"/ig;
  while((m = srcRegex.exec(html))){
    try{ const u = new URL(m[1], base).toString(); links.add(u);}catch(e){}
  }
  return Array.from(links);
}

function checkSecurityHeaders(headers){
  const problems = [];
  const h = headers || {};
  if(!h['content-security-policy']) problems.push('Missing Content-Security-Policy header');
  if(!h['x-frame-options'] && !h['frame-options']) problems.push('Missing X-Frame-Options header');
  if(!h['x-content-type-options']) problems.push('Missing X-Content-Type-Options header');
  if(!h['strict-transport-security']) problems.push('Missing Strict-Transport-Security header');
  if(!h['referrer-policy']) problems.push('Missing Referrer-Policy header');
  return problems;
}

async function passiveScan(url, res){
  const findings = [];
  const headerProblems = checkSecurityHeaders(res.headers);
  headerProblems.forEach(p=>{
    findings.push({
      changeType: 'vulnerability.passive.header',
      severity: 'medium',
      title: p,
      assetType: 'url',
      assetValue: url,
      description: p,
      evidence: { headers: res.headers }
    });
  });

  // cookie checks
  const setCookie = res.headers['set-cookie'] || res.headers['Set-Cookie'];
  if(setCookie){
    const cookies = Array.isArray(setCookie) ? setCookie : [setCookie];
    cookies.forEach(c => {
      if(!/HttpOnly/i.test(c)){
        findings.push({ changeType: 'vulnerability.passive.cookie', severity: 'high', title: 'Cookie missing HttpOnly', assetType: 'url', assetValue: url, description: 'Cookie does not have HttpOnly flag', evidence: c });
      }
      if(!/Secure/i.test(c)){
        findings.push({ changeType: 'vulnerability.passive.cookie', severity: 'high', title: 'Cookie missing Secure', assetType: 'url', assetValue: url, description: 'Cookie does not have Secure flag', evidence: c });
      }
    });
  }

  return findings;
}

async function activeXssTest(url){
  try{
    const vulnPayload = '"><script>alert(1)</script>';
    const u = new URL(url);
    // only test GET params
    if(!u.search) return [];
    const params = new URLSearchParams(u.search);
    for(const key of params.keys()){
      const original = params.get(key);
      params.set(key, original + vulnPayload);
      u.search = params.toString();
      const res = await fetchUrl(u.toString());
      if(res.body && res.body.includes(vulnPayload)){
        return [{ changeType: 'vulnerability.active.xss', severity: 'critical', title: 'Reflected XSS', assetType: 'url', assetValue: u.toString(), description: 'Reflected payload echoed in response', evidence: { payload: vulnPayload }}];
      }
      // restore
      params.set(key, original);
    }
    return [];
  }catch(e){ return []; }
}

async function crawlAndScan(startUrl, progressCallback){
  const toVisit = [startUrl];
  const visited = new Set();
  const findings = [];
  let wordpressDetected = false;
  while(toVisit.length){
    const url = toVisit.shift();
    if(visited.has(url)) continue;
    visited.add(url);
    progressCallback && progressCallback({ stage: 'crawl', url, visited: visited.size });
    const res = await fetchUrl(url);
    if(res.error) continue;
    if (!wordpressDetected && isWordPressBody(res.body)) wordpressDetected = true;
    // passive
    const pFindings = await passiveScan(url, res);
    findings.push(...pFindings);
    // active quick tests
    const aFindings = await activeXssTest(url);
    findings.push(...aFindings);
    // extract links and queue same-origin
    const links = extractLinks(url, res.body);
    try{
      const base = new URL(startUrl).origin;
      for(const l of links){
        try{
          if(new URL(l).origin === base && !visited.has(l)) toVisit.push(l);
        }catch(e){}
      }
    }catch(e){}
    // small delay to be polite
    await sleep(300);
  }
  return { findings, wordpressDetected };
}

exports.startWebScan = async (req, res) => {
  const target = req.body.target || 'http://localhost:3000/';

  const lockKey = `web:lock:${target}`;
  const lockValue = await acquireLock(lockKey, 30 * 60 * 1000);
  if (!lockValue) return res.status(409).json({ error: 'Scan already running for target' });

  // Safety: require explicit consent for external targets
  const isLocal = isLocalhostTarget(target);
  if (!isLocal && !req.body.consent) {
    return res.status(403).json({ error: 'Consent required to scan external targets. Please confirm you have permission.' });
  }

  // Log consent for external scans
  if (!isLocal && req.body.consent) {
    try {
      if (!fs.existsSync('logs')) fs.mkdirSync('logs', { recursive: true });
      const entry = `${new Date().toISOString()} ${req.ip || req.connection.remoteAddress} consented to scan ${target}\n`;
      fs.appendFileSync('logs/consent.log', entry);
    } catch (e) { /* non-fatal */ }
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders && res.flushHeaders();

  try{
    const send = (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);

    // create a ScanRun record to persist tool outputs
    const scanRun = await ScanRun.create({ target, startedBy: req.ip || req.connection.remoteAddress, status: 'started', tools: [] });

    // helper to persist tool results (summary + optional file)
    const persistTool = async (name, status, summary, rawOutput) => {
      try {
        const dir = path.join(process.cwd(), 'logs', 'scanruns', String(scanRun._id));
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        let outPath;
        if (rawOutput) {
          outPath = path.join(dir, `${name}.txt`);
          fs.writeFileSync(outPath, typeof rawOutput === 'string' ? rawOutput : JSON.stringify(rawOutput, null, 2));
        }
        // upsert tool entry
        await ScanRun.findByIdAndUpdate(scanRun._id, { $pull: { tools: { name } } });
        await ScanRun.findByIdAndUpdate(scanRun._id, { $push: { tools: { name, status, outputPath: outPath, summary, updatedAt: new Date() } } });
      } catch (e) {
        /* non-fatal */
      }
    };
    send({ status: 'started', target });

    let findings = [];
    let wordpressDetected = false;

    if (req.body && req.body.render) {
      // Use Puppeteer-rendered crawl
      const pagesRes = await crawlWithPuppeteer(target, { maxPages: config.SCANNER.MAX_PAGES, timeout: config.SCANNER.TIMEOUT_MS }, (p) => send({ stage: p.stage, url: p.url, visited: p.visited }));
      wordpressDetected = !!pagesRes.wordpressDetected;
      for (const pageRec of pagesRes.pages) {
        const pFindings = await passiveScan(pageRec.url, { headers: pageRec.headers, body: pageRec.body });
        findings.push(...pFindings);
        const aFindings = await activeXssTest(pageRec.url);
        findings.push(...aFindings);
      }
      await persistTool('crawler', 'complete', `Pages crawled: ${pagesRes.pages.length}`, pagesRes.pages);
    } else {
      const scanResult = await crawlAndScan(target, (p)=> send({ stage: p.stage, url: p.url, visited: p.visited }));
      findings = scanResult.findings || [];
      wordpressDetected = !!scanResult.wordpressDetected;
      await persistTool('crawler', 'complete', `Pages crawled: ${Array.from(new Set()).length}`, { summary: 'non-render crawl' });
    }

    // Optional Nmap scan (host-based)
    const targetHost = getHostFromTarget(target);
    if (commandExists('nmap', ['-V'])) {
      send({ stage: 'nmap', status: 'running' });
      const nmapRes = await runCommand('nmap', ['-sV', '-sC', '-O', '--open', '-T4', targetHost]);
      const openPorts = parseNmapOpenPorts(nmapRes.stdout);
      const summary = openPorts.length > 0 ? openPorts.join('\n') : summarizeOutput(nmapRes.stdout, nmapRes.stderr);
      if (summary) {
        findings.push({
          changeType: 'vulnerability.network.nmap',
          severity: 'medium',
          title: 'Nmap scan results',
          assetType: 'host',
          assetValue: targetHost,
          description: 'Nmap open ports and services',
          evidence: { output: summary, openPorts, exitCode: nmapRes.code }
        });
      }
      send({ stage: 'nmap', status: 'complete' });
      await persistTool('nmap', 'complete', summary, nmapRes.stdout + '\n' + nmapRes.stderr);
    } else {
      send({ stage: 'nmap', status: 'skipped', reason: 'nmap not installed' });
    }

    // Optional Nikto scan (subdirectory-aware via target URL)
    if (commandExists('nikto', ['-Version'])) {
      send({ stage: 'nikto', status: 'running' });
      const niktoRes = await runCommand('nikto', ['-host', target]);
      const summary = summarizeOutput(niktoRes.stdout, niktoRes.stderr);
      if (summary) {
        findings.push({
          changeType: 'vulnerability.web.nikto',
          severity: 'medium',
          title: 'Nikto scan findings',
          assetType: 'url',
          assetValue: target,
          description: 'Nikto web server scan results',
          evidence: { output: summary, exitCode: niktoRes.code }
        });
      }
      send({ stage: 'nikto', status: 'complete' });
      await persistTool('nikto', 'complete', summarizeOutput(niktoRes.stdout, niktoRes.stderr), niktoRes.stdout + '\n' + niktoRes.stderr);
    } else {
      send({ stage: 'nikto', status: 'skipped', reason: 'nikto not installed' });
    }

      // Optional Nuclei templates scan (fast DAST) - uses JSON output when available
      if (commandExists('nuclei', ['-version'])) {
        send({ stage: 'nuclei', status: 'running' });
        try {
          const nucRes = await runCommand('nuclei', ['-u', target, '-json']);
          const out = nucRes.stdout || '';
          const lines = out.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
          for (const l of lines) {
            try {
              const obj = JSON.parse(l);
              findings.push({
                changeType: 'vulnerability.web.nuclei',
                severity: String(obj.severity || obj.info && obj.info.severity || 'medium').toLowerCase(),
                title: obj.info && obj.info.name || obj.matched || 'Nuclei finding',
                assetType: 'url',
                assetValue: obj.host || target,
                description: obj.description || obj.info && obj.info.description || '',
                evidence: obj
              });
            } catch (e) {
              // ignore parse errors
            }
          }
          send({ stage: 'nuclei', status: 'complete', count: lines.length });
          await persistTool('nuclei', 'complete', `Matches: ${lines.length}`, lines.join('\n'));
        } catch (e) {
          send({ stage: 'nuclei', status: 'error', error: e.message });
            await persistTool('nuclei', 'error', e.message, e.stack || e.message);
        }
      } else {
        send({ stage: 'nuclei', status: 'skipped', reason: 'nuclei not installed' });
      }

    // Optional WPScan if WordPress detected
    if (wordpressDetected) {
      if (commandExists('wpscan', ['--version'])) {
        send({ stage: 'wpscan', status: 'running' });
        const wpRes = await runCommand('wpscan', ['--url', target, '--no-banner']);
        const summary = summarizeOutput(wpRes.stdout, wpRes.stderr);
        if (summary) {
          findings.push({
            changeType: 'vulnerability.web.wpscan',
            severity: 'medium',
            title: 'WPScan findings',
            assetType: 'url',
            assetValue: target,
            description: 'WordPress scan results',
            evidence: { output: summary, exitCode: wpRes.code }
          });
        }
        send({ stage: 'wpscan', status: 'complete' });
        await persistTool('wpscan', 'complete', summary, wpRes.stdout + '\n' + wpRes.stderr);
      } else {
        send({ stage: 'wpscan', status: 'skipped', reason: 'wpscan not installed' });
      }
    } else {
      send({ stage: 'wpscan', status: 'skipped', reason: 'WordPress not detected' });
      await persistTool('wpscan', 'skipped', 'WordPress not detected');
    }
    // Trigger OWASP ZAP active scan if enabled
    if (config.ZAP && config.ZAP.ENABLED) {
      send({ stage: 'zap', status: 'queued' });
      try {
        const zapDoc = await ZapScan.create({ target, status: 'starting' });
        (async () => {
          try {
            await ZapScan.findByIdAndUpdate(zapDoc._id, { status: 'spidering' });
            const zapBase = `http://${config.ZAP.HOST || process.env.ZAP_HOST || '127.0.0.1'}:${config.ZAP.PORT || process.env.ZAP_PORT || 8080}`;
            const apiKey = config.ZAP.API_KEY || process.env.ZAP_API_KEY || '';
            const zapApi = (pathname, params = {}) => {
              const qp = new URLSearchParams(params);
              if (apiKey) qp.set('apikey', apiKey);
              return `${zapBase}${pathname}?${qp.toString()}`;
            };

            const startSpider = async (t) => {
              const url = zapApi('/JSON/spider/action/scan/', { url: t });
              const r = await axios.get(url, { timeout: 5000 });
              return r.data.scan || r.data.scanId || null;
            };
            const spiderStatus = async (id) => {
              const url = zapApi('/JSON/spider/view/status/', { scanId: id });
              const r = await axios.get(url, { timeout: 5000 });
              return r.data.status || r.data || null;
            };
            const startActiveScan = async (t) => {
              const url = zapApi('/JSON/ascan/action/scan/', { url: t, recurse: true, inScopeOnly: false });
              const r = await axios.get(url, { timeout: 5000 });
              return r.data.scan || r.data.scanId || null;
            };
            const ascanStatus = async (id) => {
              const url = zapApi('/JSON/ascan/view/status/', { scanId: id });
              const r = await axios.get(url, { timeout: 5000 });
              return r.data.status || r.data || null;
            };
            const fetchHtmlReport = async (savePath) => {
              const url = zapApi('/OTHER/core/other/htmlreport/');
              const r = await axios.get(url, { responseType: 'arraybuffer', timeout: 20000 });
              fs.writeFileSync(savePath, r.data);
            };

            const spiderId = await startSpider(target);
            await ZapScan.findByIdAndUpdate(zapDoc._id, { spiderId });
            let s = '0';
            while (s !== '100') {
              try { s = await spiderStatus(spiderId); } catch (e) { s = '100'; }
              await ZapScan.findByIdAndUpdate(zapDoc._id, { spiderProgress: s });
              await new Promise(r => setTimeout(r, 2000));
            }

            await ZapScan.findByIdAndUpdate(zapDoc._id, { status: 'active' });
            const ascanId = await startActiveScan(target);
            await ZapScan.findByIdAndUpdate(zapDoc._id, { ascanId });
            let a = '0';
            while (a !== '100') {
              try { a = await ascanStatus(ascanId); } catch (e) { a = '100'; }
              await ZapScan.findByIdAndUpdate(zapDoc._id, { ascanProgress: a });
              await new Promise(r => setTimeout(r, 3000));
            }

            await ZapScan.findByIdAndUpdate(zapDoc._id, { status: 'reporting' });
            const reportDir = path.join(process.cwd(), 'logs');
            if (!fs.existsSync(reportDir)) fs.mkdirSync(reportDir, { recursive: true });
            const reportPath = path.join(reportDir, `zap-report-${zapDoc._id}.html`);
            try { await fetchHtmlReport(reportPath); await ZapScan.findByIdAndUpdate(zapDoc._id, { reportPath }); } catch (e) { await ZapScan.findByIdAndUpdate(zapDoc._id, { reportError: e.message }); }

            await ZapScan.findByIdAndUpdate(zapDoc._id, { status: 'done' });
            // Add a finding referencing the ZAP report
            findings.push({
              changeType: 'vulnerability.web.zap',
              severity: 'high',
              title: 'ZAP active scan completed',
              assetType: 'url',
              assetValue: target,
              description: 'OWASP ZAP scan completed. Review HTML report.',
              evidence: { reportPath }
            });
          } catch (e) {
            await ZapScan.findByIdAndUpdate(zapDoc._id, { status: 'error', error: e.message });
          }
        })();
      } catch (e) {
        send({ stage: 'zap', status: 'error', error: e.message });
        await persistTool('zap', 'error', e.message, e.stack || e.message);
      }
    } else {
      send({ stage: 'zap', status: 'skipped', reason: 'ZAP disabled in config' });
      await persistTool('zap', 'skipped', 'ZAP disabled in config');
    }
    // persist findings as drifts
    for(const f of findings){
      await Drift.create({ changeType: f.changeType || 'vulnerability', severity: f.severity || 'medium', assetType: f.assetType || 'url', assetValue: f.assetValue || '', description: f.description || '', evidence: f.evidence || {}, timestamp: new Date() });
    }
    // update scanRun with findings count and mark complete
    try { await ScanRun.findByIdAndUpdate(scanRun._id, { findingsCount: findings.length, status: 'done' }); } catch (e) { /* ignore */ }
    send({ status: 'complete', count: findings.length, wordpressDetected });
    res.end();
  }catch(err){
    res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
    res.end();
  }
  finally {
    try { await releaseLock(lockKey, lockValue); } catch (e) { /* ignore */ }
  }
};

exports.getLastReport = async (req, res) => {
  const findings = await Drift.find().sort({ timestamp: -1 }).limit(200);
  res.json({ count: findings.length, findings });
};

exports.exportReport = async (req, res) => {
  const findings = await Drift.find().sort({ timestamp: -1 });
  res.setHeader('Content-Disposition', 'attachment; filename=web-scan-report.json');
  res.json({ generatedAt: new Date(), findings });
};

// List persisted ScanRun records
exports.listRuns = async (req, res) => {
  const runs = await ScanRun.find().sort({ createdAt: -1 }).limit(50).lean();
  res.json(runs);
};

// Get a single ScanRun with tool outputs (summary only)
exports.getRun = async (req, res) => {
  const id = req.params.id;
  const run = await ScanRun.findById(id).lean();
  if (!run) return res.status(404).json({ error: 'not found' });
  res.json(run);
};

// Serve raw tool output file for a given run and tool name
exports.getRunTool = async (req, res) => {
  try {
    const { id, tool } = req.params;
    const run = await ScanRun.findById(id).lean();
    if (!run) return res.status(404).json({ error: 'run not found' });
    const entry = (run.tools || []).find(t => t.name === tool);
    if (!entry) return res.status(404).json({ error: 'tool not found for this run' });
    if (entry.outputPath && require('fs').existsSync(entry.outputPath)) {
      return res.sendFile(entry.outputPath);
    }
    return res.status(404).json({ error: 'output not available' });
  } catch (e) { return res.status(500).json({ error: e.message }); }
};
