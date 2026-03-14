const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

class FirewallScanner {
  constructor() {
    this.isWindows = process.platform === 'win32';
  }

  async scanFirewall(progressCallback) {
    const emit = progressCallback || (() => {});
    const results = {
      timestamp: new Date(),
      platform: process.platform,
      firewallEnabled: false,
      activeRules: [],
      inboundRules: [],
      outboundRules: [],
      blockedPorts: [],
      recommendations: []
    };

    if (this.isWindows) {
      return await this.scanWindowsFirewall(emit);
    } else {
      return await this.scanLinuxFirewall(emit);
    }
  }

  async scanWindowsFirewall(emit) {
    const results = {
      timestamp: new Date(),
      platform: 'Windows',
      firewallEnabled: false,
      activeRules: [],
      inboundRules: [],
      outboundRules: [],
      blockedPorts: [],
      recommendations: []
    };

    try {
      emit({ type: 'info', message: 'Checking Windows Firewall status...' });

      // Check if firewall is enabled - this requires admin privileges
      try {
        const { stdout: fwStatus } = await execPromise('powershell -Command "Get-NetFirewallProfile | Select-Object Name, Enabled"');
        results.firewallEnabled = fwStatus.includes('True');
        emit({ type: results.firewallEnabled ? 'success' : 'warning', message: `Windows Firewall: ${results.firewallEnabled ? 'ENABLED' : 'DISABLED'}` });
      } catch (error) {
        emit({ type: 'warning', message: 'Could not check firewall status (requires admin privileges)' });
        results.firewallEnabled = null;
      }

      results.recommendations.push({
        severity: 'MEDIUM',
        title: 'Enable Windows Firewall',
        description: 'Windows Firewall provides important protection',
        action: 'Enable firewall in Windows Security settings'
      });

      emit({ type: 'success', message: 'Firewall scan complete' });

    } catch (error) {
      emit({ type: 'error', message: `Firewall scan error: ${error.message}` });
    }

    return results;
  }

  async scanLinuxFirewall(emit) {
    const results = {
      timestamp: new Date(),
      platform: 'Linux',
      firewallEnabled: false,
      activeRules: [],
      inboundRules: [],
      outboundRules: [],
      blockedPorts: [],
      recommendations: []
    };

    try {
      emit({ type: 'info', message: 'Checking UFW firewall status...' });

      // Check UFW status
      const { stdout: ufwStatus } = await execPromise('sudo ufw status');
      results.firewallEnabled = ufwStatus.includes('active');
      emit({ type: results.firewallEnabled ? 'success' : 'warning', message: `UFW Firewall: ${results.firewallEnabled ? 'ENABLED' : 'DISABLED'}` });

      // Get iptables rules
      emit({ type: 'info', message: 'Analyzing iptables rules...' });
      const { stdout: iptablesOutput } = await execPromise('sudo iptables -L -n');
      results.activeRules = this.parseIptablesRules(iptablesOutput);

      emit({ type: 'success', message: 'Firewall scan complete' });

    } catch (error) {
      emit({ type: 'error', message: `Firewall scan error: ${error.message}` });
    }

    return results;
  }

  parseFirewallRules(output) {
    const rules = [];
    const lines = output.split('\n');

    for (let i = 0; i < lines.length; i += 5) {
      const ruleName = lines[i]?.match(/Rule Name:\s*(.+)/)?.[1];
      const direction = lines[i + 1]?.match(/Direction:\s*(.+)/)?.[1];
      const action = lines[i + 2]?.match(/Action:\s*(.+)/)?.[1];
      const enabled = lines[i + 3]?.match(/Enabled:\s*(.+)/)?.[1];

      if (ruleName) {
        rules.push({ name: ruleName, direction, action, enabled });
      }
    }

    return rules;
  }

  parseIptablesRules(output) {
    const rules = [];
    const lines = output.split('\n');

    lines.forEach(line => {
      if (line.includes('ACCEPT') || line.includes('DROP')) {
        rules.push({
          rule: line.trim(),
          action: line.includes('ACCEPT') ? 'ALLOW' : 'BLOCK'
        });
      }
    });

    return rules;
  }
}

module.exports = new FirewallScanner();
