async function npanelRenderLogs(main) {
  var response = await api('/api/admin/npanel/logs?lines=' + encodeURIComponent(npanelLogLines));
  if (!response.success) throw new Error(response.message || 'Logs are unavailable');
  var logs = response.logs || {};
  var actionRows = (logs.actionLogs || []).map(function(item) {
    return '<tr><td>' + npanelHref(item.created_at ? npanelFormatDate(item.created_at) : '-') + '</td><td>' + npanelHref(item.admin_username || 'system') + '</td><td>' + npanelHref(item.action) + '</td><td style="overflow-wrap:anywhere">' + npanelHref(item.target || '') + '</td><td>' + npanelHref(item.ip || '') + '</td></tr>';
  }).join('');
  main.innerHTML = '<div class="np-panel"><div class="np-panel-head"><h3 class="np-panel-title">Web server logs</h3><div class="np-actions">'
    + '<button id="npanel-logs-restore" type="button" class="btn btn-outline btn-sm" style="display:none" onclick="npanelLogWinRestoreAll()">Show Logs</button>'
    + '<select id="npanel-log-lines" style="padding:7px 9px;border:1px solid #e5e7eb;border-radius:8px;font-size:12px" onchange="npanelLogLines=Number(this.value);npanelLoad()">'
      + [50, 100, 200, 500].map(function(lines) { return '<option value="' + lines + '"' + (Number(npanelLogLines) === lines ? ' selected' : '') + '>' + lines + ' lines</option>'; }).join('')
    + '</select><button class="btn btn-outline btn-sm" onclick="npanelLoad()">Refresh</button></div></div>'
    + '<div class="np-small">Access: ' + npanelHref((logs.paths && logs.paths.access) || '') + ' · Error: ' + npanelHref((logs.paths && logs.paths.error) || '') + '</div>'
    + '<div class="np-split" style="margin-top:12px">'
      + npanelRenderLogWindow('Access log', logs.access || 'Log file is not readable or is empty.')
      + npanelRenderLogWindow('Error log', logs.error || 'Log file is not readable or is empty.')
    + '</div></div>'
    + '<div class="np-panel"><div class="np-panel-head"><h3 class="np-panel-title">Administrator activity</h3></div>'
    + (actionRows
      ? '<div class="np-table-wrap"><table><thead><tr><th>Time</th><th>Admin</th><th>Action</th><th>Target</th><th>IP</th></tr></thead><tbody>' + actionRows + '</tbody></table></div>'
      : '<div class="np-empty">No administrator actions have been recorded.</div>')
    + '</div>';
}

NPanelMenus.register('logs', npanelRenderLogs);
NPanelMenus.register('log-center', npanelRenderLogs);
