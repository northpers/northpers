/* NORTHPERS WEBSITE MANAGEMENT (NPWM) - mounted in np-workspace */
(function () {
  'use strict';
  if (window.__NPWM_INLINE__) return;
  window.__NPWM_INLINE__ = true;

  // inject minimal styles (keeps single-JS-file requirement; CSS file also linked in HTML)
  (function(){
    if (document.getElementById('npwm-inline-style')) return;
    var st = document.createElement('style');
    st.id = 'npwm-inline-style';
    st.textContent = ".npwm{font-family:Inter,system-ui,-apple-system,sans-serif;color:#1f2937;padding:4px 2px 24px;}" +
    ".npwm-header{display:flex;justify-content:space-between;gap:16px;align-items:flex-start;margin-bottom:18px;flex-wrap:wrap;}" +
    ".npwm-breadcrumb{font-size:12px;color:#6b7280;margin-bottom:6px}.npwm-breadcrumb span{margin:0 6px;color:#9ca3af}" +
    ".npwm-title{margin:0;font-size:28px;line-height:1.2;color:#111827;font-weight:700}" +
    ".npwm-subtitle{margin-top:6px;color:#6b7280;font-size:14px}" +
    ".npwm-header-actions{display:flex;gap:10px;align-items:center;flex-wrap:wrap}" +
    ".npwm-btn{border:1px solid #d1d5db;background:#fff;color:#374151;border-radius:8px;padding:9px 14px;font-size:13px;font-weight:600;cursor:pointer;transition:.15s;display:inline-flex;align-items:center;gap:8px}" +
    ".npwm-btn:hover{background:#f9fafb}.npwm-btn:disabled{opacity:.6;cursor:not-allowed}" +
    ".npwm-btn-primary{background:#DF414F;border-color:#DF414F;color:#fff}.npwm-btn-primary:hover{background:#c93542}" +
    ".npwm-btn-ghost{background:#fff}" +
    ".npwm-btn-sm{padding:6px 10px;font-size:12px;border-radius:6px}" +
    ".npwm-stats{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:14px;margin-bottom:18px}" +
    ".npwm-stat{background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:16px;display:flex;gap:12px;align-items:flex-start;box-shadow:0 1px 2px rgba(0,0,0,.03)}" +
    ".npwm-stat-icon{width:38px;height:38px;border-radius:10px;background:#fff5f5;color:#DF414F;display:flex;align-items:center;justify-content:center;font-size:18px;flex:0 0 38px}" +
    ".npwm-stat-label{font-size:12px;color:#6b7280;margin-bottom:4px;font-weight:600}" +
    ".npwm-stat-value{font-size:24px;font-weight:700;color:#111827;line-height:1.1}" +
    ".npwm-stat-sub{font-size:11px;color:#9ca3af;margin-top:6px}" +
    ".npwm-panel{background:#fff;border:1px solid #e5e7eb;border-radius:12px;box-shadow:0 1px 2px rgba(0,0,0,.03);overflow:hidden}" +
    ".npwm-panel-head{padding:16px 18px;border-bottom:1px solid #eef0f3;display:flex;justify-content:space-between;gap:16px;align-items:flex-start;flex-wrap:wrap}" +
    ".npwm-panel-title{font-size:18px;font-weight:700;color:#111827}" +
    ".npwm-panel-sub{font-size:13px;color:#6b7280;margin-top:4px}" +
    ".npwm-filters{display:flex;gap:10px;flex-wrap:wrap;align-items:center}" +
    ".npwm-input,.npwm-select{border:1px solid #d1d5db;border-radius:8px;padding:9px 12px;font-size:13px;background:#fff;color:#111827;min-height:38px}" +
    ".npwm-input:focus,.npwm-select:focus{outline:none;border-color:#DF414F;box-shadow:0 0 0 3px rgba(223,65,79,.08)}" +
    ".npwm-table-wrap{overflow:auto}" +
    ".npwm-table{width:100%;border-collapse:separate;border-spacing:0;min-width:980px}" +
    ".npwm-table th,.npwm-table td{padding:12px 14px;border-bottom:1px solid #eef0f3;text-align:left;font-size:13px;vertical-align:middle}" +
    ".npwm-table th{font-size:12px;color:#6b7280;font-weight:700;background:#fafafa;white-space:nowrap}" +
    ".npwm-table tr:hover td{background:#fcfcfd}" +
    ".npwm-domain{font-weight:600;color:#111827}.npwm-muted{color:#6b7280;font-size:12px}" +
    ".npwm-badge{display:inline-flex;align-items:center;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:700;white-space:nowrap}" +
    ".npwm-badge-green{background:#ecfdf3;color:#16794a}.npwm-badge-amber{background:#fffbeb;color:#b45309}.npwm-badge-red{background:#fef2f2;color:#dc2626}.npwm-badge-gray{background:#f3f4f6;color:#6b7280}" +
    ".npwm-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}" +
    ".npwm-table-foot{padding:12px 16px;display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap}" +
    ".npwm-pagination{display:flex;gap:10px;align-items:center}" +
    ".npwm-loading,.npwm-empty{padding:40px 20px;text-align:center;color:#6b7280}" +
    ".npwm-spinner{width:30px;height:30px;border:3px solid #f3d6d8;border-top-color:#DF414F;border-radius:50%;margin:0 auto 10px;animation:npwmspin .8s linear infinite}" +
    "@keyframes npwmspin{to{transform:rotate(360deg)}}" +
    ".npwm-empty-icon{font-size:34px;margin-bottom:8px}.npwm-empty-title{font-size:16px;font-weight:700;color:#111827}.npwm-empty-sub{font-size:13px;color:#6b7280;margin-top:4px}" +
    ".npwm-alert{padding:12px 14px;border-radius:10px;margin-bottom:14px;display:flex;justify-content:space-between;gap:12px;align-items:flex-start}" +
    ".npwm-alert-error{background:#fef2f2;border:1px solid #fecaca;color:#991b1b}.npwm-alert-warn{background:#fffbeb;border:1px solid #fde68a;color:#92400e}" +
    ".npwm-detail-grid{padding:16px 18px;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}" +
    ".npwm-info-item{min-width:0}.npwm-info-label{font-size:11px;color:#6b7280;font-weight:700;text-transform:uppercase;letter-spacing:.3px;margin-bottom:6px}.npwm-info-value{font-size:14px;color:#111827;word-break:break-word}" +
    ".npwm-metrics{padding:16px 18px;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}" +
    ".npwm-metric{border:1px solid #eef0f3;border-radius:10px;padding:14px;background:#fcfcfd}" +
    ".npwm-metric-top{display:flex;justify-content:space-between;gap:10px;font-size:13px;color:#374151}" +
    ".npwm-meter{height:8px;background:#eceff3;border-radius:999px;margin-top:10px;overflow:hidden}.npwm-meter-bar{height:100%;background:linear-gradient(90deg,#DF414F,#f07b85);border-radius:999px}" +
    ".npwm-chart-placeholder{padding:0 18px 18px}" +
    ".npwm-tool-group{padding:0 18px 18px}.npwm-tool-group-title{font-size:12px;font-weight:800;color:#6b7280;text-transform:uppercase;letter-spacing:.4px;margin:0 0 10px;padding-bottom:8px;border-bottom:1px solid #eef0f3}" +
    ".npwm-tools{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}" +
    ".npwm-tool{border:1px solid #e5e7eb;background:#fff;border-radius:10px;padding:14px;text-align:left;cursor:pointer;display:flex;flex-direction:column;gap:6px;min-height:108px}" +
    ".npwm-tool:hover{border-color:#f1b8bd;box-shadow:0 2px 8px rgba(223,65,79,.06)}" +
    ".npwm-tool-na{opacity:.82}.npwm-tool-icon{font-size:22px;line-height:1}" +
    ".npwm-tool-name{font-size:14px;font-weight:700;color:#111827}.npwm-tool-desc{font-size:12px;color:#6b7280;line-height:1.45}.npwm-tool-tag{margin-top:auto;font-size:10px;font-weight:700;color:#9ca3af}" +
    ".npwm-modal-backdrop{position:fixed;inset:0;background:rgba(17,24,39,.42);display:flex;align-items:center;justify-content:center;z-index:5000;padding:20px}" +
    ".npwm-modal{background:#fff;border-radius:14px;max-width:760px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,.18);border:1px solid #e5e7eb;max-height:calc(100vh - 40px);overflow:auto}" +
    ".npwm-modal-head,.npwm-modal-foot{padding:16px 18px;display:flex;justify-content:space-between;gap:12px;align-items:center}" +
    ".npwm-modal-head{border-bottom:1px solid #eef0f3}.npwm-modal-foot{border-top:1px solid #eef0f3;justify-content:flex-end}" +
    ".npwm-modal-body{padding:18px}.npwm-form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}" +
    ".npwm-field{display:flex;flex-direction:column;gap:6px}.npwm-field span{font-size:12px;font-weight:700;color:#374151}" +
    "@media (max-width:1200px){.npwm-stats{grid-template-columns:repeat(3,minmax(0,1fr))}.npwm-tools{grid-template-columns:repeat(3,minmax(0,1fr))}.npwm-detail-grid,.npwm-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}}" +
    "@media (max-width:720px){.npwm-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.npwm-tools{grid-template-columns:repeat(2,minmax(0,1fr))}.npwm-form-grid,.npwm-detail-grid,.npwm-metrics{grid-template-columns:1fr}.npwm-title{font-size:24px}}" +
    "@media (max-width:480px){.npwm-stats,.npwm-tools{grid-template-columns:1fr}}";
    document.head.appendChild(st);
  })();


  var state = {
    active: false,
    loading: false,
    loaded: false,
    error: '',
    websites: [],
    summary: null,
    selected: null,
    view: 'list', // list | detail
    q: '',
    status: 'all',
    hostingType: 'all',
    sortKey: 'domain',
    sortDir: 'asc',
    page: 1,
    perPage: 10,
    selectedIds: {},
  };

  function getToken() {
    return localStorage.getItem('np_admin_token') || localStorage.getItem('admin_token') || '';
  }
  function authHeaders() {
    var t = getToken();
    return t ? { 'Authorization': 'Bearer ' + t, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' };
  }
  async function apiFetch(url, opts) {
    opts = opts || {};
    opts.headers = Object.assign({}, authHeaders(), opts.headers || {});
    var res = await fetch(url, opts);
    var text = await res.text();
    var data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = { raw: text }; }
    if (!res.ok) {
      var msg = (data && (data.error || data.message)) || ('Request failed (' + res.status + ')');
      throw new Error(msg);
    }
    return data;
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function fmtBytes(n) {
    if (n === null || n === undefined || n === '' || isNaN(Number(n))) return 'Not configured';
    var num = Number(n);
    if (num < 1024) return num + ' B';
    var units = ['KB','MB','GB','TB'];
    var i = -1;
    do { num = num / 1024; i++; } while (num >= 1024 && i < units.length - 1);
    return num.toFixed(num >= 10 ? 1 : 2) + ' ' + units[i];
  }
  function fmtDate(v) {
    if (!v) return '-';
    try { var d = new Date(v); if (isNaN(d.getTime())) return String(v); return d.toLocaleString('id-ID'); } catch(e){ return String(v); }
  }
  function badge(status) {
    var s = String(status || '').toLowerCase();
    var map = { active: ['Active','npwm-badge npwm-badge-green'], pending:['Pending Setup','npwm-badge npwm-badge-amber'], suspended:['Suspended','npwm-badge npwm-badge-red'], error:['Error','npwm-badge npwm-badge-red'], disabled:['Disabled','npwm-badge npwm-badge-gray'] };
    var m = map[s] || [status || 'Unknown', 'npwm-badge npwm-badge-gray'];
    return '<span class="' + m[1] + '">' + esc(m[0]) + '</span>';
  }
  function sslBadge(w) {
    var v = (w.ssl_status || w.sslStatus || (w.ssl_enabled ? 'active' : '') || '').toLowerCase();
    if (!v) return '<span class="npwm-badge npwm-badge-gray">Not configured</span>';
    if (v === 'active' || v === 'valid' || v === 'issued') return '<span class="npwm-badge npwm-badge-green">Active</span>';
    if (v === 'pending') return '<span class="npwm-badge npwm-badge-amber">Pending</span>';
    return '<span class="npwm-badge npwm-badge-red">' + esc(v) + '</span>';
  }
  function cfBadge(w) {
    var v = (w.cloudflare_status || w.cf_status || '').toLowerCase();
    if (!v) return '<span class="npwm-badge npwm-badge-gray">Not configured</span>';
    if (v === 'active' || v === 'connected' || v === 'proxied') return '<span class="npwm-badge npwm-badge-green">Connected</span>';
    if (v === 'pending') return '<span class="npwm-badge npwm-badge-amber">Pending</span>';
    return '<span class="npwm-badge npwm-badge-gray">' + esc(v) + '</span>';
  }

  function getWorkspace() {
    return document.getElementById('np-workspace') || document.querySelector('.np-workspace') || null;
  }
  function isWMActive() {
    // Only active when domain-manager menu is the current active menu
    var active = document.querySelector('.np-menu-item.active[data-page="domain-manager"], .np-menu-item[data-page="domain-manager"].active');
    if (active) return true;
    // hash route support
    if ((window.location.hash || '').indexOf('npanel/websites') !== -1) return true;
    return false;
  }
  function cleanupStrays() {
    var ws = getWorkspace();
    document.querySelectorAll('#npwm-root').forEach(function(el){ if (!ws || !ws.contains(el)) el.remove(); });
    var pc = document.getElementById('page-content');
    if (pc) pc.querySelectorAll('.npwm, #npwm-root').forEach(function(el){ el.remove(); });
  }

  function getFiltered() {
    var q = (state.q || '').toLowerCase().trim();
    var items = (state.websites || []).filter(function(w){
      if (state.status !== 'all' && String(w.status || '').toLowerCase() !== state.status) return false;
      var ht = String(w.hosting_type || w.type || w.app_type || '').toLowerCase();
      if (state.hostingType !== 'all' && ht !== state.hostingType) return false;
      if (q) {
        var hay = [w.domain, w.brand_name, w.folder_name, w.php_version, w.document_root, w.status].join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    items.sort(function(a,b){
      var k = state.sortKey;
      var av = (a[k] || a.domain || '').toString().toLowerCase();
      var bv = (b[k] || b.domain || '').toString().toLowerCase();
      if (k === 'updated_at' || k === 'created_at') { av = a[k] || ''; bv = b[k] || ''; }
      if (av < bv) return state.sortDir === 'asc' ? -1 : 1;
      if (av > bv) return state.sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return items;
  }

  function render() {
    var ws = getWorkspace();
    if (!ws) return;
    cleanupStrays();
    ws.innerHTML = buildHTML();
    bind(ws);
  }

  function computeSummary() {
    var list = state.websites || [];
    var s = { total: list.length, active:0, pending:0, suspended:0, disk:null, bandwidth:null };
    list.forEach(function(w){
      var st = String(w.status||'').toLowerCase();
      if (st === 'active') s.active++;
      else if (st === 'pending' || st === 'pending_setup' || st === 'pending-setup') s.pending++;
      else if (st === 'suspended') s.suspended++;
    });
    // prefer backend summary
    if (state.summary) {
      s.total = state.summary.total_websites ?? state.summary.total ?? s.total;
      s.active = state.summary.active_websites ?? state.summary.active ?? s.active;
      s.pending = state.summary.pending_setup ?? state.summary.pending ?? s.pending;
      s.suspended = state.summary.suspended ?? s.suspended;
      s.disk = state.summary.total_disk_usage ?? state.summary.disk_usage ?? null;
      s.bandwidth = state.summary.total_bandwidth_usage ?? state.summary.bandwidth_usage ?? null;
    }
    return s;
  }
  function statCard(label, value, sub, icon) {
    return '<div class="npwm-stat">' +
      '<div class="npwm-stat-icon">' + icon + '</div>' +
      '<div class="npwm-stat-body">' +
        '<div class="npwm-stat-label">' + esc(label) + '</div>' +
        '<div class="npwm-stat-value">' + esc(value) + '</div>' +
        (sub ? '<div class="npwm-stat-sub">' + esc(sub) + '</div>' : '') +
      '</div>' +
    '</div>';
  }

  function buildHTML() {
    var s = computeSummary();
    var list = getFiltered();
    var totalPages = Math.max(1, Math.ceil(list.length / state.perPage));
    if (state.page > totalPages) state.page = totalPages;
    var start = (state.page - 1) * state.perPage;
    var pageItems = list.slice(start, start + state.perPage);

    var html = '';
    html += '<div class="npwm" id="npwm-root">';
    html += '  <div class="npwm-header">';
    html += '    <div>';
    html += '      <div class="npwm-breadcrumb">NPanel <span>/</span> Websites</div>';
    html += '      <h1 class="npwm-title">Website Management</h1>';
    html += '      <div class="npwm-subtitle">Kelola website, domain, hosting, SSL, Cloudflare, dan resource dalam satu panel.</div>';
    html += '    </div>';
    html += '    <div class="npwm-header-actions">';
    html += '      <button class="npwm-btn npwm-btn-ghost" data-npwm="refresh">Refresh</button>';
    html += '      <button class="npwm-btn npwm-btn-primary" data-npwm="open-add">+ Add Website</button>';
    html += '    </div>';
    html += '  </div>';

    if (state.error) {
      html += '<div class="npwm-alert npwm-alert-error"><div><strong>Gagal memuat data.</strong><div style="margin-top:4px;font-size:12px;">'+esc(state.error)+'</div></div><button class="npwm-btn npwm-btn-ghost" data-npwm="refresh">Coba lagi</button></div>';
    }

    html += '  <div class="npwm-stats">';
    html += statCard('Total Websites', String(s.total), 'Semua domain terdaftar', '🌐');
    html += statCard('Active', String(s.active), 'Website aktif', '✅');
    html += statCard('Pending Setup', String(s.pending), 'Menunggu konfigurasi', '⏳');
    html += statCard('Suspended', String(s.suspended), 'Ditangguhkan', '⛔');
    html += statCard('Total Disk Usage', fmtBytes(s.disk), s.disk == null ? 'Belum ada sumber data' : 'Akumulasi terpantau', '💾');
    html += statCard('Total Bandwidth Usage', fmtBytes(s.bandwidth), s.bandwidth == null ? 'Belum ada sumber data' : 'Akumulasi terpantau', '📶');
    html += '  </div>';

    if (state.view === 'detail' && state.selected) {
      html += buildDetail(state.selected);
    } else {
      html += buildList(pageItems, list.length, totalPages);
    }

    html += buildAddModal();
    html += '</div>';
    return html;
  }
  function buildList(pageItems, totalFiltered, totalPages) {
    var html = '';
    html += '<div class="npwm-panel">';
    html += '  <div class="npwm-panel-head">';
    html += '    <div><div class="npwm-panel-title">Websites</div><div class="npwm-panel-sub">Daftar website dari data domain nyata.</div></div>';
    html += '    <div class="npwm-filters">';
    html += '      <input class="npwm-input" data-npwm="q" placeholder="Cari domain..." value="'+esc(state.q)+'" />';
    html += '      <select class="npwm-select" data-npwm="status">';
    html += '        <option value="all"'+(state.status==='all'?' selected':'')+'>Semua Status</option>';
    html += '        <option value="active"'+(state.status==='active'?' selected':'')+'>Active</option>';
    html += '        <option value="pending"'+(state.status==='pending'?' selected':'')+'>Pending Setup</option>';
    html += '        <option value="suspended"'+(state.status==='suspended'?' selected':'')+'>Suspended</option>';
    html += '      </select>';
    html += '      <select class="npwm-select" data-npwm="hostingType">';
    html += '        <option value="all"'+(state.hostingType==='all'?' selected':'')+'>Semua Hosting</option>';
    html += '        <option value="static"'+(state.hostingType==='static'?' selected':'')+'>Static</option>';
    html += '        <option value="php"'+(state.hostingType==='php'?' selected':'')+'>PHP</option>';
    html += '        <option value="nodejs"'+(state.hostingType==='nodejs'?' selected':'')+'>Node.js</option>';
    html += '      </select>';
    html += '    </div>';
    html += '  </div>';

    if (state.loading) {
      html += '<div class="npwm-loading"><div class="npwm-spinner"></div><div>Memuat data website...</div></div>';
    } else if (!pageItems.length) {
      html += '<div class="npwm-empty"><div class="npwm-empty-icon">🗂️</div><div class="npwm-empty-title">Belum ada website</div><div class="npwm-empty-sub">Tambahkan website pertama Anda untuk mulai mengelola hosting.</div><button class="npwm-btn npwm-btn-primary" data-npwm="open-add" style="margin-top:12px;">+ Add Website</button></div>';
    } else {
      html += '<div class="npwm-table-wrap"><table class="npwm-table">';
      html += '<thead><tr>';
      html += '<th>Website / Domain</th><th>Status</th><th>Hosting Type</th><th>PHP / Runtime</th><th>Disk Usage</th><th>SSL</th><th>Cloudflare</th><th>Last Activity</th><th>Aksi</th>';
      html += '</tr></thead><tbody>';
      pageItems.forEach(function(w){
        var domain = w.domain || '-';
        var hosting = w.hosting_type || w.type || w.app_type || 'Not configured';
        var runtime = w.php_version || w.runtime || w.node_version || (String(hosting).toLowerCase()==='php' ? 'PHP (default)' : '-');
        var last = w.updated_at || w.last_activity || w.created_at || null;
        html += '<tr>';
        html += '<td><div class="npwm-domain">'+esc(domain)+'</div>'+(w.document_root?'<div class="npwm-muted">'+esc(w.document_root)+'</div>':'')+'</td>';
        html += '<td>'+badge(w.status)+'</td>';
        html += '<td>'+esc(hosting)+'</td>';
        html += '<td>'+esc(runtime || '-')+'</td>';
        html += '<td>'+esc(fmtBytes(w.disk_usage))+'</td>';
        html += '<td>'+sslBadge(w)+'</td>';
        html += '<td>'+cfBadge(w)+'</td>';
        html += '<td>'+esc(fmtDate(last))+'</td>';
        html += '<td><div class="npwm-actions">';
        html += '<button class="npwm-btn npwm-btn-sm npwm-btn-primary" data-npwm="manage" data-id="'+esc(w.id)+'">Manage</button>';
        html += '<button class="npwm-btn npwm-btn-sm npwm-btn-ghost" data-npwm="open-site" data-domain="'+esc(domain)+'">Open</button>';
        html += '</div></td>';
        html += '</tr>';
      });
      html += '</tbody></table></div>';

      html += '<div class="npwm-table-foot">';
      html += '<div class="npwm-muted">Menampilkan '+(pageItems.length? (start+1):0)+'-'+(start+pageItems.length)+' dari '+totalFiltered+' website</div>';
      html += '<div class="npwm-pagination">';
      html += '<button class="npwm-btn npwm-btn-ghost npwm-btn-sm" data-npwm="page" data-page="'+(state.page-1)+'" '+(state.page<=1?'disabled':'')+'>Prev</button>';
      html += '<span class="npwm-muted">Halaman '+state.page+' / '+totalPages+'</span>';
      html += '<button class="npwm-btn npwm-btn-ghost npwm-btn-sm" data-npwm="page" data-page="'+(state.page+1)+'" '+(state.page>=totalPages?'disabled':'')+'>Next</button>';
      html += '</div></div>';
    }
    html += '</div>';
    return html;
  }
  function toolGroups() {
    return [
      { name: 'Files', items: [
        { id:'filemanager', label:'File Manager', desc:'Kelola file website', icon:'📁', kind:'link', page:'filemanager' },
        { id:'backup', label:'Backup', desc:'Backup & restore (belum dikonfigurasi)', icon:'🗄️', kind:'na' },
        { id:'disk', label:'Disk Usage', desc:'Penggunaan disk (belum dikonfigurasi)', icon:'💽', kind:'na' },
      ]},
      { name: 'Databases', items: [
        { id:'mysql', label:'MySQL Database', desc:'Kelola database & user', icon:'🛢️', kind:'link', page:'mysql-manager' },
        { id:'dbwizard', label:'Database Wizard', desc:'Wizard pembuatan DB', icon:'🧙', kind:'na' },
      ]},
      { name: 'Domains', items: [
        { id:'domains', label:'Domains', desc:'Kelola domain/subdomain', icon:'🌐', kind:'link', page:'domain-manager' },
        { id:'redirects', label:'Redirects', desc:'Aturan redirect (belum dikonfigurasi)', icon:'↪️', kind:'na' },
        { id:'zone', label:'Zone Editor / DNS', desc:'Kelola DNS record', icon:'🧭', kind:'na' },
      ]},
      { name: 'Email', items: [
        { id:'email', label:'Email Accounts', desc:'Kelola akun email (belum dikonfigurasi)', icon:'✉️', kind:'na' },
      ]},
      { name: 'Security', items: [
        { id:'ssl', label:'SSL/TLS', desc:'Status & konfigurasi SSL', icon:'🔒', kind:'na' },
        { id:'security', label:'Security', desc:'Aturan keamanan (belum dikonfigurasi)', icon:'🛡️', kind:'na' },
      ]},
      { name: 'Software / Advanced', items: [
        { id:'php', label:'PHP / Runtime', desc:'Versi & konfigurasi runtime', icon:'🐘', kind:'na' },
        { id:'nginx', label:'Nginx Config', desc:'Konfigurasi Nginx (real, hati-hati)', icon:'⚙️', kind:'na' },
        { id:'cloudflare', label:'Cloudflare', desc:'Integrasi Cloudflare', icon:'☁️', kind:'na' },
        { id:'tunnel', label:'Cloudflare Tunnel', desc:'Route tunnel ke origin', icon:'🚇', kind:'na' },
        { id:'logs', label:'Access/Error Logs', desc:'Log website', icon:'📜', kind:'na' },
      ]},
    ];
  }

  function buildDetail(w) {
    var s = computeSummary();
    var html = '';
    html += '<div class="npwm-panel" style="margin-bottom:16px;">';
    html += '  <div class="npwm-panel-head">';
    html += '    <div><button class="npwm-btn npwm-btn-ghost npwm-btn-sm" data-npwm="back" style="margin-bottom:8px;">← Kembali ke daftar</button>';
    html += '    <div class="npwm-panel-title">'+esc(w.domain || 'Website')+'</div>';
    html += '    <div class="npwm-panel-sub">Kelola konfigurasi dan resource website ini.</div></div>';
    html += '    <div class="npwm-actions">';
    html += '      <a class="npwm-btn npwm-btn-ghost" href="http://'+esc(w.domain)+'" target="_blank" rel="noopener">Open Site</a>';
    html += '      <button class="npwm-btn npwm-btn-ghost" data-npwm="refresh">Refresh</button>';
    html += '    </div>';
    html += '  </div>';
    html += '  <div class="npwm-detail-grid">';
    html += infoItem('Domain', w.domain);
    html += infoItem('Status', null, badge(w.status));
    html += infoItem('Hosting Type', w.hosting_type || w.type || w.app_type || 'Not configured');
    html += infoItem('Document Root', w.document_root || w.folder_name ? ('/var/www/' + (w.folder_name || w.domain || '')) : 'Not configured');
    html += infoItem('PHP / Runtime', w.php_version || w.runtime || '-');
    html += infoItem('SSL Status', null, sslBadge(w));
    html += infoItem('Cloudflare', null, cfBadge(w));
    html += infoItem('Tunnel', w.tunnel_name || w.tunnel_status || 'Not configured');
    html += infoItem('Target Service', w.target_service || w.proxy_target || 'Not configured');
    html += infoItem('Created', fmtDate(w.created_at));
    html += infoItem('Last Updated', fmtDate(w.updated_at));
    html += infoItem('Disk Usage', fmtBytes(w.disk_usage));
    html += '  </div>';
    html += '</div>';

    html += '<div class="npwm-panel" style="margin-bottom:16px;">';
    html += '  <div class="npwm-panel-head"><div><div class="npwm-panel-title">Resource Monitoring</div><div class="npwm-panel-sub">Metrik real ditampilkan hanya jika sumber datanya tersedia.</div></div></div>';
    html += '  <div class="npwm-metrics">';
    html += metricBlock('Disk Usage', w.disk_usage != null ? fmtBytes(w.disk_usage) : 'Not configured', w.disk_usage != null ? Math.min(100, Number(w.disk_percent)||0) : null);
    html += metricBlock('Bandwidth', w.bandwidth_usage != null ? fmtBytes(w.bandwidth_usage) : 'Not configured', w.bandwidth_percent != null ? Math.min(100, Number(w.bandwidth_percent)) : null);
    html += metricBlock('CPU Usage', w.cpu_usage != null ? (w.cpu_usage + '%') : 'Not configured', w.cpu_usage != null ? Number(w.cpu_usage) : null);
    html += metricBlock('Memory Usage', w.memory_usage != null ? fmtBytes(w.memory_usage) : 'Not configured', w.memory_percent != null ? Number(w.memory_percent) : null);
    html += '  </div>';
    html += '  <div class="npwm-chart-placeholder"><div class="npwm-muted" style="text-align:center;padding:24px;">Historical Charts: data historis belum tersedia. Grafik akan tampil otomatis saat sumber data monitoring terhubung (tanpa data dummy).</div></div>';
    html += '</div>';

    html += '<div class="npwm-panel">';
    html += '  <div class="npwm-panel-head"><div><div class="npwm-panel-title">Website Tools</div><div class="npwm-panel-sub">Akses cepat tool pengelolaan website (gaya cPanel). Tool yang belum siap akan ditandai.</div></div></div>';
    toolGroups().forEach(function(g){
      html += '<div class="npwm-tool-group"><div class="npwm-tool-group-title">'+esc(g.name)+'</div><div class="npwm-tools">';
      g.items.forEach(function(t){
        var disabled = t.kind === 'na';
        html += '<button class="npwm-tool'+(disabled?' npwm-tool-na':'')+'" data-npwm-tool="'+esc(t.id)+'" data-kind="'+esc(t.kind)+'" data-page="'+esc(t.page||'')+'" '+(disabled?'title="Belum dikonfigurasi / tahap berikutnya"':'')+'>';
        html += '<div class="npwm-tool-icon">'+esc(t.icon)+'</div>';
        html += '<div class="npwm-tool-name">'+esc(t.label)+'</div>';
        html += '<div class="npwm-tool-desc">'+esc(t.desc)+'</div>';
        if (disabled) html += '<div class="npwm-tool-tag">Belum siap</div>';
        html += '</button>';
      });
      html += '</div></div>';
    });
    html += '</div>';
    return html;
  }

  function infoItem(label, value, valueHtml) {
    return '<div class="npwm-info-item"><div class="npwm-info-label">'+esc(label)+'</div><div class="npwm-info-value">'+(valueHtml || esc(value || '-'))+'</div></div>';
  }
  function metricBlock(label, value, pct) {
    return '<div class="npwm-metric"><div class="npwm-metric-top"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong></div>' +
      '<div class="npwm-meter"><div class="npwm-meter-bar" style="width:'+(pct==null?0:pct)+'%"></div></div>' +
      '<div class="npwm-muted" style="margin-top:6px;font-size:11px;">'+(pct==null?'Sumber data belum dikonfigurasi':(''+Math.round(pct)+'% digunakan'))+'</div></div>';
  }
  function buildAddModal() {
    if (!state.showAdd) return '';
    var d = state.addDraft || {};
    return '<div class="npwm-modal-backdrop" data-npwm="close-add">' +
      '<div class="npwm-modal" onclick="event.stopPropagation()">' +
        '<div class="npwm-modal-head"><div><div class="npwm-panel-title">Add Website</div><div class="npwm-panel-sub">Buat record website/domain nyata. Provisioning otomatis (Nginx/SSL/Cloudflare/Tunnel) menyusul di Phase 2+.</div></div><button class="npwm-btn npwm-btn-ghost" data-npwm="close-add">✕</button></div>' +
        '<div class="npwm-modal-body">' +
          '<div class="npwm-form-grid">' +
            field('Domain *','domain','Contoh: example.northline.web.id', d.domain||'') +
            field('Brand Name','brand_name','Nama brand (opsional)', d.brand_name||'') +
            field('Folder Name','folder_name','folder-website (opsional)', d.folder_name||'') +
            selectField('Hosting Type','hosting_type', ['static','php','nodejs'], d.hosting_type||'static') +
            selectField('Status','status', ['pending','active','suspended'], d.status||'pending') +
            field('Document Root / Notes','target_service','/var/www/... atau catatan target', d.target_service||'') +
          '</div>' +
          '<div class="npwm-alert npwm-alert-warn" style="margin-top:12px;"><div><strong>Catatan Phase 1:</strong> Form ini menyimpan data website ke backend yang sudah ada. Validasi/provisioning Nginx, DNS, SSL, Cloudflare, dan Tunnel akan diaktifkan bertahap pada phase berikutnya.</div></div>' +
          (state.addError ? '<div class="npwm-alert npwm-alert-error" style="margin-top:10px;">'+esc(state.addError)+'</div>' : '') +
        '</div>' +
        '<div class="npwm-modal-foot">' +
          '<button class="npwm-btn npwm-btn-ghost" data-npwm="close-add">Batal</button>' +
          '<button class="npwm-btn npwm-btn-primary" data-npwm="submit-add" '+(state.addSaving?'disabled':'')+'>'+(state.addSaving?'Menyimpan...':'Simpan Website')+'</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }
  function field(label, name, placeholder, value) {
    return '<label class="npwm-field"><span>'+esc(label)+'</span><input class="npwm-input" data-npwm-add="'+esc(name)+'" placeholder="'+esc(placeholder)+'" value="'+esc(value)+'" /></label>';
  }
  function selectField(label, name, options, value) {
    return '<label class="npwm-field"><span>'+esc(label)+'</span><select class="npwm-select" data-npwm-add="'+esc(name)+'">'+options.map(function(o){
      return '<option value="'+esc(o)+'"'+(value===o?' selected':'')+'>'+esc(o)+'</option>';
    }).join('')+'</select></label>';
  }
  function bind(ws) {
    ws.querySelectorAll('[data-npwm="refresh"]').forEach(function(btn){ btn.onclick = function(){ load(true); }; });
    ws.querySelectorAll('[data-npwm="open-add"]').forEach(function(btn){ btn.onclick = function(){ state.showAdd = true; state.addError=''; state.addDraft = state.addDraft || {status:'pending', hosting_type:'static'}; render(); }; });
    ws.querySelectorAll('[data-npwm="close-add"]').forEach(function(btn){ btn.onclick = function(e){ if (e.target !== e.currentTarget && btn.getAttribute('data-npwm')==='close-add' && !btn.classList.contains('npwm-modal-backdrop')) { /* button */ } state.showAdd = false; state.addError=''; render(); }; });
    var q = ws.querySelector('[data-npwm="q"]');
    if (q) q.oninput = function(e){ state.q = e.target.value; state.page = 1; render(); var nq = getWorkspace().querySelector('[data-npwm="q"]'); if(nq){ nq.focus(); nq.selectionStart = nq.selectionEnd = nq.value.length; } };
    var st = ws.querySelector('[data-npwm="status"]');
    if (st) st.onchange = function(e){ state.status = e.target.value; state.page=1; render(); };
    var ht = ws.querySelector('[data-npwm="hostingType"]');
    if (ht) ht.onchange = function(e){ state.hostingType = e.target.value; state.page=1; render(); };
    ws.querySelectorAll('[data-npwm="page"]').forEach(function(btn){ btn.onclick = function(){ var p = Number(btn.getAttribute('data-page')); if(p>=1){ state.page=p; render(); } }; });
    ws.querySelectorAll('[data-npwm="manage"]').forEach(function(btn){ btn.onclick = function(){ var id = btn.getAttribute('data-id'); var w = (state.websites||[]).find(function(x){ return String(x.id) === String(id); }); if (w){ state.selected = w; state.view='detail'; render(); } }; });
    ws.querySelectorAll('[data-npwm="back"]').forEach(function(btn){ btn.onclick = function(){ state.view='list'; state.selected=null; render(); }; });
    ws.querySelectorAll('[data-npwm="open-site"]').forEach(function(btn){ btn.onclick = function(){ var d = btn.getAttribute('data-domain'); if(d) window.open('http://' + d, '_blank'); }; });

    ws.querySelectorAll('[data-npwm-add]').forEach(function(inp){
      inp.oninput = function(e){ state.addDraft = state.addDraft || {}; state.addDraft[inp.getAttribute('data-npwm-add')] = e.target.value; };
      inp.onchange = inp.oninput;
    });
    var submit = ws.querySelector('[data-npwm="submit-add"]');
    if (submit) submit.onclick = submitAdd;

    ws.querySelectorAll('[data-npwm-tool]').forEach(function(btn){
      btn.onclick = function(){
        var kind = btn.getAttribute('data-kind');
        var page = btn.getAttribute('data-page');
        if (kind === 'link' && page) {
          var link = document.querySelector('.np-menu-item[data-page="'+page+'"]');
          if (link) { state.active=false; link.click(); return; }
        }
        // for domain-manager link, just go back to list view
        if (kind === 'link' && !page) { state.view='list'; state.selected=null; render(); return; }
        alert('Fitur ini belum dikonfigurasi / akan diaktifkan pada phase berikutnya.');
      };
    });
  }

  async function submitAdd() {
    state.addError = '';
    var d = state.addDraft || {};
    if (!d.domain || !String(d.domain).trim()) { state.addError = 'Domain wajib diisi.'; render(); return; }
    state.addSaving = true; render();
    try {
      var payload = {
        domain: String(d.domain).trim(),
        brand_name: String(d.brand_name||'').trim() || undefined,
        folder_name: String(d.folder_name||'').trim() || undefined,
        status: d.status || 'pending',
        hosting_type: d.hosting_type || 'static',
        target_service: String(d.target_service||'').trim() || undefined,
      };
      await apiFetch('/api/admin/domains', { method:'POST', body: JSON.stringify(payload) });
      state.showAdd = false;
      state.addSaving = false;
      state.addDraft = {status:'pending', hosting_type:'static'};
      await load(true);
    } catch(e) {
      state.addSaving = false;
      state.addError = e.message || 'Gagal menyimpan website.';
      render();
    }
  }
  async function load(force) {
    if (state.loading) return;
    state.loading = true;
    state.error = '';
    render();
    try {
      // Load websites (real source)
      var domainsRes = await apiFetch('/api/admin/domains');
      var list = Array.isArray(domainsRes) ? domainsRes : (domainsRes.domains || domainsRes.data || domainsRes.items || []);
      state.websites = list;

      // Load summary (real endpoint added in backend)
      try {
        var sum = await apiFetch('/api/admin/npanel/websites/summary');
        state.summary = sum && (sum.data || sum.summary || sum);
      } catch(e) {
        // summary endpoint might fail; compute from list
        state.summary = null;
      }

      state.loaded = true;
      state.loading = false;
      // keep selected fresh
      if (state.selected) {
        var fresh = state.websites.find(function(x){ return String(x.id) === String(state.selected.id); });
        if (fresh) state.selected = fresh;
      }
      render();
    } catch(e) {
      state.loading = false;
      state.error = e.message || 'Gagal memuat data.';
      render();
    }
  }

  function activate() {
    state.active = true;
    var ws = getWorkspace();
    if (!ws) return;
    cleanupStrays();
    render();
    if (!state.loaded) load(false);
  }
  function deactivate() {
    state.active = false;
    // let native renderer take over
  }

  function bindMenu() {
    document.addEventListener('click', function(e){
      var item = e.target.closest('.np-menu-item[data-page]');
      if (!item) return;
      var page = item.getAttribute('data-page');
      if (page === 'domain-manager') {
        // let native code switch active class/layout, then take over
        setTimeout(activate, 30);
        setTimeout(activate, 150);
        setTimeout(activate, 400);
      } else {
        if (state.active) deactivate();
      }
    }, true);
  }

  function observe() {
    var root = document.getElementById('np-screen') || document.querySelector('.np-screen') || document.body;
    if (!root || root.__npwmObs) return;
    root.__npwmObs = true;
    var obs = new MutationObserver(function(){
      if (!state.active) return;
      if (!isWMActive()) { deactivate(); return; }
      var ws = getWorkspace();
      if (!ws) return;
      if (!ws.querySelector('.npwm')) {
        // native renderer overwrote; reclaim
        render();
      }
    });
    obs.observe(root, { childList: true, subtree: true });
  }

  function boot() {
    bindMenu();
    observe();
    // if landing directly on WM
    setTimeout(function(){
      if (isWMActive()) activate();
    }, 300);
    setTimeout(function(){
      if (isWMActive()) activate();
    }, 1000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  // expose for debugging
  window.NPWebsiteManagement = { activate: activate, deactivate: deactivate, reload: function(){ load(true); }, state: state };
})();
