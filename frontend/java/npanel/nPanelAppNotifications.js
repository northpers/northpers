async function npanelRenderNotifications(main) {
  var response = await api('/api/admin/npanel/health-check');
  if (!response.success || !response.health) throw new Error(response.message || 'Notifications unavailable');
  var checks = response.health.checks || [];
  var warnings = checks.filter(function(check) { return check.status === 'warn'; });
  main.innerHTML = '<div class="np-hd np-hd-utility">'
    + '<div class="np-hd-toolbar"><div><strong class="np-hd-utility-title">Notifications &amp; Alerts</strong><div class="np-hd-card-sub">Current operational signals from the server health check.</div></div><div class="np-hd-actions"><button type="button" class="np-hd-btn" onclick="npanelGo(\'health-check\')">Open Health Check</button></div></div>'
    + '<section class="np-hd-card np-hd-utility-card"><div class="np-hd-card-head"><h3 class="np-hd-card-title">Active Alerts</h3><span class="np-hd-card-sub">' + npanelHref(warnings.length) + ' warning(s)</span></div><div class="np-hd-card-body">'
    + (warnings.length ? '<div class="np-health-list">' + warnings.map(function(check) { return '<div class="np-health-row"><div><strong>' + npanelHref(check.label) + '</strong><small>' + npanelHref(check.detail) + '</small></div><span class="np-health-state np-hd-health-warn">Attention</span></div>'; }).join('') + '</div>' : '<div class="np-hd-empty">No active warnings. The current health checks are within the configured baseline.</div>')
    + '</div></section></div>';
}

NPanelMenus.register('notifications', npanelRenderNotifications);
