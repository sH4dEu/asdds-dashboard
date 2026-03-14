let token = 'no-auth-required';
let scanTargets = [];
let scanStartTime = null;
let elapsedInterval = null;

console.log('✅ script.js loaded successfully');

// Auto-load dashboard on page load
window.addEventListener('load', () => {
  console.log('✅ Page loaded');
  loadDrifts();
  loadScanRuns();
  setInterval(loadScanRuns, 20000);
});

async function fetchJson(url) {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error('Request failed: ' + res.status);
  return res.json();
}
// Expose key functions to global scope for inline onclick handlers
try {
  window.startNetworkScan = startNetworkScan;
  window.startWebScan = startWebScan;
  window.clearAllIssues = clearAllIssues;
  window.exportWebReport = exportWebReport;
} catch (e) { /* running in non-browser context */ }

async function loadScanRuns() {
  try {
    const runs = await fetchJson('/api/scan/web/runs');
    renderScanRuns(runs || []);
  } catch (e) {
    console.error('Failed to load scan runs', e);
    const c = document.getElementById('scanRunsSection'); if (c) c.innerHTML = '<div class="muted">Error loading scan runs</div>';
  }
}

function renderScanRuns(runs) {
  const el = document.getElementById('scanRunsSection');
  if (!el) return;
  if (!runs || runs.length === 0) { el.innerHTML = '<div class="muted">No scan runs yet</div>'; return; }
  el.innerHTML = runs.map(r => {
    const tools = (r.tools || []).map(t => `
      <div style="margin-top:6px;">
        <strong>${t.name}</strong> — ${t.status} ${t.summary ? '- ' + t.summary : ''}
        ${t.outputPath ? `<a style="margin-left:8px" href="/api/scan/web/runs/${r._id}/tool/${encodeURIComponent(t.name)}" target="_blank">view</a>` : ''}
      </div>
    `).join('');
    return `
      <div class="scan-item status-${r.status}" style="padding:10px; border:1px solid #eee; margin-bottom:8px; border-radius:6px; background:#fff">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div><strong>${r.target}</strong><div class="muted">Started: ${new Date(r.createdAt).toLocaleString()}</div></div>
          <div class="muted">Findings: ${r.findingsCount || 0}</div>
        </div>
        <div style="margin-top:8px">${tools}</div>
      </div>
    `;
  }).join('');
}

function startElapsedTimer() {
  scanStartTime = Date.now();
  elapsedInterval = setInterval(() => {
    const elapsed = Math.floor((Date.now() - scanStartTime) / 1000);
    document.getElementById('elapsedTime').textContent = elapsed + 's';
  }, 1000);
}

function stopElapsedTimer() {
  if (elapsedInterval) clearInterval(elapsedInterval);
}

async function createBaseline() {
  if (scanTargets.length === 0) {
    alert('⚠️ Please add at least one target before creating baseline');
    return;
  }
  
  try {
    console.log('Creating baseline for targets:', scanTargets);
    
    // First scan the targets
    const assets = [];
    for (const target of scanTargets) {
      assets.push({ type: 'ip', value: target });
      assets.push({ type: 'target', value: target });
    }
    
    console.log('Assets to create:', assets);
    
    // Send baseline creation request
    const res = await fetch('/api/baseline/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ assets })
    });
    
    console.log('Baseline response status:', res.status);
    const data = await res.json();
    console.log('Baseline response data:', data);
    
    if (!res.ok) {
      console.error('Baseline error response:', data);
      throw new Error(data.error || data.message || 'Failed to create baseline');
    }
    
    alert('✅ Baseline created! Now run a scan to detect drifts.');
    console.log('Baseline created:', data);
  } catch (error) {
    console.error('Baseline error details:', error);
    console.error('Error message:', error.message);
    alert('❌ Error creating baseline: ' + error.message);
  }
}

function addTarget() {
  const input = document.getElementById('targetInput');
  const target = input.value.trim();
  
  console.log('Adding target:', target); // Debug
  
  if (!target) {
    alert('⚠️ Please enter a target');
    return;
  }
  
  if (scanTargets.includes(target)) {
    alert('⚠️ Target already added');
    return;
  }
  
  scanTargets.push(target);
  console.log('Targets list:', scanTargets); // Debug
  input.value = '';
  updateTargetsList();
}

function removeTarget(target) {
  scanTargets = scanTargets.filter(t => t !== target);
  updateTargetsList();
}

function updateTargetsList() {
  const targetsList = document.getElementById('targetsList');
  
  if (scanTargets.length === 0) {
    targetsList.innerHTML = '<span class="empty-state">No targets added yet</span>';
    return;
  }
  
  targetsList.innerHTML = scanTargets.map(target => `
    <div class="target-tag">
      <span>${target}</span>
      <button class="remove-btn" onclick="removeTarget('${target}')">✕</button>
    </div>
  `).join('');
}

async function startNetworkScan(e) {
  const target = prompt('Enter target IP/Hostname for network scan:', 'localhost');
  
  if (target === null || target.trim() === '') {
    alert('⚠️ Please enter a valid target');
    return;
  }

  console.log('Starting network scan for target:', target);
  
  const btn = document.getElementById('networkScanBtn');
  const progressContainer = document.getElementById('progressContainer');
  const progressBar = document.getElementById('progressBar');
  const progressPercentage = document.getElementById('progressPercentage');
  const progressStatus = document.getElementById('progressStatus');
  const progressDetails = document.getElementById('progressDetails');
  
  if (btn) btn.disabled = true;
  
  progressContainer.style.display = 'block';
  progressBar.style.width = '0%';
  progressPercentage.textContent = '0%';
  progressStatus.textContent = 'Starting network scan...';
  progressDetails.innerHTML = '';
  startElapsedTimer();
  
  try {
    const res = await fetch('/api/scan/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target: target.trim() })
    });
    
    if (!res.ok) throw new Error('Network scan request failed');
    
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split('\n\n');
      buffer = parts.pop();
      
      for (const part of parts) {
        if (!part.startsWith('data:')) continue;
        try {
          const data = JSON.parse(part.slice(6).trim());
          console.log('Network scan update:', data);
          
          const stagePercentage = {
            'dns': 5,
            'ports': 30,
            'services': 60,
            'vulns': 80,
            'system': 20,
            'recommendations': 90,
            'complete': 100
          };
          
          const percentage = stagePercentage[data.stage] || stagePercentage[data.step] || 50;
          progressBar.style.width = percentage + '%';
          progressPercentage.textContent = percentage + '%';
          progressStatus.textContent = data.status || data.message || 'Scanning...';
          
          if (data.detail || data.message) {
            const detailDiv = document.createElement('div');
            detailDiv.className = 'progress-detail-item';
            detailDiv.textContent = data.detail || data.message;
            progressDetails.appendChild(detailDiv);
          }
        } catch (err) {
          console.error('Error parsing scan event', err);
        }
      }
    }
    
    stopElapsedTimer();
    alert('✅ Network scan complete for: ' + target);
    await loadDrifts();
    
  } catch (error) {
    console.error('Network scan error:', error);
    stopElapsedTimer();
    alert('❌ Network scan failed: ' + error.message);
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function startWebScan(e) {
  const target = prompt('Enter target URL for web scan (e.g., https://example.com):', 'http://localhost:3000');
  
  if (target === null || target.trim() === '') {
    alert('⚠️ Please enter a valid target URL');
    return;
  }

  const isLocal = /^(https?:\/\/)?(localhost|127\.0\.0\.1|\[::1\])/i.test(target.trim());
  if (!isLocal) {
    const consent = confirm('You must have explicit permission to scan this target. Do you confirm you have permission?');
    if (!consent) return;
  }

  console.log('Starting web scan for target:', target);
  
  const btn = document.getElementById('webScanBtn');
  const progressContainer = document.getElementById('progressContainer');
  const progressBar = document.getElementById('progressBar');
  const progressPercentage = document.getElementById('progressPercentage');
  const progressStatus = document.getElementById('progressStatus');
  const progressDetails = document.getElementById('progressDetails');
  
  if (btn) btn.disabled = true;
  
  progressContainer.style.display = 'block';
  progressBar.style.width = '0%';
  progressPercentage.textContent = '0%';
  progressStatus.textContent = 'Starting web scan...';
  progressDetails.innerHTML = '';
  startElapsedTimer();
  
  try {
    const res = await fetch('/api/scan/web/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target: target.trim(), consent: !isLocal })
    });
    
    if (!res.ok) throw new Error('Web scan request failed');
    
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split('\n\n');
      buffer = parts.pop();
      
      for (const part of parts) {
        if (!part.startsWith('data:')) continue;
        try {
          const payload = JSON.parse(part.slice(6).trim());
          console.log('Web scan update:', payload);
          
          if (payload.stage) {
            const stagePercentage = {
              'crawl': 30,
              'nmap': 50,
              'nikto': 70,
              'wpscan': 85,
              'complete': 100
            };
            
            const percentage = stagePercentage[payload.stage] || 40;
            progressBar.style.width = percentage + '%';
            progressPercentage.textContent = percentage + '%';
            progressStatus.textContent = payload.status || `Crawling: ${payload.url || ''}`;
            
            const detailDiv = document.createElement('div');
            detailDiv.className = 'progress-detail-item';
            detailDiv.textContent = `${payload.stage} ${payload.url || ''}`;
            progressDetails.appendChild(detailDiv);
          }
          
          if (payload.status === 'complete') {
            progressBar.style.width = '100%';
            progressPercentage.textContent = '100%';
            progressStatus.textContent = `Web scan complete — ${payload.count || 0} findings`;
          }
        } catch (err) {
          console.error('Error parsing web scan event', err);
        }
      }
    }
    
    stopElapsedTimer();
    alert('✅ Web scan complete');
    await loadDrifts();
    
  } catch (error) {
    console.error('Web scan error:', error);
    stopElapsedTimer();
    alert('❌ Web scan failed: ' + error.message);
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function startScan(e) {
  // Ask user for target
  const target = prompt('Enter target IP/Hostname to scan:', 'localhost');
  
  if (target === null || target.trim() === '') {
    alert('⚠️ Please enter a valid target');
    return;
  }

  console.log('Starting full scan for target:', target);
  
  const btn = document.getElementById('scanBtn');
  const progressContainer = document.getElementById('progressContainer');
  const progressBar = document.getElementById('progressBar');
  const progressPercentage = document.getElementById('progressPercentage');
  const progressStatus = document.getElementById('progressStatus');
  const progressDetails = document.getElementById('progressDetails');
  
  if (btn) btn.disabled = true;
  
  progressContainer.style.display = 'block';
  progressBar.style.width = '0%';
  progressPercentage.textContent = '0%';
  progressStatus.textContent = 'Initializing scan...';
  progressDetails.innerHTML = '';
  startElapsedTimer();
  
  try {
    // Determine if target is local or remote
    const isLocal = /^(localhost|127\.0\.0\.1|\[::1\]|::1)$/i.test(target.trim());
    
    // Scan with appropriate endpoint
    const endpoint = isLocal ? '/api/scan/progress' : '/api/scan/progress';
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target: target.trim() })
    });
    
    if (!res.ok) throw new Error('Scan request failed');
    
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split('\n\n');
      buffer = parts.pop();
      
      for (const part of parts) {
        if (!part.startsWith('data:')) continue;
        try {
          const data = JSON.parse(part.slice(6).trim());
          console.log('Scan update:', data);
          
          // Update progress based on stage
          const stagePercentage = {
            'dns': 5,
            'ports': 20,
            'services': 40,
            'vulns': 50,
            'nmap': 60,
            'nikto': 70,
            'wpscan': 80,
            'crawl': 50,
            'system': 10,
            'recommendations': 85,
            'complete': 100
          };
          
          const percentage = stagePercentage[data.stage] || stagePercentage[data.step] || 50;
          progressBar.style.width = percentage + '%';
          progressPercentage.textContent = percentage + '%';
          progressStatus.textContent = data.status || data.message || 'Scanning...';
          
          // Add detail line
          if (data.detail || data.message) {
            const detailDiv = document.createElement('div');
            detailDiv.className = 'progress-detail-item';
            detailDiv.textContent = data.detail || data.message;
            progressDetails.appendChild(detailDiv);
          }
        } catch (err) {
          console.error('Error parsing scan event', err);
        }
      }
    }
    
    stopElapsedTimer();
    alert('✅ Scan complete for: ' + target);
    await loadDrifts();
    
  } catch (error) {
    console.error('Scan error details:', error);
    stopElapsedTimer();
    alert('❌ Scan failed: ' + error.message);
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function loadDrifts() {
  try {
    const res = await fetch('/api/drift/list');
    const drifts = await res.json() || [];
    
    // Update stat cards
    updateStats(drifts);
    
    // Display vulnerabilities
    displayVulnerabilities(drifts);
    
    // Display threats
    displayThreats(drifts);

    // Display firewall status
    displayFirewallStatus(drifts);

    // Display recommendations
    displayRecommendations(drifts);
    
    // Update table
    const tbody = document.querySelector('#driftTable tbody');
    const emptyState = document.getElementById('emptyState');
    
    tbody.innerHTML = '';
    
    if (drifts.length === 0) {
      emptyState.style.display = 'inline';
      return;
    }
    
    emptyState.style.display = 'none';
    
    drifts.forEach(d => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${d.changeType || 'Unknown'}</td>
        <td>${d.assetValue || 'N/A'}</td>
        <td class="${d.severity || 'low'}">${d.severity || 'Low'}</td>
        <td>${new Date(d.timestamp).toLocaleString()}</td>
      `;
      tbody.appendChild(tr);
    });
    
    // Timeline Chart
    updateChart(drifts);
  } catch (error) {
    console.error('Error loading drifts:', error);
  }
}

async function exportWebReport() {
  try {
    const res = await fetch('/api/scan/web/export');
    if (!res.ok) throw new Error('Failed to download report');
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'web-scan-report.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  } catch (error) {
    console.error('Export error:', error);
    alert('❌ Error exporting report: ' + error.message);
  }
}

function displayVulnerabilities(drifts) {
  const vulnList = document.getElementById('vulnerabilitiesList');
  const vulnerabilities = drifts.filter(d => d.changeType === 'vulnerability');
  
  if (vulnerabilities.length === 0) {
    vulnList.innerHTML = '<span class="empty-state">No vulnerabilities detected</span>';
    return;
  }
  
  vulnList.innerHTML = vulnerabilities.map(v => {
    const metadata = v.metadata || {};
    const cves = metadata.cves || [];
    return `
      <div class="vulnerability-item ${v.severity}">
        <div class="vulnerability-header">
          <span class="vulnerability-title">${v.assetValue}</span>
          <span class="severity-badge ${v.severity}">${v.severity.toUpperCase()}</span>
        </div>
        <div class="vulnerability-port">Service: ${v.assetValue}</div>
        ${metadata.description ? `<div class="vulnerability-port">${metadata.description}</div>` : ''}
        ${cves.length > 0 ? `<div class="vulnerability-cves">CVEs: ${cves.map(c => `<span class="cve-tag">${c}</span>`).join('')}</div>` : ''}
      </div>
    `;
  }).join('');
  
  // Update count
  document.getElementById('vulnCount').textContent = vulnerabilities.length;
}

function displayThreats(drifts) {
  const threatList = document.getElementById('threatsList');
  const threats = drifts.filter(d => (
    d.changeType === 'threat' ||
    (d.changeType === 'vulnerability' && ['high','critical'].includes((d.severity || '').toLowerCase()))
  ));
  
  if (threats.length === 0) {
    threatList.innerHTML = '<span class="empty-state">No threats detected</span>';
    return;
  }
  
  threatList.innerHTML = threats.map(t => `
    <div class="threat-item">
      <div class="threat-type">🔴 ${t.assetValue.toUpperCase()}</div>
      <div class="threat-details">
        <strong>Severity:</strong> ${t.severity.toUpperCase()}<br>
        <strong>Source:</strong> ${t.metadata?.source || 'System logs'}<br>
        <strong>Detected:</strong> ${new Date(t.timestamp).toLocaleString()}
      </div>
    </div>
  `).join('');
  
  // Update count
  document.getElementById('threatCount').textContent = threats.length;
}

function displayFirewallStatus(drifts) {
  const container = document.getElementById('firewallStatus');
  if (!container) return;
  const firewall = drifts.filter(d => d.changeType === 'firewall_status').slice(-1)[0];
  if (!firewall) {
    container.innerHTML = '<span class="empty-state">No firewall status available</span>';
    return;
  }
  const status = firewall.assetValue || 'Unknown';
  const detail = firewall.metadata?.description || 'No details available';
  container.innerHTML = `
    <div class="recommendation-item ${firewall.severity || 'low'}">
      <div><strong>Status:</strong> ${status}</div>
      <div class="muted">${detail}</div>
    </div>
  `;
}

function displayRecommendations(drifts) {
  const container = document.getElementById('recommendationsList');
  if (!container) return;
  const recs = drifts.filter(d => d.changeType === 'recommendation');
  if (recs.length === 0) {
    container.innerHTML = '<span class="empty-state">No recommendations yet</span>';
    return;
  }
  container.innerHTML = recs.map(r => `
    <div class="recommendation-item ${r.severity || 'medium'}">
      <div class="recommendation-title">${r.assetValue || 'Recommendation'}</div>
      ${r.metadata?.description ? `<div class="recommendation-desc">${r.metadata.description}</div>` : ''}
      ${r.metadata?.action ? `<div class="recommendation-action">Action: ${r.metadata.action}</div>` : ''}
    </div>
  `).join('');
}

function updateStats(drifts) {
  const vulnerabilities = drifts.filter(d => d.changeType === 'vulnerability');
  const critical = drifts.filter(d => d.severity === 'critical').length;
  const high = drifts.filter(d => d.severity === 'high').length;
  const medium = drifts.filter(d => d.severity === 'medium').length;
  
  // Calculate risk score
  const riskScore = Math.min(100, (critical * 25) + (high * 15) + (medium * 5));
  
  document.getElementById('riskScore').textContent = riskScore + '%';
  document.getElementById('vulnCount').textContent = vulnerabilities.length;
  document.getElementById('portCount').textContent = drifts.filter(d => d.assetType === 'service').length;
}

function updateChart(drifts) {
  const ctx = document.getElementById('timelineChart').getContext('2d');
  
  // Group drifts by date
  const driftsByDate = {};
  drifts.forEach(d => {
    const date = new Date(d.timestamp).toLocaleDateString();
    driftsByDate[date] = (driftsByDate[date] || 0) + 1;
  });
  
  const labels = Object.keys(driftsByDate).sort();
  const data = labels.map((label, i) => {
    let count = 0;
    for (let j = 0; j <= i; j++) {
      count += driftsByDate[labels[j]] || 0;
    }
    return count;
  });
  
  // Destroy previous chart if exists
  if (window.timelineChart) {
    window.timelineChart.destroy();
  }
  
  window.timelineChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels.length > 0 ? labels : ['No data'],
      datasets: [{
        label: 'Cumulative Drifts',
        data: data.length > 0 ? data : [0],
        borderColor: '#667eea',
        backgroundColor: 'rgba(102, 126, 234, 0.1)',
        fill: true,
        borderWidth: 2,
        tension: 0.4,
        pointBackgroundColor: '#667eea',
        pointBorderColor: '#fff',
        pointBorderWidth: 2,
        pointRadius: 5,
        pointHoverRadius: 7
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      scales: {
        y: {
          beginAtZero: true,
          ticks: { stepSize: 1 },
          grid: { color: '#ecf0f1' }
        },
        x: {
          grid: { display: false }
        }
      },
      plugins: {
        legend: {
          display: true,
          labels: { boxWidth: 12, padding: 15 }
        }
      }
    }
  });
}

async function suggestFix(id) {
  try {
    const res = await fetch(`/api/fix/${id}/suggest`);
    if (!res.ok) {
      throw new Error(`HTTP error! status: ${res.status}`);
    }
    const data = await res.json();
    alert('💡 Suggestion: ' + (data.suggestion || 'No suggestion available'));
  } catch (error) {
    console.error('Error fetching suggestion:', error);
    alert('❌ Error: ' + error.message);
  }
}

async function applyFix(id) {
  if (!confirm('Are you sure you want to apply this fix?')) return;
  
  try {
    const res = await fetch(`/api/fix/${id}/apply`, { method: 'POST' });
    if (!res.ok) {
      throw new Error(`HTTP error! status: ${res.status}`);
    }
    const data = await res.json();
    alert('✅ ' + (data.message || 'Fix applied successfully'));
    await loadDrifts();
  } catch (error) {
    console.error('Error applying fix:', error);
    alert('❌ Error: ' + error.message);
  }
}

async function approveDrift(id) {
  try {
    const res = await fetch(`/api/fix/${id}/approve`, { method: 'PUT' });
    if (!res.ok) {
      throw new Error(`HTTP error! status: ${res.status}`);
    }
    const data = await res.json();
    alert('👍 ' + (data.message || 'Drift approved successfully'));
    await loadDrifts();
  } catch (error) {
    alert('❌ Error: ' + error.message);
  }
}
async function clearAllIssues() {
  if (!confirm('🗑️ Are you sure you want to clear ALL detected issues? This cannot be undone.')) {
    return;
  }

  try {
    const res = await fetch('/api/drift/clear/all', { method: 'DELETE' });
    if (!res.ok) {
      throw new Error(`HTTP error! status: ${res.status}`);
    }
    const data = await res.json();
    alert('✅ ' + data.message);
    await loadDrifts();
  } catch (error) {
    console.error('Error clearing issues:', error);
    alert('❌ Error: ' + error.message);
  }
}