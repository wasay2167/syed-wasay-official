(function () {
  var $ = function (s) { return document.querySelector(s); };
  var CSRF = document.body.dataset.csrf, MAX = +document.body.dataset.max;
  var state = { page: 1, per: 25, q: '', total: 0, items: [] };
  var selected = new Map();

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(s) { return s ? new Date(s.replace(' ', 'T') + 'Z').toLocaleString() : '—'; }
  function say(el, text, bad) { el.textContent = text || ''; el.className = 'msg' + (bad ? ' err' : ''); }

  async function api(action, o) {
    o = o || {};
    var r = await fetch('api/codes.php?action=' + action + (o.query ? '&' + o.query : ''), {
      method: o.body ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', 'X-CSRF': CSRF },
      body: o.body ? JSON.stringify(o.body) : undefined
    });
    var d; try { d = await r.json(); } catch (e) { throw new Error('Server error. Check the PHP error log.'); }
    if (!d.ok) throw new Error(d.message || 'Request failed');
    return d;
  }
  var tick = function () { return new Promise(function (r) { setTimeout(r, 0); }); };

  async function zip(items, name, statusEl) {
    if (!items.length) return;
    var z = new JSZip();
    for (var i = 0; i < items.length; i++) {
      var b = await QRImage.blob(QRImage.canvas(items[i].label, items[i].payload, 700));
      z.file(items[i].label + '.png', b, { binary: true });
      if (i % 5 === 0) { say(statusEl, 'Building PNG ' + (i + 1) + ' of ' + items.length + '…'); await tick(); }
    }
    say(statusEl, 'Packing ZIP…'); await tick();
    var out = await z.generateAsync({ type: 'blob', compression: 'STORE' });
    QRImage.save(out, name);
    say(statusEl, 'Downloaded ' + items.length + ' PNG files.');
  }

  /* ----- generate ----- */
  $('#prefix').value = document.body.dataset.prefix;
  $('#count').max = MAX;
  var fresh = [];
  $('#gen').addEventListener('submit', async function (e) {
    e.preventDefault();
    var btn = $('#genBtn'); btn.disabled = true; say($('#genMsg'), 'Generating…');
    try {
      var d = await api('generate', { body: { prefix: $('#prefix').value, count: +$('#count').value } });
      fresh = d.items;
      $('#fresh').hidden = false;
      $('#freshTitle').textContent = fresh.length === 1 ? fresh[0].label : fresh[0].label + ' to ' + fresh[fresh.length - 1].label;
      var grid = $('#freshGrid'); grid.innerHTML = '';
      fresh.slice(0, 24).forEach(function (it) {
        var fig = document.createElement('figure');
        var c = QRImage.canvas(it.label, it.payload, 480);
        var btn2 = document.createElement('button'); btn2.type = 'button'; btn2.className = 'ghost small'; btn2.textContent = 'Download PNG';
        btn2.onclick = async function () { QRImage.save(await QRImage.blob(QRImage.canvas(it.label, it.payload, 1000)), it.label + '.png'); };
        fig.appendChild(c); fig.appendChild(btn2); grid.appendChild(fig);
      });
      say($('#genMsg'), fresh.length > 24 ? 'Created ' + fresh.length + ' codes. Showing the first 24; the ZIP has all of them.' : 'Created ' + fresh.length + (fresh.length === 1 ? ' code.' : ' codes.'));
      $('#freshZip').hidden = fresh.length < 2;
      load();
    } catch (err) { say($('#genMsg'), err.message, true); }
    btn.disabled = false;
  });
  $('#freshZip').onclick = function () { zip(fresh, fresh[0].label + '_to_' + fresh[fresh.length - 1].label + '.zip', $('#genMsg')); };

  /* ----- list ----- */
  async function load() {
    try {
      var d = await api('list', { query: 'page=' + state.page + '&per=' + state.per + '&q=' + encodeURIComponent(state.q) });
      state.items = d.items; state.total = d.total;
      var body = $('#tbl tbody'); body.innerHTML = '';
      if (!d.items.length) { body.innerHTML = '<tr><td colspan="7" class="empty">' + (state.q ? 'No codes match that search.' : 'No codes yet. Generate some above.') + '</td></tr>'; }
      d.items.forEach(function (it) {
        var tr = document.createElement('tr');
        tr.innerHTML = '<td><input type="checkbox" aria-label="Select ' + esc(it.label) + '"' + (selected.has(it.id) ? ' checked' : '') + '></td>' +
          '<td class="mono">' + esc(it.label) + '</td><td>' + fmt(it.created_at) + '</td><td>' + (it.scans > 1 ? '<span class="tag warn">' + it.scans + '</span>' : it.scans) + '</td><td>' + fmt(it.last_scan) + '</td>' +
          '<td>' + (it.revoked ? '<span class="tag bad">Revoked</span>' : '<span class="tag ok">Active</span>') + '</td>' +
          '<td class="acts"><button type="button" class="ghost small dl">PNG</button><button type="button" class="ghost small rv">' + (it.revoked ? 'Restore' : 'Revoke') + '</button>' + (it.scans ? '<button type="button" class="ghost small rs">Reset scans</button>' : '') + '</td>';
        tr.querySelector('input').onchange = function (e) { e.target.checked ? selected.set(it.id, it) : selected.delete(it.id); sync(); };
        tr.querySelector('.dl').onclick = async function () { QRImage.save(await QRImage.blob(QRImage.canvas(it.label, it.payload, 1000)), it.label + '.png'); };
        tr.querySelector('.rv').onclick = async function () {
          if (!it.revoked && !confirm('Revoke ' + it.label + '? The scanner will reject it.')) return;
          try { await api('revoke', { body: { id: it.id, revoked: it.revoked ? 0 : 1 } }); load(); } catch (e) { say($('#listMsg'), e.message, true); }
        };
        var rs = tr.querySelector('.rs');
        if (rs) rs.onclick = function () { resetScans([it.id], it.label); };
        body.appendChild(tr);
      });
      var pages = Math.max(1, Math.ceil(d.total / state.per));
      $('#pageInfo').textContent = 'Page ' + state.page + ' of ' + pages + ' (' + d.total + ' codes)';
      $('#prev').disabled = state.page <= 1; $('#next').disabled = state.page >= pages;
      $('#selAll').checked = false; sync(); say($('#listMsg'), '');
    } catch (err) { say($('#listMsg'), err.message, true); }
    loadScans();
  }
  async function resetScans(ids, name) {
    var what = ids.length === 1 ? name : ids.length + ' selected codes';
    if (!confirm('Delete the scan history of ' + what + '?\nThe next scan will count as the first scan again.')) return;
    try {
      var d = await api('reset_scans', { body: { ids: ids } });
      say($('#listMsg'), 'Cleared ' + d.deleted + (d.deleted === 1 ? ' scan' : ' scans') + '. ' + (ids.length === 1 ? name : 'Those codes') + ' will show as first scan next time.');
      var msg = $('#listMsg').textContent; load().then(function () { say($('#listMsg'), msg); });
    } catch (e) { say($('#listMsg'), e.message, true); }
  }
  function sync() {
    $('#resetSel').disabled = !selected.size; $('#zipSel').disabled = !selected.size; $('#zipSel').textContent = selected.size ? 'Download selected (' + selected.size + ')' : 'Download selected (ZIP)'; }
  $('#selAll').onchange = function (e) {
    var rows = document.querySelectorAll('#tbl tbody input[type=checkbox]');
    state.items.forEach(function (it, i) { if (!rows[i]) return; rows[i].checked = e.target.checked; e.target.checked ? selected.set(it.id, it) : selected.delete(it.id); });
    sync();
  };
  $('#resetSel').onclick = function () { resetScans(Array.from(selected.keys())); };
  $('#zipSel').onclick = function () { zip(Array.from(selected.values()).sort(function (a, b) { return a.id - b.id; }), 'qr-codes-selected.zip', $('#listMsg')); };
  $('#zipAll').onclick = async function () {
    try {
      say($('#listMsg'), 'Loading…');
      var d = await api('list', { query: 'page=1&per=1000&q=' + encodeURIComponent(state.q) });
      var items = d.items.slice().reverse();
      await zip(items, 'qr-codes.zip', $('#listMsg'));
      if (d.total > 1000) say($('#listMsg'), 'Downloaded the newest 1000 of ' + d.total + '. Narrow the search for the rest.');
    } catch (err) { say($('#listMsg'), err.message, true); }
  };
  $('#prev').onclick = function () { state.page--; load(); };
  $('#next').onclick = function () { state.page++; load(); };
  var t; $('#q').oninput = function (e) { clearTimeout(t); t = setTimeout(function () { state.q = e.target.value.trim(); state.page = 1; load(); }, 250); };

  async function loadScans() {
    try {
      var d = await api('scans');
      $('#scans tbody').innerHTML = d.items.length ? d.items.map(function (s) {
        var cls = s.result === 'OK' ? 'ok' : (s.result === 'REPEAT' ? 'warn' : 'bad');
        var txt = s.result === 'OK' ? 'First scan' : (s.result === 'REPEAT' ? 'Scanned again' : 'Revoked');
        return '<tr><td>' + fmt(s.scanned_at) + '</td><td class="mono">' + esc(s.label || '—') + '</td><td><span class="tag ' + cls + '">' + txt + '</span></td><td><button type="button" class="ghost small del" data-id="' + s.id + '">Delete</button></td></tr>';
      }).join('') : '<tr><td colspan="4" class="empty">No scans yet.</td></tr>';
    } catch (e) { /* list message already shows errors */ }
  }
  $('#scans').addEventListener('click', async function (e) {
    var b = e.target.closest('.del'); if (!b) return;
    if (!confirm('Delete this scan from the log?')) return;
    try { await api('delete_scan', { body: { id: +b.dataset.id } }); load(); } catch (err) { say($('#listMsg'), err.message, true); }
  });
  load();
})();
