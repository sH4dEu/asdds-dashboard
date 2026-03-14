const Drift = require('../models/Drift');

exports.suggestFix = async (req, res) => {
  try {
    const drift = await Drift.findById(req.params.id);
    if (!drift) return res.status(404).json({ error: 'Drift not found' });

    let suggestion = '';
    const changeType = drift.changeType || '';
    const assetType = drift.assetType || '';
    const assetValue = drift.assetValue || '';

    // Suggestions based on type
    if (changeType.includes('vulnerability')) {
      suggestion = `🔧 Recommendation: Update or disable the vulnerable service: ${assetValue}. Check vendor security advisories for patches.`;
    } else if (changeType === 'open_port') {
      const portMatch = assetValue.match(/\d+/);
      if (portMatch) {
        suggestion = `🔧 Recommendation: Close this port via firewall rules or disable the service. Windows: Open Windows Defender Firewall → Inbound Rules → Block port ${portMatch[0]}. Linux: sudo ufw deny ${portMatch[0]}`;
      } else {
        suggestion = `🔧 Recommendation: Close this port if not needed or restrict access via firewall rules.`;
      }
    } else if (changeType === 'system_vulnerability') {
      if (assetValue.includes('UAC')) {
        suggestion = `🔧 Recommendation: Enable User Account Control (UAC) in Windows Settings → System → About → Advanced system settings → User Account Control Settings`;
      } else if (assetValue.includes('Antivirus') || assetValue.includes('Firewall')) {
        suggestion = `🔧 Recommendation: Install and enable Windows Defender or a third-party antivirus solution`;
      } else {
        suggestion = `🔧 Recommendation: Address this system security issue as soon as possible.`;
      }
    } else {
      suggestion = `🔧 Recommendation: Review and remediate this issue: ${assetValue}`;
    }

    res.json({ suggestion });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.approveDrift = async (req, res) => {
  try {
    const drift = await Drift.findByIdAndUpdate(req.params.id, { resolved: true }, { new: true });
    if (!drift) return res.status(404).json({ error: 'Drift not found' });
    res.json({ message: 'Drift approved and marked as resolved', drift });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.applyFix = async (req, res) => {
  try {
    const drift = await Drift.findById(req.params.id);
    if (!drift) return res.status(404).json({ error: 'Drift not found' });

    let message = '';

    if (drift.changeType === 'open_port') {
      message = `✅ Fix Applied: Port closure recommended. Please manually close the port using firewall settings or service configuration.`;
    } else if (drift.changeType.includes('vulnerability')) {
      message = `✅ Fix Initiated: Vulnerability remediation. Please update the affected service or apply security patches.`;
    } else if (drift.changeType === 'system_vulnerability') {
      message = `✅ Fix Suggested: Please apply the system security recommendation shown in the suggestion above.`;
    } else {
      message = `✅ Fix Note: Manual review and remediation required.`;
    }

    // Mark as processed
    await Drift.findByIdAndUpdate(req.params.id, { resolved: true });

    res.json({ 
      message,
      drift,
      status: 'Applied'
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

