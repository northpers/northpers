async function npanelRenderHealthCheck(main) {
  var response = await api('/api/admin/npanel/health-check');
  if (!response.success || !response.health) throw new Error(response.message || 'Health check unavailable');
  var health = response.health;
  var summary = health.summary || {};
  main.innerHTML = '<div class="np-hd np-hd-utility">'
    + '<div class="np-hd-toolbar"><div><strong class="np-hd-utility-title">Health Check</strong><div class="np-hd-card-sub">Read-only inspection of the current nPanel host.</div></div><div class="np-hd-actions"><button type="button" class="np-hd-btn" onclick="npanelLoad()">Run Again</button></div></div>'
    + '<div class="np-hd-kpis"><div class="np-hd-kpi"><div class="np-hd-kpi-label">Healthy</div><div class="np-hd-kpi-val">' + npanelHref(summary.ok || 0) + '</div><div class="np-hd-kpi-note">Checks passing</div></div><div class="np-hd-kpi"><div class="np-hd-kpi-label">Warnings</div><div class="np-hd-kpi-val">' + npanelHref(summary.warn || 0) + '</div><div class="np-hd-kpi-note">Needs attention</div></div><div class="np-hd-kpi"><div class="np-hd-kpi-label">Total Checks</div><div class="np-hd-kpi-val">' + npanelHref(summary.total || 0) + '</div><div class="np-hd-kpi-note">Generated ' + npanelHref(npanelFormatDate(health.generatedAt)) + '</div></div></div>'
    + '<section class="np-hd-card np-hd-utility-card"><div class="np-hd-card-head"><h3 class="np-hd-card-title">System Checks</h3><span class="np-hd-card-sub">No changes are made</span></div><div class="np-hd-card-body"><div class="np-health-list">'
    + (health.checks || []).map(function(check) {
      return '<div class="np-health-row"><div><strong>' + npanelHref(check.label) + '</strong><small>' + npanelHref(check.detail) + '</small></div><span class="np-health-state ' + npanelHealthStatusClass(check.status) + '">' + npanelHref(check.status) + '</span></div>';
    }).join('')
    + '</div></div></section></div>';
}

NPanelMenus.register('health-check', npanelRenderHealthCheck);
