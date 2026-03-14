const fs = require('fs');
const path = require('path');

class LogAnalyzer {
  constructor() {
    this.attackPatterns = {
      bruteForce: /Failed password|Invalid user|Authentication failure/i,
      sqlInjection: /union.*select|select.*from|drop.*table|'; --/i,
      pathTraversal: /\.\.\//i,
      xss: /<script|javascript:|onerror=|onload=/i,
      suspiciousActivity: /404|403|401|500|502|503/i,
      portScan: /Connection refused|Timeout|No response/i,
      ddos: /SYN flood|ACK flood|UDP flood/i
    };

    this.threats = [];
  }

  async analyzeLogs(logPaths = [], progressCallback) {
    const emit = progressCallback || (() => {});
    const findings = {
      timestamp: new Date(),
      logsAnalyzed: 0,
      threatsDetected: [],
      suspiciousIPs: {},
      attackTypes: {},
      timeline: []
    };

    emit({ type: 'info', message: 'Starting log analysis...' });

    for (const logPath of logPaths) {
      try {
        emit({ type: 'info', message: `Analyzing ${path.basename(logPath)}...` });
        const threats = await this.analyzeSingleLog(logPath);
        findings.threatsDetected.push(...threats);
        findings.logsAnalyzed++;

        if (threats.length > 0) {
          emit({ type: 'warning', message: `Found ${threats.length} threats in ${path.basename(logPath)}` });
        }
      } catch (error) {
        emit({ type: 'error', message: `Error analyzing ${logPath}: ${error.message}` });
      }
    }

    // Aggregate findings
    findings.suspiciousIPs = this.aggregateIPs(findings.threatsDetected);
    findings.attackTypes = this.categorizeAttacks(findings.threatsDetected);

    emit({ type: 'success', message: `Analysis complete: ${findings.threatsDetected.length} threats found` });

    return findings;
  }

  async analyzeSingleLog(logPath) {
    const threats = [];

    try {
      const content = fs.readFileSync(logPath, 'utf-8');
      const lines = content.split('\n');

      for (const line of lines) {
        // Check against attack patterns
        for (const [patternName, pattern] of Object.entries(this.attackPatterns)) {
          if (pattern.test(line)) {
            threats.push({
              type: patternName,
              severity: this.getSeverity(patternName),
              line: line.substring(0, 200),
              timestamp: new Date(),
              source: logPath
            });
          }
        }
      }
    } catch (error) {
      console.error('Error reading log:', error);
    }

    return threats;
  }

  getSeverity(threatType) {
    const severities = {
      bruteForce: 'CRITICAL',
      sqlInjection: 'CRITICAL',
      pathTraversal: 'HIGH',
      xss: 'HIGH',
      suspiciousActivity: 'MEDIUM',
      portScan: 'MEDIUM',
      ddos: 'CRITICAL'
    };
    return severities[threatType] || 'MEDIUM';
  }

  aggregateIPs(threats) {
    const ips = {};

    threats.forEach(threat => {
      // Extract IP from threat data
      const ipMatch = threat.line.match(/\d+\.\d+\.\d+\.\d+/);
      if (ipMatch) {
        const ip = ipMatch[0];
        if (!ips[ip]) {
          ips[ip] = { count: 0, threats: [] };
        }
        ips[ip].count++;
        ips[ip].threats.push(threat.type);
      }
    });

    return ips;
  }

  categorizeAttacks(threats) {
    const categories = {};

    threats.forEach(threat => {
      if (!categories[threat.type]) {
        categories[threat.type] = 0;
      }
      categories[threat.type]++;
    });

    return categories;
  }

  checkSystemLogs(progressCallback) {
    const emit = progressCallback || (() => {});
    
    // For Windows, we can't easily read binary event logs
    if (process.platform === 'win32') {
      emit({ type: 'info', message: 'Log analysis - returning empty on Windows' });
      return {
        timestamp: new Date(),
        logsAnalyzed: 0,
        threatsDetected: [],
        suspiciousIPs: {},
        attackTypes: {},
        timeline: []
      };
    }

    // Linux log paths
    const linuxLogPaths = [
      '/var/log/auth.log',
      '/var/log/syslog',
      '/var/log/apache2/access.log',
      '/var/log/apache2/error.log'
    ];

    return this.analyzeLogs(linuxLogPaths, emit);
  }
}

module.exports = new LogAnalyzer();
