async function npanelRenderSsl(main) {
  var response = await api('/api/admin/npanel/ssl');
  if (!response.success) throw new Error(response.message || 'SSL overview is unavailable');
  var ssl = response.ssl || {};
  var local = ssl.local || {};
  var domains = ssl.domains || [];
  var rows = domains.map(function(domain) {
    return '<tr data-ssl-row="' + npanelHref((domain.domain + ' ' + (domain.ssl_mode || '') + ' ' + (domain.ssl_status || '')).toLowerCase()) + '">'
      + '<td><strong class="np-clean-mono">' + npanelHref(domain.domain) + '</strong></td>'
      + '<td><span class="np-cp-pill">' + npanelAddIcon('lock', 12, 'DF414F') + ' ' + npanelHref(domain.ssl_mode || '-') + '</span></td>'
      + '<td><span class="np-cp-pill">' + npanelHref(domain.ssl_status || 'unknown') + '</span></td>'
      + '<td class="np-clean-mono">' + npanelHref(domain.cloudflare_zone_id || 'not linked') + '</td>'
      + '<td><span class="np-cp-pill">' + npanelHref(domain.status || 'unknown') + '</span></td>'
      + '<td><div class="np-cp-actions">'
        + '<button type="button" class="np-cp-btn" onclick="npanelOpenWebsiteDashboard(' + Number(domain.id) + ')">' + npanelAddIcon('settings', 13, 'DF414F') + ' Manage</button>'
        + '<button type="button" class="np-cp-btn" onclick="npanelOpenDns(' + Number(domain.id) + ')">' + npanelAddIcon('dns', 13, 'DF414F') + ' DNS</button>'
      + '</div></td>'
      + '</tr>';
  }).join('');

  main.innerHTML = '<div class="np-cp-wrap">'
    + '<div class="np-cp-head">'
      + '<div>'
        + '<div class="np-cp-crumb"><button type="button" onclick="npanelGo(\'dashboard\')">Panel Dashboard</button><span>/</span><span>SSL / TLS</span></div>'
        + '<h3 class="np-cp-title">' + npanelAddIcon('lock', 22, 'DF414F') + ' SSL / TLS Manager</h3>'
        + '<p class="np-cp-sub">Origin certificate inspection, Cloudflare Edge TLS state, and per-domain encryption modes.</p>'
      + '</div>'
      + '<div class="np-cp-actions">'
        + '<button type="button" class="np-cp-btn" onclick="npanelLoad()">' + npanelAddIcon('refresh', 14, 'DF414F') + ' Refresh</button>'
        + '<button type="button" class="np-cp-btn" onclick="npanelGo(\'cloudflare\')">' + npanelAddIcon('cloud', 14, 'DF414F') + ' Cloudflare Edge</button>'
      + '</div>'
    + '</div>'
    + '<div class="np-cp-kpis">'
      + '<div class="np-cp-kpi"><div class="np-cp-kpi-top"><span class="np-cp-kpi-label">Local Source</span>' + npanelAddIcon('server', 18, 'DF414F') + '</div><div class="np-cp-kpi-val">' + npanelHref(local.source || 'unknown') + '</div><div class="np-cp-kpi-note">' + (local.managedBy ? ('Managed by ' + npanelHref(local.managedBy)) : 'Local filesystem') + '</div></div>'
      + '<div class="np-cp-kpi"><div class="np-cp-kpi-top"><span class="np-cp-kpi-label">Origin Cert</span>' + npanelAddIcon('checkmark', 18, 'DF414F') + '</div><div class="np-cp-kpi-val">' + (local.available ? 'Available' : 'Missing') + '</div><div class="np-cp-kpi-note">' + npanelHref(local.path || 'No local certificate path') + '</div></div>'
      + '<div class="np-cp-kpi"><div class="np-cp-kpi-top"><span class="np-cp-kpi-label">Cloudflare API</span>' + npanelAddIcon('cloud', 18, 'DF414F') + '</div><div class="np-cp-kpi-val">' + (ssl.cloudflareConfigured ? 'Configured' : 'Not Configured') + '</div><div class="np-cp-kpi-note">Edge TLS managed in Cloudflare</div></div>'
      + '<div class="np-cp-kpi"><div class="np-cp-kpi-top"><span class="np-cp-kpi-label">Managed Domains</span>' + npanelAddIcon('globe', 18, 'DF414F') + '</div><div class="np-cp-kpi-val">' + domains.length + '</div><div class="np-cp-kpi-note">Per-domain TLS inventory</div></div>'
    + '</div>'
    + (local.note ? '<div class="np-cp-note">' + npanelHref(local.note) + '</div>' : '')
    + (local.error ? '<div class="np-cp-note">' + npanelHref(local.error) + '</div>' : '')
    + (local.details ? '<section class="np-cp-card"><div class="np-cp-card-head"><h4 class="np-cp-card-title">' + npanelAddIcon('console', 16, 'DF414F') + ' Local Certificate Details</h4></div><div class="np-cp-card-body"><pre class="np-cp-pre">' + npanelHref(local.details) + '</pre></div></section>' : '')
    + '<section class="np-cp-card">'
      + '<div class="np-cp-card-head"><h4 class="np-cp-card-title">' + npanelAddIcon('lock', 16, 'DF414F') + ' Domain TLS State (' + domains.length + ')</h4>'
        + '<input type="search" class="np-cp-input" style="width:220px" placeholder="Filter domain or SSL mode..." value="' + npanelHref(npanelSslFilterQuery) + '" oninput="npanelSslFilterQuery=this.value;npanelSslFilterDomains()">'
      + '</div>'
      + (rows
        ? '<div class="np-table-wrap"><table class="np-cp-table"><thead><tr><th>Domain</th><th>SSL Mode</th><th>SSL Status</th><th>Cloudflare Zone</th><th>Domain Status</th><th>Actions</th></tr></thead><tbody id="np-ssl-tbody">' + rows + '</tbody></table></div>'
        : '<div class="np-cp-card-body"><div class="np-cp-note">No managed domains.</div></div>')
    + '</section>'
    + '<div class="np-cp-note">Certificate issuance and Cloudflare SSL mode changes are not faked by this panel. Proxied domains use Cloudflare edge certificates; local certificate files are inspected read-only.</div>'
  + '</div>';
}

NPanelMenus.register('ssl', npanelRenderSsl);
