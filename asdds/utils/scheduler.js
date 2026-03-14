const cron = require('node-cron');
const Asset = require('../models/Asset');
const { scanTarget } = require('../controllers/webScanner');
const { scanAndDetectDrifts } = require('../controllers/scanController');

function shouldRun(asset) {
  if (!asset.lastScanAt) return true;
  const diff = (Date.now() - new Date(asset.lastScanAt).getTime()) / 60000;
  return diff >= asset.scanIntervalMinutes;
}

async function runScheduledScans() {
  const assets = await Asset.find({ active: true });

  for (const asset of assets) {
    if (!shouldRun(asset)) continue;

    try {
      if (asset.type === 'domain' || asset.type === 'ip') {
        await scanTarget(asset.value);
      } else {
        await scanAndDetectDrifts();
      }

      asset.lastScanAt = new Date();
      await asset.save();
    } catch (err) {
      console.error(`Scheduler scan failed for ${asset.value}`, err.message);
    }
  }
}
function startScheduler() {
  // Runs every minute, but respects per-asset interval
  cron.schedule('* * * * *', runScheduledScans);
}

module.exports = { startScheduler };