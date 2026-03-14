const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

class LocalSystemScanner {
  constructor() {
    this.isWindows = process.platform === 'win32';
    this.vulnerableServices = {
      'telnet': { severity: 'CRITICAL', description: 'Unencrypted telnet service' },
      'ftp': { severity: 'HIGH', description: 'Unencrypted FTP service' },
      'http': { severity: 'MEDIUM', description: 'HTTP service without HTTPS' },
      'mysql': { severity: 'HIGH', description: 'MySQL exposed to network' },
      'postgresql': { severity: 'HIGH', description: 'PostgreSQL exposed to network' },
      'rdp': { severity: 'CRITICAL', description: 'RDP service exposed' },
      'smb': { severity: 'CRITICAL', description: 'SMB/Windows sharing enabled' },
      'ssh': { severity: 'MEDIUM', description: 'SSH enabled - ensure key-based auth' }
    };
  }

  async scanLocalSystem(progressCallback) {
    const emit = progressCallback || (() => {});

    const results = {
      timestamp: new Date(),
      systemInfo: {},
      openPorts: [],
      runningServices: [],
      vulnerabilities: [],
      systemVulnerabilities: [],
      recommendations: [],
      riskScore: 0
    };

    try {
      // Get system info
      emit({ stage: 'system', status: 'Gathering system information...', percentage: 10 });
      results.systemInfo = await this.getSystemInfo(emit);

      // Scan open ports
      emit({ stage: 'ports', status: 'Scanning local open ports...', percentage: 25 });
      results.openPorts = await this.getOpenPorts(emit);

      // Get running services
      emit({ stage: 'services', status: 'Detecting running services...', percentage: 40 });
      results.runningServices = await this.getRunningServices(emit);

      // Check for vulnerable services
      emit({ stage: 'vulns', status: 'Checking for vulnerable services...', percentage: 55 });
      results.vulnerabilities = this.checkVulnerableServices(results.openPorts, results.runningServices);

      // System vulnerabilities
      emit({ stage: 'system_vulns', status: 'Checking system vulnerabilities...', percentage: 70 });
      results.systemVulnerabilities = await this.checkSystemVulnerabilities(emit);

      // Generate recommendations
      emit({ stage: 'recommendations', status: 'Generating recommendations...', percentage: 85 });
      results.recommendations = this.generateRecommendations(results);

      // Calculate risk score
      results.riskScore = this.calculateRiskScore(results);

      emit({ stage: 'complete', status: '✅ Local system scan complete!', percentage: 100 });

    } catch (error) {
      emit({ stage: 'error', status: 'Scan error: ' + error.message, percentage: 100 });
      console.error('Scan error:', error);
    }

    return results;
  }

  async getSystemInfo(emit) {
    const info = {
      platform: process.platform,
      hostname: require('os').hostname(),
      arch: process.arch,
      cpus: require('os').cpus().length,
      totalMemory: (require('os').totalmem() / 1024 / 1024 / 1024).toFixed(2) + ' GB'
    };

    if (this.isWindows) {
      try {
        const { stdout } = await execPromise('wmic os get caption /value');
        const match = stdout.match(/Caption=(.+)/);
        if (match) info.osVersion = match[1].trim();
      } catch (e) {}
    } else {
      try {
        const { stdout } = await execPromise('uname -r');
        info.osVersion = stdout.trim();
      } catch (e) {}
    }

    emit({ detail: `System: ${info.hostname} (${info.osVersion || 'Unknown'})` });
    return info;
  }

  async getOpenPorts(emit) {
    const ports = [];

    try {
      if (this.isWindows) {
        const { stdout } = await execPromise('netstat -ano -p tcp | findstr LISTENING');
        const lines = stdout.split('\n');

        lines.forEach(line => {
          if (line.includes('LISTENING')) {
            const parts = line.trim().split(/\s+/);
            if (parts.length >= 2) {
              const address = parts[1];
              const portMatch = address.match(/:(\d+)$/);
              if (portMatch) {
                const port = parseInt(portMatch[1]);
                const pid = parts[4];
                ports.push({
                  port,
                  state: 'LISTENING',
                  pid,
                  service: this.getServiceName(port)
                });
              }
            }
          }
        });
      } else {
        const { stdout } = await execPromise('netstat -tlnp 2>/dev/null || ss -tlnp');
        const lines = stdout.split('\n');

        lines.forEach(line => {
          const match = line.match(/:(\d+)\s+.+LISTEN/);
          if (match) {
            const port = parseInt(match[1]);
            ports.push({
              port,
              state: 'LISTEN',
              service: this.getServiceName(port)
            });
          }
        });
      }
    } catch (error) {
      console.log('Error getting open ports:', error.message);
    }

    emit({ detail: `Found ${ports.length} open ports` });
    return ports;
  }

  async getRunningServices(emit) {
    const services = [];

    try {
      if (this.isWindows) {
        const { stdout } = await execPromise('tasklist /v');
        const lines = stdout.split('\n');

        lines.forEach(line => {
          if (line.trim()) {
            const parts = line.split(/\s+/);
            if (parts.length > 0) {
              const processName = parts[0];
              if (processName && !processName.includes('Image Name')) {
                services.push({
                  name: processName,
                  type: this.identifyService(processName)
                });
              }
            }
          }
        });
      } else {
        const { stdout } = await execPromise('ps aux | grep -E "(apache|nginx|mysql|postgres|ssh|ftp)"');
        const lines = stdout.split('\n');

        lines.forEach(line => {
          if (line.trim() && !line.includes('grep')) {
            const parts = line.split(/\s+/);
            if (parts.length > 10) {
              services.push({
                name: parts.slice(10).join(' '),
                type: this.identifyService(parts.slice(10).join(' '))
              });
            }
          }
        });
      }
    } catch (error) {
      console.log('Error getting services:', error.message);
    }

    emit({ detail: `Found ${services.length} running services` });
    return services;
  }

  checkVulnerableServices(ports, services) {
    const vulnerabilities = [];

    // Check open ports
    ports.forEach(p => {
      const service = this.getServiceName(p.port);
      const vuln = this.vulnerableServices[service.toLowerCase()];

      if (vuln) {
        vulnerabilities.push({
          port: p.port,
          service,
          severity: vuln.severity,
          description: vuln.description,
          cves: this.getCVEsForService(service)
        });
      }
    });

    // Check running services
    services.forEach(s => {
      const serviceType = s.type || s.name.toLowerCase();
      const vuln = this.vulnerableServices[serviceType];

      if (vuln && !vulnerabilities.find(v => v.service.toLowerCase() === serviceType)) {
        vulnerabilities.push({
          service: s.name,
          severity: vuln.severity,
          description: vuln.description,
          cves: this.getCVEsForService(s.name)
        });
      }
    });

    return vulnerabilities;
  }

  async checkSystemVulnerabilities(emit) {
    const vulns = [];

    if (this.isWindows) {
      // Check Windows-specific vulnerabilities
      try {
        // Check Windows Firewall status
        try {
          const { stdout: fwOutput } = await execPromise('powershell -Command "Get-NetFirewallProfile -PolicyStore ActiveStore | Select-Object Name,Enabled | ConvertTo-Json"');
          const fwProfiles = JSON.parse(fwOutput);
          const profiles = Array.isArray(fwProfiles) ? fwProfiles : [fwProfiles];
          const allEnabled = profiles.every(p => p.Enabled === true);
          if (!allEnabled) {
            const disabled = profiles.filter(p => p.Enabled !== true).map(p => p.Name).join(', ');
            vulns.push({
              name: 'Windows Firewall Disabled',
              severity: 'CRITICAL',
              description: `Windows Firewall is disabled on profile(s): ${disabled}`,
              recommendation: 'Enable Windows Firewall for all profiles in Windows Defender Firewall settings'
            });
          }
        } catch (fwE) {
          // Try alternative method
          try {
            const { stdout: altFw } = await execPromise('powershell -Command "Get-NetFirewallProfile | Select-Object Name,Enabled"');
            if (altFw.toLowerCase().includes('false')) {
              vulns.push({
                name: 'Windows Firewall Disabled',
                severity: 'CRITICAL',
                description: 'Windows Firewall is disabled on one or more profiles',
                recommendation: 'Enable Windows Firewall in Windows Security settings'
              });
            }
          } catch (e2) {}
        }

        // Check if UAC is enabled
        const { stdout } = await execPromise('reg query HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Policies\\System /v EnableLUA');
        if (!stdout.includes('0x1')) {
          vulns.push({
            name: 'UAC Disabled',
            severity: 'HIGH',
            description: 'User Account Control should be enabled for security',
            recommendation: 'Enable UAC in Windows settings'
          });
        }

        // Check Windows Defender
        try {
          await execPromise('Get-MpComputerStatus -ErrorAction Stop 2>$null || Get-MpPreference');
          // If it gets here, Defender is installed
        } catch (e) {
          vulns.push({
            name: 'No Antivirus',
            severity: 'CRITICAL',
            description: 'No antivirus protection detected',
            recommendation: 'Install and enable Windows Defender or third-party antivirus'
          });
        }
      } catch (error) {
        console.log('Error checking Windows vulns:', error.message);
      }
    } else {
      // Check Linux-specific vulnerabilities
      try {
        // Check if firewall is enabled
        const { stdout } = await execPromise('sudo ufw status 2>/dev/null || echo "disabled"');
        if (stdout.includes('inactive') || stdout.includes('disabled')) {
          vulns.push({
            name: 'Firewall Disabled',
            severity: 'HIGH',
            description: 'UFW firewall is not enabled',
            recommendation: 'Enable firewall: sudo ufw enable'
          });
        }
      } catch (error) {
        console.log('Error checking Linux vulns:', error.message);
      }
    }

    return vulns;
  }

  generateRecommendations(results) {
    const recs = [];

    // High-risk ports
    const criticalVulns = results.vulnerabilities.filter(v => v.severity === 'CRITICAL');
    if (criticalVulns.length > 0) {
      recs.push({
        severity: 'CRITICAL',
        title: 'Critical vulnerabilities detected',
        description: `${criticalVulns.length} critical services are exposed`,
        action: `Disable or restrict: ${criticalVulns.map(v => v.service).join(', ')}`
      });
    }

    // System vulnerabilities
    results.systemVulnerabilities.forEach(v => {
      recs.push({
        severity: v.severity,
        title: v.name,
        description: v.description,
        action: v.recommendation
      });
    });

    // General recommendations
    if (results.openPorts.length > 10) {
      recs.push({
        severity: 'MEDIUM',
        title: 'Too many open ports',
        description: `${results.openPorts.length} ports are listening`,
        action: 'Close unnecessary services to reduce attack surface'
      });
    }

    return recs;
  }

  calculateRiskScore(results) {
    let score = 0;
    
    // Critical vulnerabilities
    const critical = results.vulnerabilities.filter(v => v.severity === 'CRITICAL').length;
    const high = results.vulnerabilities.filter(v => v.severity === 'HIGH').length;
    const medium = results.vulnerabilities.filter(v => v.severity === 'MEDIUM').length;

    score = (critical * 25) + (high * 15) + (medium * 5);
    score += results.openPorts.length * 2;
    score += results.systemVulnerabilities.length * 10;

    return Math.min(100, score);
  }

  getServiceName(port) {
    const services = {
      20: 'FTP-DATA', 21: 'FTP', 22: 'SSH', 23: 'Telnet', 25: 'SMTP',
      53: 'DNS', 80: 'HTTP', 110: 'POP3', 143: 'IMAP', 443: 'HTTPS',
      445: 'SMB', 3306: 'MySQL', 3389: 'RDP', 5432: 'PostgreSQL',
      5900: 'VNC', 8080: 'HTTP-ALT', 8443: 'HTTPS-ALT'
    };
    return services[port] || 'Unknown';
  }

  identifyService(processName) {
    const name = processName.toLowerCase();
    if (name.includes('apache') || name.includes('httpd')) return 'HTTP';
    if (name.includes('nginx')) return 'HTTP';
    if (name.includes('mysql')) return 'MySQL';
    if (name.includes('postgres')) return 'PostgreSQL';
    if (name.includes('sshd') || name.includes('ssh')) return 'SSH';
    if (name.includes('ftp')) return 'FTP';
    if (name.includes('telnet')) return 'Telnet';
    if (name.includes('rdp') || name.includes('mstsc')) return 'RDP';
    if (name.includes('smb') || name.includes('samba')) return 'SMB';
    return null;
  }

  getCVEsForService(service) {
    const serviceName = service.toLowerCase();
    const cveMap = {
      'ssh': ['CVE-2022-20001', 'CVE-2023-35078'],
      'http': ['CVE-2021-41773', 'CVE-2021-42013'],
      'ftp': ['CVE-2020-13999'],
      'telnet': ['CVE-2007-5600'],
      'smb': ['CVE-2017-0144', 'CVE-2018-0147'],
      'rdp': ['CVE-2019-0708', 'CVE-2023-21889'],
      'mysql': ['CVE-2022-21898', 'CVE-2022-31670'],
      'postgresql': ['CVE-2022-1552']
    };
    return cveMap[serviceName] || [];
  }
}

module.exports = new LocalSystemScanner();
