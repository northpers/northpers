async function npanelRenderHosting(main) {
  var response = await api('/api/admin/npanel/hosting');
  if (!response.success) throw new Error(response.message || 'Hosting configuration is unavailable');
  var hosting = response.hosting || {};
  npanelHostingState.hosting = hosting;
  var nginx = hosting.nginx || {};
  var cloudflared = hosting.cloudflared || {};
  var runtime = hosting.runtime || {};
  var services = hosting.services || {};
  var routes = cloudflared.routes || [];
  var pm2 = runtime.pm2 || [];
  var portsList = (runtime.listeningPorts && runtime.listeningPorts.length) ? runtime.listeningPorts.join(', ') : (hosting.applicationPort || '-');

  var routeRows = routes.map(function(route) {
    var service = route.service || {};
    var target = route.rawService || (service.kind ? service.kind + '://' + (service.host || 'localhost') + ':' + (service.port || '?') : 'fallback');
    var reachable = route.reachable;
    var healthText = reachable === true ? 'Reachable' : (reachable === false ? 'Port Closed' : 'N/A');
    var dotCls = reachable === false ? 'np-host-dot is-off' : 'np-host-dot';
    var hay = (String(route.hostname || '') + ' ' + String(target || '')).toLowerCase();
    var hidden = npanelHostingState.tunnelSearch && hay.indexOf(npanelHostingState.tunnelSearch) === -1 ? ' style="display:none"' : '';
    return '<tr data-route="' + npanelHref(hay) + '"' + hidden + '>'
      + '<td><div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">'
        + '<span class="np-host-mono" style="font-weight:700">' + npanelHref(route.hostname || 'fallback') + '</span>'
        + '<button type="button" class="np-clean-btn np-clean-btn-sm np-clean-btn-ghost" title="Copy hostname" onclick="navigator.clipboard&&navigator.clipboard.writeText(\'' + npanelHref(route.hostname) + '\')">' + npanelAddIcon('copy', 12, 'DF414F') + '</button>'
        + '<a class="np-clean-btn np-clean-btn-sm np-clean-btn-ghost" href="https://' + npanelHref(route.hostname) + '" target="_blank" rel="noopener" title="Open">' + npanelAddIcon('external-link', 12, 'DF414F') + '</a>'
      + '</div></td>'
      + '<td class="np-host-mono">' + npanelHref(target) + (route.noTLSVerify ? ' <span class="np-small">(noTLSVerify)</span>' : '') + '</td>'
      + '<td><span class="np-host-status"><span class="' + dotCls + '"></span>' + healthText + '</span></td>'
      + '<td><div class="np-clean-actions">'
        + '<button type="button" class="np-clean-btn np-clean-btn-sm" onclick="npanelHostOpenRouteModal(\'' + npanelHref(route.hostname) + '\')">' + npanelAddIcon('edit', 12, 'DF414F') + ' Edit</button>'
        + '<button type="button" class="np-clean-btn np-clean-btn-sm" onclick="npanelHostDeleteRoute(\'' + npanelHref(route.hostname) + '\')">' + npanelAddIcon('trash', 12, 'DF414F') + ' Delete</button>'
      + '</div></td>'
    + '</tr>';
  }).join('');

  var pm2Rows = pm2.map(function(proc) {
    var online = proc.status === 'online';
    var nextAction = online ? 'stop' : 'start';
    var nextLabel = online ? 'Stop' : 'Start';
    return '<tr>'
      + '<td><strong class="np-host-mono">' + npanelHref(proc.name) + '</strong><div class="np-small">PID ' + npanelHref(proc.pid || '-') + '</div></td>'
      + '<td class="np-host-mono">' + npanelHref(proc.port || '-') + '</td>'
      + '<td>' + npanelHostFormatUptime(proc.uptime) + '</td>'
      + '<td>' + npanelFormatBytes(proc.memory) + ' <span class="np-small">(' + npanelHref(proc.cpu) + '%)</span></td>'
      + '<td><span class="np-host-status"><span class="np-host-dot' + (online ? '' : ' is-off') + '"></span>' + npanelHref(proc.status || 'unknown') + '</span></td>'
      + '<td><div class="np-clean-actions">'
        + '<button type="button" class="np-clean-btn np-clean-btn-sm" onclick="npanelHostOpenEnvModal()">' + npanelAddIcon('settings', 12, 'DF414F') + ' Env</button>'
        + '<button type="button" class="np-clean-btn np-clean-btn-sm" onclick="npanelHostOpenLogModal(\'pm2:' + npanelHref(proc.name) + '\',\'PM2: ' + npanelHref(proc.name) + '\')">' + npanelAddIcon('console', 12, 'DF414F') + ' Logs</button>'
        + '<button type="button" class="np-clean-btn np-clean-btn-sm" onclick="npanelHostControlPm2(\'' + npanelHref(proc.name) + '\',\'restart\')">' + npanelAddIcon('refresh', 12, 'DF414F') + ' Restart</button>'
        + '<button type="button" class="np-clean-btn np-clean-btn-sm" onclick="npanelHostControlPm2(\'' + npanelHref(proc.name) + '\',\'' + nextAction + '\')">' + npanelAddIcon(online ? 'stop' : 'play', 12, 'DF414F') + ' ' + nextLabel + '</button>'
      + '</div></td>'
    + '</tr>';
  }).join('');

  var nginxSitesHtml = (nginx.sites || []).map(function(site) {
    return '<span class="np-clean-badge" style="background:#FFFFFF;border:1px solid #E5E7EB;color:#000000">'
      + '<span class="np-host-dot' + (site.enabled ? '' : ' is-off') + '"></span> '
      + '<span class="np-host-mono">' + npanelHref(site.name) + '</span>'
      + ' (' + (site.enabled ? 'enabled' : 'disabled') + ')'
    + '</span>';
  }).join(' ');

  main.innerHTML = '<div class="np-clean-page np-host-page">'
    + '<div class="np-clean-header">'
      + '<div>'
        + '<div class="np-clean-crumb"><span>Infrastructure</span><span>/</span><span>Hosting Configuration</span></div>'
        + '<h3 class="np-clean-title">' + '<img src="/public/image/Perspective.png" alt="" width="22" height="22" style="width:22px;height:22px;display:inline-block;vertical-align:middle;flex-shrink:0" loading="lazy">' + ' Hosting Configuration</h3>'
        + '<p class="np-clean-sub">Manage Nginx server blocks, Cloudflare Tunnel ingress routes, and Node.js runtimes.</p>'
      + '</div>'
      + '<div class="np-clean-actions">'
        + '<button type="button" class="np-clean-btn" onclick="npanelLoad()">' + npanelAddIcon('refresh', 15, 'DF414F') + ' Refresh Status</button>'
        + '<button type="button" class="np-clean-btn np-clean-btn-pri" onclick="npanelHostOpenRouteModal()">' + npanelAddIcon('plus', 15, 'FFFFFF') + ' Add Ingress Route</button>'
      + '</div>'
    + '</div>'

    + '<div class="np-host-cards">'
      + '<div class="np-host-card ' + (npanelHostingState.activeCard === 'nginx' ? 'is-active' : '') + '" data-card="nginx" onclick="npanelHostSelectCard(\'nginx\',\'np-host-sec-nginx\')">'
        + '<div class="np-host-card-top"><span class="np-host-card-label">NGINX</span>' + npanelAddIcon('server', 18, 'DF414F') + '</div>'
        + '<div class="np-host-card-val"><span class="np-host-dot' + (services.nginx === 'active' ? '' : ' is-off') + '"></span>' + npanelHref(services.nginx === 'active' ? 'Active' : (services.nginx || 'Unknown')) + '</div>'
        + '<div class="np-host-card-sub np-host-mono">' + npanelHref(nginx.path || 'not detected') + '</div>'
        + '<div class="np-clean-actions" style="margin-top:auto" onclick="event.stopPropagation()">'
          + '<button type="button" class="np-clean-btn np-clean-btn-sm" onclick="npanelHostServiceAction(\'nginx\',\'reload\')">' + npanelAddIcon('refresh', 12, 'DF414F') + ' Reload</button>'
          + '<button type="button" class="np-clean-btn np-clean-btn-sm" onclick="npanelHostServiceAction(\'nginx\',\'restart\')">Restart</button>'
        + '</div>'
      + '</div>'

      + '<div class="np-host-card ' + (npanelHostingState.activeCard === 'tunnel' ? 'is-active' : '') + '" data-card="tunnel" onclick="npanelHostSelectCard(\'tunnel\',\'np-host-sec-tunnel\')">'
        + '<div class="np-host-card-top"><span class="np-host-card-label">CLOUDFLARE TUNNEL</span>' + npanelAddIcon('cloud', 18, 'DF414F') + '</div>'
        + '<div class="np-host-card-val"><span class="np-host-dot' + (services.cloudflared === 'active' ? '' : ' is-off') + '"></span>' + npanelHref(services.cloudflared === 'active' ? 'Active' : (services.cloudflared || 'Unknown')) + '</div>'
        + '<div class="np-host-card-sub np-host-mono">' + npanelHref(cloudflared.path || 'not detected') + '</div>'
        + '<div class="np-clean-actions" style="margin-top:auto" onclick="event.stopPropagation()">'
          + '<button type="button" class="np-clean-btn np-clean-btn-sm" onclick="npanelHostServiceAction(\'cloudflared\',\'restart\')">' + npanelAddIcon('refresh', 12, 'DF414F') + ' Restart Daemon</button>'
          + '<button type="button" class="np-clean-btn np-clean-btn-sm" onclick="npanelHostOpenLogModal(\'cloudflared\',\'Cloudflared Logs\')">Logs</button>'
        + '</div>'
      + '</div>'

      + '<div class="np-host-card ' + (npanelHostingState.activeCard === 'ports' ? 'is-active' : '') + '" data-card="ports" onclick="npanelHostSelectCard(\'ports\',\'np-host-sec-pm2\')">'
        + '<div class="np-host-card-top"><span class="np-host-card-label">ACTIVE PORTS</span>' + npanelAddIcon('plug', 18, 'DF414F') + '</div>'
        + '<div class="np-host-card-val np-host-mono" style="font-size:13px">' + npanelHref(portsList) + '</div>'
        + '<div class="np-host-card-sub">' + pm2.length + ' PM2 process(es)</div>'
        + '<div class="np-clean-actions" style="margin-top:auto">'
          + '<button type="button" class="np-clean-btn np-clean-btn-sm" onclick="event.stopPropagation();npanelHostSelectCard(\'ports\',\'np-host-sec-pm2\')">' + npanelAddIcon('services', 12, 'DF414F') + ' Manage Processes</button>'
        + '</div>'
      + '</div>'

      + '<div class="np-host-card ' + (npanelHostingState.activeCard === 'runtime' ? 'is-active' : '') + '" data-card="runtime" onclick="npanelHostSelectCard(\'runtime\',\'np-host-sec-pm2\')">'
        + '<div class="np-host-card-top"><span class="np-host-card-label">NODE RUNTIME</span>' + npanelAddIcon('code', 18, 'DF414F') + '</div>'
        + '<div class="np-host-card-val np-host-mono">' + npanelHref(runtime.node || '-') + '</div>'
        + '<div class="np-host-card-sub">user: ' + npanelHref(runtime.user || '-') + '</div>'
        + '<div class="np-clean-actions" style="margin-top:auto" onclick="event.stopPropagation()">'
          + '<button type="button" class="np-clean-btn np-clean-btn-sm" onclick="npanelHostOpenLogModal(\'nginx-error\',\'Nginx Error Log\')">' + npanelAddIcon('console', 12, 'DF414F') + ' View Live Logs</button>'
          + '<button type="button" class="np-clean-btn np-clean-btn-sm" onclick="npanelHostOpenEnvModal()">.env</button>'
        + '</div>'
      + '</div>'
    + '</div>'

    + '<div id="np-host-sec-nginx" class="np-host-box">'
      + '<div class="np-clean-section-title"><span>NGINX CONFIGURATION</span><div class="np-clean-actions">'
        + '<button type="button" class="np-clean-btn np-clean-btn-sm" onclick="npanelNginxTest()">' + npanelAddIcon('checkmark', 13, 'DF414F') + ' Test Config</button>'
        + '<button type="button" class="np-clean-btn np-clean-btn-sm" onclick="npanelNginxReload()">' + npanelAddIcon('refresh', 13, 'DF414F') + ' Reload Nginx</button>'
        + '<button type="button" class="np-clean-btn np-clean-btn-sm" onclick="npanelHostOpenLogModal(\'nginx-error\',\'Nginx Error Log\')">' + npanelAddIcon('console', 13, 'DF414F') + ' Error Log</button>'
        + '<button type="button" class="np-clean-btn np-clean-btn-sm np-clean-btn-pri" onclick="npanelHostingState.showNginxEditor=!npanelHostingState.showNginxEditor;var el=document.getElementById(\'np-host-nginx-editor-wrap\');if(el)el.style.display=npanelHostingState.showNginxEditor?\'block\':\'none\'">' + npanelAddIcon('edit', 13, 'FFFFFF') + ' Edit Virtual Host</button>'
      + '</div></div>'
      + '<div class="np-host-sum-grid">'
        + '<div class="np-host-sum"><div class="np-host-sum-k">Server Names</div><div class="np-host-sum-v">' + (nginx.serverNames || []).length + '</div><div class="np-host-sum-s np-host-mono">' + npanelHref((nginx.serverNames || []).join(', ') || 'none') + '</div></div>'
        + '<div class="np-host-sum"><div class="np-host-sum-k">Document Roots</div><div class="np-host-sum-v">' + (nginx.roots || []).length + '</div><div class="np-host-sum-s np-host-mono">' + npanelHref((nginx.roots || []).join(', ') || 'none') + '</div></div>'
        + '<div class="np-host-sum"><div class="np-host-sum-k">Listeners</div><div class="np-host-sum-v">' + (nginx.listens || []).length + '</div><div class="np-host-sum-s np-host-mono">' + npanelHref((nginx.listens || []).join(', ') || 'none') + '</div></div>'
      + '</div>'
      + (nginxSitesHtml ? '<div class="np-clean-actions" style="margin-bottom:10px">' + nginxSitesHtml + '</div>' : '')
      + '<div id="npanel-nginx-output"></div>'
      + '<div id="np-host-nginx-editor-wrap" style="display:' + (npanelHostingState.showNginxEditor ? 'block' : 'none') + ';margin-top:10px">'
        + '<textarea id="np-host-nginx-textarea" class="np-host-editor">' + npanelHref(nginx.config || '') + '</textarea>'
        + '<div class="np-clean-actions" style="margin-top:8px;justify-content:flex-end">'
          + '<button type="button" class="np-clean-btn np-clean-btn-sm" onclick="npanelNginxTest()">' + npanelAddIcon('checkmark', 13, 'DF414F') + ' Test Config (nginx -t)</button>'
          + '<button type="button" class="np-clean-btn np-clean-btn-sm np-clean-btn-pri" onclick="npanelHostSaveNginxConfig()">' + npanelAddIcon('save', 13, 'FFFFFF') + ' Save &amp; Reload</button>'
        + '</div>'
      + '</div>'
    + '</div>'

    + '<div id="np-host-sec-tunnel" class="np-host-box">'
      + '<div class="np-clean-section-title"><span>CLOUDFLARE TUNNEL INGRESS ROUTES</span><div class="np-clean-actions">'
        + '<span class="np-small np-host-mono">ID: ' + npanelHref(cloudflared.tunnelId || 'not detected') + '</span>'
        + (cloudflared.tunnelId ? '<button type="button" class="np-clean-btn np-clean-btn-sm" onclick="navigator.clipboard&&navigator.clipboard.writeText(\'' + npanelHref(cloudflared.tunnelId) + '\')">' + npanelAddIcon('copy', 12, 'DF414F') + '</button>' : '')
      + '</div></div>'
      + '<div class="np-clean-actions" style="justify-content:space-between;margin-bottom:10px">'
        + '<input type="search" class="np-host-input" style="flex:1;min-width:220px" placeholder="Filter hostname or port..." value="' + npanelHref(npanelHostingState.tunnelSearch) + '" oninput="npanelHostFilterRoutes(this.value)">'
        + '<div class="np-clean-actions">'
          + '<input id="np-host-fallback-input" type="text" class="np-host-input np-host-mono" style="width:170px" value="' + npanelHref(cloudflared.fallbackService || 'http_status:404') + '" title="Fallback rule">'
          + '<button type="button" class="np-clean-btn np-clean-btn-sm" onclick="npanelHostSaveFallback()">Save Fallback</button>'
          + '<button type="button" class="np-clean-btn np-clean-btn-sm np-clean-btn-pri" onclick="npanelHostOpenRouteModal()">' + npanelAddIcon('plus', 13, 'FFFFFF') + ' Add Route</button>'
        + '</div>'
      + '</div>'
      + '<div id="np-host-tunnel-msg"></div>'
      + '<div class="np-table-wrap"><table class="np-clean-table"><thead><tr><th>Hostname</th><th>Service Target</th><th>Port Health</th><th>Actions</th></tr></thead><tbody id="np-host-tunnel-tbody">'
        + (routeRows || '<tr><td colspan="4" class="np-empty">No ingress routes configured.</td></tr>')
      + '</tbody></table></div>'
    + '</div>'

    + '<div id="np-host-sec-pm2" class="np-host-box">'
      + '<div class="np-clean-section-title"><span>APPLICATION RUNTIME &amp; PROCESSES (PM2)</span><div class="np-clean-actions">'
        + '<button type="button" class="np-clean-btn np-clean-btn-sm" onclick="npanelHostOpenEnvModal()">' + npanelAddIcon('settings', 13, 'DF414F') + ' Edit .env</button>'
      + '</div></div>'
      + '<div id="np-host-pm2-msg"></div>'
      + '<div class="np-table-wrap"><table class="np-clean-table"><thead><tr><th>Process Name</th><th>Port</th><th>Uptime</th><th>Memory / CPU</th><th>Status</th><th>Actions</th></tr></thead><tbody>'
        + (pm2Rows || '<tr><td colspan="6" class="np-empty">No PM2 processes reported.</td></tr>')
      + '</tbody></table></div>'
    + '</div>'
    + '<div id="np-host-modal-root"></div>'
  + '</div>';
}

NPanelMenus.register('hosting', npanelRenderHosting);
