async function npanelRenderServerUpdates(main) {
  var response = await api('/api/admin/npanel/server-updates');
  if (!response.success || !response.updates) throw new Error(response.message || 'Server update data unavailable');
  var updates = response.updates;
  var state = updates.packageManager ? (updates.updates > 0 ? 'Updates available' : 'Up to date') : 'Not detected';
  main.innerHTML = '<div class="np-hd np-hd-utility">'
    + '<div class="np-hd-toolbar"><div><strong class="np-hd-utility-title">Server Updates</strong><div class="np-hd-card-sub">Read-only package inventory. No installation is performed.</div></div><div class="np-hd-actions"><button type="button" class="np-hd-btn" onclick="npanelLoad()">Check Again</button></div></div>'
    + '<div class="np-hd-kpis"><div class="np-hd-kpi"><div class="np-hd-kpi-label">Package Manager</div><div class="np-hd-kpi-val" style="font-size:22px">' + npanelHref(updates.packageManager || 'None') + '</div><div class="np-hd-kpi-note">Detected on host</div></div><div class="np-hd-kpi"><div class="np-hd-kpi-label">Available Updates</div><div class="np-hd-kpi-val">' + npanelHref(updates.updates || 0) + '</div><div class="np-hd-kpi-note">Read-only inventory</div></div><div class="np-hd-kpi"><div class="np-hd-kpi-label">Reboot</div><div class="np-hd-kpi-val" style="font-size:22px">' + (updates.rebootRequired ? 'Required' : 'Not required') + '</div><div class="np-hd-kpi-note">Kernel/system state</div></div></div>'
    + '<section class="np-hd-card np-hd-utility-card"><div class="np-hd-card-head"><h3 class="np-hd-card-title">Update Readiness</h3><span class="np-health-state ' + (updates.updates > 0 ? 'np-hd-health-warn' : 'np-hd-health-ok') + '">' + npanelHref(state) + '</span></div><div class="np-hd-card-body"><div class="np-hd-side-list"><div class="np-hd-side-row"><span class="np-hd-side-key">Package manager available</span><span class="np-hd-side-val">' + (updates.available ? 'Yes' : 'No') + '</span></div><div class="np-hd-side-row"><span class="np-hd-side-key">Reboot required</span><span class="np-hd-side-val">' + (updates.rebootRequired ? 'Yes' : 'No') + '</span></div></div><p class="np-hd-card-sub" style="margin:12px 0 0;line-height:1.5">' + npanelHref(updates.note) + '</p></div></section></div>';
}

NPanelMenus.register('server-updates', npanelRenderServerUpdates);
