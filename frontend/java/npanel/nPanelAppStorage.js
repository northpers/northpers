async function npanelRenderStorage(main) {
  var response = await api('/api/admin/npanel/storage');
  if (!response.success || !response.storage) throw new Error(response.message || 'Storage data unavailable');
  var storage = response.storage;
  var mount = storage.mount || {};
  var rows = (storage.directories || []).map(function(item) {
    return '<tr><td><strong>' + npanelHref(item.name) + '</strong></td><td class="np-hd-mono">' + npanelHref(item.path) + '</td><td>' + npanelHref(npanelFormatBytes(item.size)) + '</td></tr>';
  }).join('');
  main.innerHTML = '<div class="np-hd np-hd-utility">'
    + '<div class="np-hd-toolbar"><div><strong class="np-hd-utility-title">Storage Manager</strong><div class="np-hd-card-sub">Read-only filesystem and project directory inventory.</div></div><div class="np-hd-actions"><button type="button" class="np-hd-btn" onclick="npanelLoad()">Refresh Status</button></div></div>'
    + '<div class="np-hd-kpis"><div class="np-hd-kpi"><div class="np-hd-kpi-label">Disk Used</div><div class="np-hd-kpi-val">' + npanelHref(mount.percent || 0) + '%</div><div class="np-hd-kpi-note">' + npanelFormatBytes(mount.used) + ' of ' + npanelFormatBytes(mount.total) + '</div></div><div class="np-hd-kpi"><div class="np-hd-kpi-label">Free Space</div><div class="np-hd-kpi-val">' + npanelHref(npanelFormatBytes(mount.free)) + '</div><div class="np-hd-kpi-note">Filesystem /</div></div><div class="np-hd-kpi"><div class="np-hd-kpi-label">Directories</div><div class="np-hd-kpi-val">' + npanelHref((storage.directories || []).length) + '</div><div class="np-hd-kpi-note">Project root inventory</div></div></div>'
    + '<section class="np-hd-card np-hd-utility-card"><div class="np-hd-card-head"><h3 class="np-hd-card-title">Project Directory Usage</h3><span class="np-hd-card-sub np-hd-mono">' + npanelHref(storage.projectRoot || '-') + '</span></div><div class="np-table-wrap"><table class="np-hd-table"><thead><tr><th>Directory</th><th>Path</th><th>Size</th></tr></thead><tbody>' + (rows || '<tr><td colspan="3" class="np-hd-empty">No directory data available.</td></tr>') + '</tbody></table></div></section></div>';
}

NPanelMenus.register('storage', npanelRenderStorage);
