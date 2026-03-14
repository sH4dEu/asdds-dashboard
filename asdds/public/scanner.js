async function api(path, opts) {
  const res = await fetch(path, opts);
  if (!res.ok) throw new Error(`API ${path} failed: ${res.status}`);
  return res.json();
}

document.getElementById('startBtn').addEventListener('click', async () => {
  const t = document.getElementById('target').value.trim();
  if (!t) return alert('Enter target URL');
  const status = document.getElementById('status');
  status.textContent = 'Starting scan...';
  try {
    const r = await api('/api/scanner/start', { method: 'POST', headers: { 'Content-Type':'application/json' }, body: JSON.stringify({ target: t }) });
    status.textContent = `Scan started: ${r.id}`;
    pollScans();
  } catch (e) { status.textContent = 'Failed to start: '+e.message; }
});

async function pollScans() {
  const listEl = document.getElementById('scans');
  try {
    const data = await api('/api/scanner/scans');
    listEl.innerHTML = Object.keys(data).map(id => {
      const rec = data[id];
      const statusClass = `status-${rec.status.replace(/_/g, '')}`;
      return `<div class="scan-item ${statusClass}">
        <div><strong>${id}</strong></div>
        <div>Target: ${rec.target}</div>
        <div>Status: ${rec.status}</div>
        <div>URLs scanned: ${rec.urls.length} | Issues: ${rec.issues.length}</div>
        <div><a href="/api/scanner/scans/${id}/report" target="_blank">View HTML Report</a></div>
      </div>`;
    }).join('');
  } catch (e) { listEl.textContent = 'Error fetching scans: '+e.message; }
  setTimeout(pollScans, 3000);
}

window.addEventListener('load', () => pollScans());
