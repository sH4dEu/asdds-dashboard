const Asset = require('../models/Asset');
const Drift = require('../models/Drift');
const Alert = require('../models/Alert');
const localSystemScanner = require('./localSystemScanner');
const vulnerabilityScanner = require('./vulnerabilityScanner');
const { URL } = require('url');
const { acquireLock, releaseLock } = require('../utils/lock');

exports.scanAndDetectDrifts = async (progressCallback = null, asset = null) => {
  const emit = progressCallback || (() => {});
  
  emit({ step: 'init', status: 'Initializing local system security scan...', percentage: 5 });
  
  const scanResults = {
    timestamp: new Date(),
    system: 'localhost',
    companyId: asset?.companyId || null,   // ✅ ADDED
    assetId: asset?._id || null,           // ✅ ADDED
    scan: {},
    recommendations: []
  };

  try {
    emit({ step: 'scan', status: 'Performing comprehensive local system scan...', percentage: 15 });

    scanResults.scan = await localSystemScanner.scanLocalSystem((progress) => {
      emit({ 
        step: progress.stage, 
        status: progress.status, 
        percentage: progress.percentage,
        detail: progress.detail,
        type: progress.type
      });
    });

    emit({ step: 'save', status: 'Saving scan results...', percentage: 90 });
    await saveScanResults(scanResults);

    emit({
      step: 'complete',
      status: '✅ Local system scan complete!',
      percentage: 100,
      detail: `Risk Score: ${scanResults.scan.riskScore}/100`
    });

  } catch (error) {
    console.error('Scan error:', error);
    emit({ step: 'error', status: 'Scan error: ' + error.message, percentage: 100, type: 'error' });
  }

  return scanResults;
};

async function saveScanResults(results) {
  const scan = results.scan;
  const companyId = results.companyId;
  const assetId = results.assetId;

  for (const port of scan.openPorts || []) {
    await new Drift({
      companyId,                     // ✅ ADDED
      assetId,                       // ✅ ADDED
      changeType: 'open_port',
      assetType: 'port',
      assetValue: `Port ${port.port} (${port.service})`,
      severity: 'medium',
      metadata: { port: port.port, service: port.service }
    }).save().catch(() => {});
  }

  for (const vuln of scan.vulnerabilities || []) {
    await new Drift({
      companyId,                     // ✅ ADDED
      assetId,                       // ✅ ADDED
      changeType: 'vulnerability',
      assetType: 'service',
      assetValue: `${vuln.service}`,
      severity: vuln.severity.toLowerCase(),
      metadata: {
        port: vuln.port,
        description: vuln.description,
        cves: vuln.cves
      }
    }).save().catch(() => {});
  }

  for (const vuln of scan.systemVulnerabilities || []) {
    await new Drift({
      companyId,                     // ✅ ADDED
      assetId,                       // ✅ ADDED
      changeType: 'system_vulnerability',
      assetType: 'system',
      assetValue: vuln.name,
      severity: vuln.severity.toLowerCase(),
      metadata: { description: vuln.description }
    }).save().catch(() => {});
  }

  for (const rec of scan.recommendations || []) {
    await new Drift({
      companyId,                     // ✅ ADDED
      assetId,                       // ✅ ADDED
      changeType: 'recommendation',
      assetType: 'recommendation',
      assetValue: rec.title,
      severity: String(rec.severity || 'medium').toLowerCase(),
      metadata: {
        description: rec.description,
        action: rec.action
      }
    }).save().catch(() => {});
  }

  const firewallVuln = (scan.systemVulnerabilities || []).find(v => /firewall/i.test(v.name || ''));
  const firewallStatus = firewallVuln ? 'Disabled' : 'Unknown';

  await new Drift({
    companyId,                       // ✅ ADDED
    assetId,                         // ✅ ADDED
    changeType: 'firewall_status',
    assetType: 'system',
    assetValue: firewallStatus,
    severity: firewallVuln ? 'high' : 'low',
    metadata: {
      description: firewallVuln?.description || 'Firewall status not detected'
    }
  }).save().catch(() => {});

  // 🚨 MINIMAL ALERT LOGIC (UPDATED SCALE)
if ((scan.riskScore || 0) >= 70) {
  await new Alert({
    companyId,
    assetId,
    severity: 'high',
    message: 'High risk detected during automated scan',
    source: 'scan_engine'
  }).save().catch(() => {});
}
}

function isLocalTarget(target) {
  try {
    const host = new URL(target).hostname;
    return ['localhost', '127.0.0.1', '::1'].includes(host);
  } catch {
    return ['localhost', '127.0.0.1', '::1'].includes(String(target || '').trim());
  }
}

exports.startScan = async (req, res) => {
  try {
    const lockKey = 'local:scan';
    const lockValue = await acquireLock(lockKey, 30 * 60 * 1000);
    if (!lockValue) return res.status(409).json({ error: 'Local scan already running' });

    try {
      await exports.scanAndDetectDrifts();
      res.json({ message: 'Local system scan complete' });
    } finally {
      await releaseLock(lockKey, lockValue).catch(() => {});
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.streamScan = async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  const emit = (data) => res.write(`data: ${JSON.stringify(data)}\n\n`);

  try {
    const target = String(req.body?.target || '').trim();

    if (target && !isLocalTarget(target)) {
      const lockKey = `vuln:lock:${target}`;
      const lockValue = await acquireLock(lockKey, 30 * 60 * 1000);
      if (!lockValue) return res.status(409).json({ error: 'Scan already running for target' });

      emit({ step: 'init', status: `Initializing scan for ${target}...`, percentage: 5 });

      const scanResults = await vulnerabilityScanner.scanTarget(target, () => {});
      await saveScanResults({
        scan: scanResults,
        companyId: null,
        assetId: null
      });

      emit({ step: 'complete', status: `✅ Scan complete for ${target}!`, percentage: 100 });
      res.end();
      await releaseLock(lockKey, lockValue).catch(() => {});
      return;
    }

    await exports.scanAndDetectDrifts(emit);
    res.end();
  } catch (error) {
    emit({ error: error.message });
    res.end();
  }
};