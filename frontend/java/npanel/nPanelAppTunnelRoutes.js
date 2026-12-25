async function npanelRenderTunnelRoutes(main) {
  var results = await Promise.all([
    api('/api/admin/cloudflare/tunnel'),
    api('/api/admin/domains')
  ]);
  var tunnelResponse = results[0];
  var domainsResponse = results[1];
  if (!tunnelResponse.success) throw new Error(tunnelResponse.message || 'Tunnel inventory failed');
  if (!domainsResponse.success) throw new Error(domainsResponse.message || 'Could not load domains');
  npanelDomains = domainsResponse.domains || [];
  var inventory = tunnelResponse.inventory || {};
  var configuration = inventory.configuration || {};
  var configuredHosts = (configuration.routes || []).map(function(route) { return route.hostname; });
  var rows = npanelDomains.map(function(domain) {
    var present = configuredHosts.indexOf(domain.domain) !== -1;
    return '<tr data-tr-host="' + npanelHref((domain.domain + ' ' + (domain.target_service || '') + ' ' + (domain.application_port || '')).toLowerCase()) + '" data-tr-present="' + (present ? '1' : '0') + '">'
      + '<td><strong class="np-clean-mono">' + npanelHref(domain.domain) + '</strong><div class="np-small" style="color:#000">Port ' + npanelHref(domain.application_port || '-') + ' · ' + npanelHref(domain.target_service || '-') + '</div></td>'
      + '<td><span class="np-cp-pill">' + npanelAddIcon(present ? 'checkmark' : 'clock', 12, 'DF414F') + ' ' + (present ? 'Route Present' : 'Route Missing') + '</span></td>'
      + '<td><div class="np-cp-actions">'
        + '<button type="button" class="np-cp-btn" onclick="npanelPreviewRouting(' + domain.id + ')">' + npanelAddIcon('route', 13, 'DF414F') + ' Preview</button>'
        + '<button type="button" class="np-cp-btn" onclick="npanelOpenDns(' + domain.id + ')">' + npanelAddIcon('dns', 13, 'DF414F') + ' DNS</button>'
        + '<button type="button" class="np-cp-btn" onclick="npanelOpenWebsiteDashboard(' + domain.id + ')">' + npanelAddIcon('settings', 13, 'DF414F') + ' Manage</button>'
      + '</div><div id="npanel-routing-' + domain.id + '" class="np-cp-note" style="display:none;margin-top:8px"></div></td>'
      + '</tr>';
  }).join('');

  main.innerHTML = '<div class="np-cp-wrap">'
    + '<div class="np-cp-head">'
      + '<div>'
        + '<div class="np-cp-crumb"><button type="button" onclick="npanelGo(\'tunnel\')">Cloudflare Tunnel</button><span>/</span><span>Tunnel Routes</span></div>'
        + '<h3 class="np-cp-title">' + npanelAddIcon('route', 22, 'DF414F') + ' Tunnel Routes</h3>'
        + '<p class="np-cp-sub">Preview and apply Nginx virtual host and Cloudflare Tunnel ingress routing per domain.</p>'
      + '</div>'
      + '<div class="np-cp-actions">'
        + '<button type="button" class="np-cp-btn" onclick="npanelLoad()">' + npanelAddIcon('refresh', 14, 'DF414F') + ' Refresh</button>'
        + '<button type="button" class="np-cp-btn" onclick="npanelGo(\'tunnel\')">' + npanelAddIcon('connected', 14, 'DF414F') + ' Tunnel Inventory</button>'
        + '<button type="button" class="np-cp-btn" onclick="npanelGo(\'hosting\')">' + npanelAddIcon('settings', 14, 'DF414F') + ' Hosting Config</button>'
      + '</div>'
    + '</div>'
    + '<div class="np-cp-kpis">'
      + '<div class="np-cp-kpi"><div class="np-cp-kpi-top"><span class="np-cp-kpi-label">Tunnel Service</span>' + npanelAddIcon('server', 18, 'DF414F') + '</div><div class="np-cp-kpi-val">' + npanelHref((inventory.service || {}).status || 'unknown') + '</div><div class="np-cp-kpi-note">cloudflared systemd unit</div></div>'
      + '<div class="np-cp-kpi"><div class="np-cp-kpi-top"><span class="np-cp-kpi-label">Tunnel ID</span>' + npanelAddIcon('lock', 18, 'DF414F') + '</div><div class="np-cp-kpi-val" style="font-size:14px">' + npanelHref(configuration.tunnelId || 'not detected') + '</div><div class="np-cp-kpi-note">' + (configuration.detected ? 'Configuration found' : 'Configuration not found') + '</div></div>'
      + '<div class="np-cp-kpi"><div class="np-cp-kpi-top"><span class="np-cp-kpi-label">Ingress Routes</span>' + npanelAddIcon('route', 18, 'DF414F') + '</div><div class="np-cp-kpi-val">' + configuredHosts.filter(Boolean).length + '</div><div class="np-cp-kpi-note">Configured hostnames</div></div>'
      + '<div class="np-cp-kpi"><div class="np-cp-kpi-top"><span class="np-cp-kpi-label">Fallback Route</span>' + npanelAddIcon('security-shield', 18, 'DF414F') + '</div><div class="np-cp-kpi-val">' + (configuration.hasFallbackRoute ? 'Present' : 'Missing') + '</div><div class="np-cp-kpi-note">http_status:404 fallback</div></div>'
    + '</div>'
    + '<section class="np-cp-card">'
      + '<div class="np-cp-card-head"><h4 class="np-cp-card-title">' + npanelAddIcon('web', 16, 'DF414F') + ' Domain Routing (' + npanelDomains.length + ')</h4>'
        + '<div class="np-cp-actions">'
          + '<input type="search" class="np-cp-input" style="width:200px" placeholder="Filter domain..." value="' + npanelHref(npanelTunnelRoutesQuery) + '" oninput="npanelTunnelRoutesQuery=this.value;npanelTunnelRoutesFilter()">'
          + '<select class="np-cp-select" style="width:auto" onchange="npanelTunnelRoutesStatus=this.value;npanelTunnelRoutesFilter()">'
            + '<option value="all"' + (npanelTunnelRoutesStatus === 'all' ? ' selected' : '') + '>All Routes</option>'
            + '<option value="present"' + (npanelTunnelRoutesStatus === 'present' ? ' selected' : '') + '>Route Present</option>'
            + '<option value="missing"' + (npanelTunnelRoutesStatus === 'missing' ? ' selected' : '') + '>Route Missing</option>'
          + '</select>'
        + '</div>'
      + '</div>'
      + (rows
        ? '<div class="np-table-wrap"><table class="np-cp-table"><thead><tr><th>Domain</th><th>Tunnel State</th><th>Preview &amp; Apply</th></tr></thead><tbody id="np-tr-tbody">' + rows + '</tbody></table></div>'
        : '<div class="np-cp-card-body"><div class="np-cp-note">No managed domains.</div></div>')
    + '</section>'
    + '<div class="np-cp-note">Apply is a live write: it copies a generated Nginx and cloudflared configuration, tests Nginx, reloads Nginx, and restarts cloudflared using whitelisted commands.</div>'
  + '</div>';
}

NPanelMenus.register('tunnel-routes', npanelRenderTunnelRoutes);
