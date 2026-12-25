async function npanelRenderCron(main) {
  var response = await api('/api/admin/npanel/cron');
  if (!response.success) throw new Error(response.message || 'Cron status is unavailable');
  var cron = response.cron || {};
  var entries = cron.entries || [];
  var rows = entries.map(function(entry) {
    return '<tr><td><code>' + npanelHref(entry.schedule || '-') + '</code></td><td style="overflow-wrap:anywhere">' + npanelHref(entry.command || '-') + '</td><td>' + (entry.managed ? 'managed' : 'external') + '</td></tr>';
  }).join('');
  main.innerHTML = '<div class="np-panel"><div class="np-panel-head"><h3 class="np-panel-title">Administrator crontab</h3><button class="btn btn-outline btn-sm" onclick="npanelLoad()">Refresh</button></div>'
    + '<div class="np-grid">' + npanelKpi('User', cron.user || 'unknown', 'Current process user') + npanelKpi('Readable', cron.readable ? 'Yes' : 'No', 'crontab -l', cron.readable ? '#15803d' : '#b45309') + npanelKpi('Entries', entries.length, 'Non-comment lines') + '</div>'
    + '<div class="np-note" style="margin-top:12px">' + npanelHref(cron.note || 'Cron is read-only in nPanel.') + '</div>'
    + (rows
      ? '<div class="np-table-wrap" style="margin-top:12px"><table><thead><tr><th>Schedule</th><th>Command</th><th>Source</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
      : '<div class="np-empty">No crontab entries were reported.</div>')
    + '</div>';
}

NPanelMenus.register('cron', npanelRenderCron);
NPanelMenus.register('scheduled-tasks', npanelRenderCron);
