async function api(path, opts) {
  const res = await fetch(path, opts);
  if (!res.ok) throw new Error(`API ${path} failed: ${res.status}`);
  return res.json();
}

document.getElementById('startBtn').addEventListener('click', async () => {
  const t = document.getElementById('target').value.trim();
  if (!t) return alert('Enter target');
  const status = document.getElementById('status');
  status.textContent = 'Starting scan...';
  try {
    const r = await api('/api/zap/start', { method: 'POST', headers: { 'Content-Type':'application/json' }, body: JSON.stringify({ target: t }) });
    status.textContent = `Scan started: ${r.id}`;
    pollScans();
  } catch (e) { status.textContent = 'Failed to start: '+e.message; }
});

async function pollScans() {
  const listEl = document.getElementById('scans');
  try {
    const data = await api('/api/zap/scans');
    // data is an array of scan records
    listEl.innerHTML = (Array.isArray(data) ? data : []).map(rec => {
      const id = rec._id || rec.id || '';
      return `<div style="border:1px solid #ddd;padding:8px;margin:8px 0">
        <div><strong>${id}</strong> - ${rec.target}</div>
        <div>Status: ${rec.status} spider:${rec.spiderProgress||0} ascan:${rec.ascanProgress||0}</div>
        <div>${rec.reportPath ? `<a href="/api/zap/scans/${id}/report" target="_blank">View report</a>` : ''}</div>
      </div>`;
    }).join('');
  } catch (e) { listEl.textContent = 'Error fetching scans: '+e.message; }
  setTimeout(pollScans, 5000);
}

window.addEventListener('load', () => pollScans());
