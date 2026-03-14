async function fetchJson(url) {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error('Request failed: ' + res.status);
  return res.json();
}

function renderAlerts(list) {
  const container = document.getElementById('alertsList');
  if (!container) return;
  if (!list || list.length === 0) { container.innerHTML = '<div class="muted">No alerts</div>'; return; }
  container.innerHTML = `
    <div style="margin-bottom:8px">
      <button onclick="selectAll()">Select All</button>
      <button onclick="bulk('ack')">Acknowledge Selected</button>
      <button onclick="bulk('dismiss')">Dismiss Selected</button>
      <button onclick="bulk('archive')">Archive Selected</button>
      <label style="margin-left:12px"><input type="checkbox" id="showArchived" onchange="refresh()"> Show archived</label>
    </div>
    ` + list.map(a => `
    <div class="list-item alert-${a.severity}">
      <div style="display:flex;align-items:center;gap:8px">
        <input type="checkbox" class="alert-checkbox" data-id="${a._id}">
        <div style="flex:1">
          <div><strong>${a.type}</strong> <span class="muted">${new Date(a.createdAt).toLocaleString()}</span></div>
          <div>${a.message}</div>
          <div style="margin-top:8px">
            <span class="muted">Status: ${a.status || 'open'}</span>
          </div>
        </div>
      </div>
    </div>
  `).join('');
}

function renderAssets(data) {
  const container = document.getElementById('assetsList');
  if (!container) return;
  if (!data || !data.assets || data.assets.length === 0) { container.innerHTML = '<div class="muted">No assets</div>'; return; }
  container.innerHTML = data.assets.slice(0,20).map(a => `
    <div class="list-item">
      <div><strong>${a.type || 'asset'}</strong></div>
      <div class="muted">${a.value || a.ip || a.hostname || ''}</div>
    </div>
  `).join('');
}

async function refresh() {
  try {
    const [alerts, assets] = await Promise.all([
      fetchJson('/api/alerts'),
      fetchJson('/api/attack-surface')
    ]);
    renderAlerts(alerts);
    renderAssets(assets);
  } catch (err) {
    console.error('Dashboard refresh failed', err);
    document.getElementById('alertsList').innerHTML = '<div class="muted">Error loading</div>';
    document.getElementById('assetsList').innerHTML = '<div class="muted">Error loading</div>';
  }
}

window.addEventListener('load', () => {
  refresh();
  setInterval(refresh, 15000); // poll every 15s
});

async function ack(id) {
  try {
    await fetch(`/api/alerts/${id}/ack`, { method: 'POST', headers: { 'Content-Type':'application/json' }, body: JSON.stringify({ by: 'dashboard' }) });
    refresh();
  } catch (e) { console.error(e); }
}

async function dismiss(id) {
  try {
    await fetch(`/api/alerts/${id}/dismiss`, { method: 'POST' });
    refresh();
  } catch (e) { console.error(e); }
}

function selectAll() {
  const boxes = Array.from(document.querySelectorAll('.alert-checkbox'));
  const allChecked = boxes.every(b => b.checked);
  boxes.forEach(b => b.checked = !allChecked);
}

function selectedIds() {
  return Array.from(document.querySelectorAll('.alert-checkbox:checked')).map(el => el.getAttribute('data-id'));
}

async function bulk(action) {
  const ids = selectedIds();
  if (ids.length === 0) { alert('No alerts selected'); return; }
  try {
    const res = await fetch('/api/alerts/bulk', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ids }) });
    if (!res.ok) throw new Error('Bulk action failed');
    await res.json();
    refresh();
  } catch (e) { console.error(e); alert('Bulk action failed'); }
}
