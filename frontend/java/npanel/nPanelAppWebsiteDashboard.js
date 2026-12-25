async function npanelRenderWebsiteDashboard(main, id) {
  if (!id) {
    npanelGo('websites');
    return;
  }
  var period = npanelActiveWebsiteChartPeriod || '24h';
  var results = await Promise.allSettled([
    api('/api/admin/domains/' + encodeURIComponent(id)),
    api('/api/admin/domains/' + encodeURIComponent(id) + '/subdomains'),
    api('/api/admin/npanel/domains/' + encodeURIComponent(id) + '/routing'),
    api('/api/admin/npanel/hosting'),
    api('/api/admin/npanel/websites/' + encodeURIComponent(id) + '/metrics?period=' + encodeURIComponent(period))
  ]);
  var detailRes = results[0];
  if (detailRes.status !== 'fulfilled' || !detailRes.value || !detailRes.value.success || !detailRes.value.domain) {
    var msg = (detailRes.status === 'rejected' && detailRes.reason && detailRes.reason.message)
      || (detailRes.value && detailRes.value.message)
      || 'Could not load website details';
    throw new Error(msg);
  }
  var domain = detailRes.value.domain;
  var activity = Array.isArray(detailRes.value.activity) ? detailRes.value.activity : [];
  var subdomains = (results[1].status === 'fulfilled' && results[1].value && results[1].value.success)
    ? (results[1].value.subdomains || []) : [];
  var routingPreview = (results[2].status === 'fulfilled' && results[2].value && results[2].value.success)
    ? results[2].value.preview : null;
  var hostingInfo = (results[3].status === 'fulfilled' && results[3].value && results[3].value.success)
    ? results[3].value.hosting : null;
  var metrics = (results[4].status === 'fulfilled' && results[4].value && results[4].value.success)
    ? results[4].value.metrics : null;

  npanelWmLastContext = { domain: domain, hosting: hostingInfo, metrics: metrics, subdomains: subdomains };

  var nginxRoots = (hostingInfo && hostingInfo.nginx && Array.isArray(hostingInfo.nginx.roots)) ? hostingInfo.nginx.roots : [];
  var docRoot = (metrics && metrics.disk && metrics.disk.path) || domain.document_root || nginxRoots[0] || (hostingInfo && hostingInfo.applicationRoot) || 'Not configured';
  var nginxState = hostingInfo && hostingInfo.services ? hostingInfo.services.nginx : '';
  var webServer = nginxState ? ('Nginx (' + nginxState + ')') : 'Nginx';
  var nodeVersion = hostingInfo && hostingInfo.runtime ? hostingInfo.runtime.node : '';
  var runtime = domain.php_version || domain.runtime_version || domain.runtime || domain.node_version || (nodeVersion ? ('Node.js ' + nodeVersion) : 'Not configured');
  var sslLabel = domain.ssl_status ? npanelWebsiteServiceStatusLabel(domain.ssl_status) : 'Not configured';
  var cfLabel = domain.cloudflare_zone_id
    ? (domain.cloudflare_status ? npanelWebsiteServiceStatusLabel(domain.cloudflare_status) : 'Zone linked')
    : 'Not configured';
  var tunnelLabel = (routingPreview && routingPreview.tunnelConfigured)
    ? 'Configured'
    : (domain.tunnel_status ? npanelWebsiteServiceStatusLabel(domain.tunnel_status) : 'Not configured');
  var serverIp = domain.server_ip || (hostingInfo && hostingInfo.serverIp) || window.location.hostname || 'Not configured';
  var lastDeployment = domain.last_deployed_at ? npanelFormatDate(domain.last_deployed_at) : (activity[0] ? npanelFormatDate(activity[0].created_at) : 'Not configured');
  var tab = npanelActiveWebsiteTab || 'overview';
  var domainId = Number(domain.id);

  var diskBytes = metrics && metrics.disk ? metrics.disk.diskBytes : null;
  var fileCount = metrics && metrics.disk ? metrics.disk.fileCount : null;
  var dbSizeBytes = metrics && metrics.database ? metrics.database.sizeBytes : null;
  var dbTableCount = metrics && metrics.database ? metrics.database.tableCount : 0;
  var pm2Proc = metrics && metrics.pm2 ? metrics.pm2 : null;
  var traffic = metrics && metrics.traffic ? metrics.traffic : null;

  var tabBody = '';
  if (tab === 'resources') {
    var periodButtons = [
      ['24h', 'Last 24 Hours'],
      ['7d', 'Last 7 Days'],
      ['30d', 'Last 30 Days'],
      ['custom', 'Custom Date Range']
    ].map(function(opt) {
      return '<button type="button" class="np-wm-period-btn' + (period === opt[0] ? ' active' : '') + '" onclick="npanelSwitchWebsitePeriod(\'' + opt[0] + '\')">' + opt[1] + '</button>';
    }).join('');

    var hasChartSeries = traffic && Array.isArray(traffic.series) && traffic.series.length > 0;
    var topPathRows = (traffic && traffic.topPaths && traffic.topPaths.length)
      ? traffic.topPaths.map(function(item) {
          return '<div class="np-wm-side-row"><span class="np-wm-side-key">' + npanelHref(item.path) + '</span><span class="np-wm-side-val">' + item.hits + ' hits</span></div>';
        }).join('')
      : '<div class="np-small">No Nginx access log paths recorded in this window.</div>';

    tabBody = '<div style="display:grid;gap:14px">'
      + '<div class="np-panel" style="border-radius:0 0 5px 5px;margin:0">'
        + '<div class="np-panel-head"><h3 class="np-panel-title">Resource Monitoring</h3><span class="np-small">Measured from server filesystem, MySQL, PM2 &amp; Nginx logs</span></div>'
        + '<div class="np-wm-metrics-grid" style="padding:14px">'
          + npanelWmMetricCard('Disk Usage', diskBytes !== null ? npanelFormatBytes(diskBytes) : 'Not configured', docRoot)
          + npanelWmMetricCard('File Count', fileCount !== null ? (fileCount.toLocaleString() + ' files') : 'Not configured', 'Measured up to depth 4 (excl. node_modules)')
          + npanelWmMetricCard('Database Size', dbSizeBytes !== null ? npanelFormatBytes(dbSizeBytes) : 'Not configured', dbTableCount + ' MySQL tables')
          + npanelWmMetricCard('Bandwidth Usage', traffic && traffic.bandwidthBytes !== null ? npanelFormatBytes(traffic.bandwidthBytes) : 'Not configured', 'From Nginx access log bytes')
          + npanelWmMetricCard('HTTP Requests', traffic && traffic.available ? String(traffic.totalRequests) : 'Not configured', traffic && traffic.available ? ('2xx: ' + traffic.statusCodes['2xx'] + ' · 4xx: ' + traffic.statusCodes['4xx'] + ' · 5xx: ' + traffic.statusCodes['5xx']) : 'Nginx access log unavailable')
          + npanelWmMetricCard('Response Time', 'Not configured', 'Enable $request_time in Nginx log_format')
          + npanelWmMetricCard('Error Rate', traffic && traffic.errorRate !== null ? (traffic.errorRate + '%') : 'Not configured', '4xx + 5xx ratio in Nginx access log')
          + npanelWmMetricCard('CPU Usage', pm2Proc && pm2Proc.cpu !== undefined ? (pm2Proc.cpu + '%') : 'Unsupported', pm2Proc ? ('PM2: ' + pm2Proc.name) : 'No matching PM2 process')
          + npanelWmMetricCard('Memory Usage', pm2Proc && pm2Proc.memory ? npanelFormatBytes(pm2Proc.memory) : 'Unsupported', pm2Proc ? ('Status: ' + pm2Proc.status) : 'No matching PM2 process')
        + '</div>'
      + '</div>'
      + '<div class="np-panel" style="margin:0">'
        + '<div class="np-wm-period-bar">'
          + '<div><strong style="font-size:13px;color:#111827">Historical Traffic &amp; Error Chart</strong><div class="np-small">Source: Nginx access log (' + npanelHref(period.toUpperCase()) + ')</div></div>'
          + '<div class="np-wm-period-btns">' + periodButtons + '</div>'
        + '</div>'
        + (hasChartSeries
          ? '<div class="np-wm-chart-wrap"><div class="np-wm-chart-box"><canvas id="np-wm-traffic-chart"></canvas></div>'
            + '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px">'
              + '<div class="np-wm-side-card"><div class="np-wm-side-head">Top Requested Paths</div><div class="np-wm-side-body">' + topPathRows + '</div></div>'
              + '<div class="np-wm-side-card"><div class="np-wm-side-head">HTTP Status Breakdown</div><div class="np-wm-side-body">'
                + '<div class="np-wm-side-row"><span class="np-wm-side-key">2xx Success</span><span class="np-wm-side-val">' + traffic.statusCodes['2xx'] + '</span></div>'
                + '<div class="np-wm-side-row"><span class="np-wm-side-key">3xx Redirect</span><span class="np-wm-side-val">' + traffic.statusCodes['3xx'] + '</span></div>'
                + '<div class="np-wm-side-row"><span class="np-wm-side-key">4xx Client Error</span><span class="np-wm-side-val">' + traffic.statusCodes['4xx'] + '</span></div>'
                + '<div class="np-wm-side-row"><span class="np-wm-side-key">5xx Server Error</span><span class="np-wm-side-val">' + traffic.statusCodes['5xx'] + '</span></div>'
              + '</div></div>'
            + '</div></div>'
          : '<div class="np-websites-empty">'
            + '<strong>No Nginx access log entries found for this window</strong>'
            + 'Logs are read from <code>/var/log/nginx/northline_access.log</code>. Open <strong>Server Monitoring</strong> or <strong>Access &amp; Error Logs</strong> for host-wide telemetry.'
            + '<div class="np-actions" style="justify-content:center;margin-top:12px">'
              + '<button type="button" class="btn btn-outline btn-sm" onclick="npanelGo(\'server\')">Open Server Monitoring</button>'
              + '<button type="button" class="btn btn-outline btn-sm" onclick="npanelGo(\'logs\')">Open Access &amp; Error Logs</button>'
            + '</div>'
          + '</div>')
      + '</div>'
    + '</div>';
  } else if (tab === 'domains') {
    var subRows = subdomains.length ? subdomains.map(function(sub) {
      return '<tr>'
        + '<td><strong>' + npanelHref(sub.hostname) + '</strong></td>'
        + '<td>' + npanelHref(sub.type || '-') + '</td>'
        + '<td style="max-width:260px;overflow-wrap:anywhere">' + npanelHref(sub.content || '-') + '</td>'
        + '<td>' + npanelStatusBadge(sub.status) + '</td>'
        + '</tr>';
    }).join('') : '<tr><td colspan="4" class="np-empty">No subdomains registered for this website yet.</td></tr>';

    tabBody = '<div class="np-panel" style="border-radius:0 0 5px 5px">'
      + '<div class="np-panel-head"><h3 class="np-panel-title">Subdomains &amp; Routing</h3>'
        + '<div class="np-actions">'
          + '<button type="button" class="btn btn-primary btn-sm" onclick="npanelOpenSubdomains(' + domainId + ')">Manage Subdomains</button>'
          + '<button type="button" class="btn btn-outline btn-sm" onclick="npanelOpenDns(' + domainId + ')">DNS Zone Editor</button>'
          + '<button type="button" class="btn btn-outline btn-sm" onclick="npanelGo(\'tunnel-routes\')">Tunnel Routes</button>'
        + '</div>'
      + '</div>'
      + '<div class="np-route-box" style="margin:14px">'
        + '<strong>Routing Preview:</strong> '
        + (routingPreview
          ? ('Nginx vhost: ' + npanelHref(routingPreview.nginxConfigured ? 'Configured' : 'Not configured')
            + ' · Tunnel ingress: ' + npanelHref(routingPreview.tunnelConfigured ? 'Configured' : 'Not configured')
            + ' · Target port: ' + npanelHref(routingPreview.effectivePort || domain.application_port || 'Not configured'))
          : 'Routing preview unavailable for this record.')
      + '</div>'
      + '<div class="np-table-wrap"><table><thead><tr><th>Hostname</th><th>Type</th><th>Target / Content</th><th>Status</th></tr></thead><tbody>' + subRows + '</tbody></table></div>'
      + '</div>';
  } else if (tab === 'activity') {
    var actRows = activity.length ? activity.map(function(item) {
      return '<tr>'
        + '<td><strong>' + npanelHref(item.action) + '</strong></td>'
        + '<td>' + npanelHref(item.admin_username || 'system') + '</td>'
        + '<td>' + npanelStatusBadge(item.execution_status) + '</td>'
        + '<td style="max-width:260px;overflow-wrap:anywhere">' + npanelHref(item.error_message || '-') + '</td>'
        + '<td>' + npanelHref(npanelFormatDate(item.created_at)) + '</td>'
        + '</tr>';
    }).join('') : '<tr><td colspan="5" class="np-empty">No activity recorded for this website yet.</td></tr>';

    tabBody = '<div class="np-panel" style="border-radius:0 0 5px 5px">'
      + '<div class="np-panel-head"><h3 class="np-panel-title">Website Activity Logs</h3>'
        + '<button type="button" class="btn btn-outline btn-sm" onclick="npanelGo(\'logs\')">Server Access &amp; Error Logs</button>'
      + '</div>'
      + '<div class="np-table-wrap"><table><thead><tr><th>Action</th><th>Admin</th><th>Status</th><th>Details</th><th>Time</th></tr></thead><tbody>' + actRows + '</tbody></table></div>'
      + '</div>';
  } else {
    tabBody = '<div class="np-wm-cpanel-layout">'
      + '<div class="np-wm-cpanel-main">'
        + '<div class="np-wm-tool-filter">'
          + '<input type="search" value="' + npanelHref(npanelWmToolQuery) + '" placeholder="Search tools: files, database, DNS, SSL, backup..." oninput="npanelWmFilterTools(this.value)" aria-label="Search website tools">'
          + '<span class="np-small">Website tools</span>'
        + '</div>'
        + '<div class="np-wm-tool-group">'
          + '<div class="np-wm-tool-group-head"><h4 class="np-wm-tool-group-title">Files &amp; Backups</h4><span class="np-small">Filesystem &amp; archives</span></div>'
          + '<div class="np-wm-tools-grid">'
            + npanelWmToolCard('folder-invoices', 'File Manager', 'Browse, upload, and edit website files', 'npanelGo(\'filemanager\')')
            + npanelWmToolCard('hdd', 'Disk Usage', diskBytes !== null ? (npanelFormatBytes(diskBytes) + ' used') : 'Inspect storage usage', 'npanelSwitchWebsiteTab(\'resources\')')
            + npanelWmToolCard('data-backup', 'Backup Manager', 'Create, download, or restore archives', 'npanelGo(\'backups\')')
            + npanelWmToolCard('upload-to-ftp', 'FTP Status', 'FTP service inventory', 'npanelGo(\'ftp\')', 'Read-only')
          + '</div>'
        + '</div>'
        + '<div class="np-wm-tool-group">'
          + '<div class="np-wm-tool-group-head"><h4 class="np-wm-tool-group-title">Databases</h4><span class="np-small">MySQL management</span></div>'
          + '<div class="np-wm-tools-grid">'
            + npanelWmToolCard('database', 'MySQL Databases', dbTableCount + ' tables · ' + npanelFormatBytes(dbSizeBytes || 0), 'npanelGo(\'database\')')
            + npanelWmToolCard('sql', 'SQL Console', 'Run queries &amp; inspect tables', 'npanelGo(\'database\')')
            + npanelWmToolCard('save-close', 'Database Backup', 'Export SQL dump archive', 'npanelGo(\'backups\')')
            + npanelWmToolCard('settings', 'Edit Website Config', 'Update domain, port, and service', 'npanelEditDomain(' + domainId + ')')
          + '</div>'
        + '</div>'
        + '<div class="np-wm-tool-group">'
          + '<div class="np-wm-tool-group-head"><h4 class="np-wm-tool-group-title">Domains, DNS &amp; Routing</h4><span class="np-small">Cloudflare &amp; Tunnel</span></div>'
          + '<div class="np-wm-tools-grid">'
            + npanelWmToolCard('domain', 'Subdomains', subdomains.length + ' registered subdomain(s)', 'npanelOpenSubdomains(' + domainId + ')')
            + npanelWmToolCard('dns', 'DNS Zone Editor', 'Manage A, AAAA, CNAME, MX, TXT records', 'npanelOpenDns(' + domainId + ')')
            + npanelWmToolCard('flow-chart', 'Tunnel Routes', 'Preview &amp; apply Nginx and Tunnel ingress', 'npanelGo(\'tunnel-routes\')')
            + npanelWmToolCard('forward-arrow', 'Redirect Manager', '301/302, HTTPS &amp; WWW rules', 'npanelShowToolNotice(\'Redirect Manager\',\'Not configured\',\'Per-website Nginx redirect rules are not yet configured in the backend.\',\'Nginx vhost redirect rule writer &amp; safe reload endpoint\')', 'Not configured')
          + '</div>'
        + '</div>'
        + '<div class="np-wm-tool-group">'
          + '<div class="np-wm-tool-group-head"><h4 class="np-wm-tool-group-title">Software &amp; Runtimes</h4><span class="np-small">Web server &amp; app processes</span></div>'
          + '<div class="np-wm-tools-grid">'
            + npanelWmToolCard('server', 'Nginx Virtual Host', 'View config, test &amp; safe reload', 'npanelWmOpenNginxModal()')
            + npanelWmToolCard('source-code', 'Node.js / PM2 Apps', pm2Proc ? (pm2Proc.name + ' (' + pm2Proc.status + ')') : ('Node ' + (nodeVersion || 'Detected')), 'npanelWmOpenPm2Modal()')
            + npanelWmToolCard('php-logo', 'PHP Configuration', 'Per-site PHP-FPM version &amp; ini limits', 'npanelShowToolNotice(\'PHP Configuration\',\'Not configured\',\'No per-website PHP-FPM pool manager is configured on this server.\',\'php-fpm service &amp; per-site pool templates\')', 'Not configured')
            + npanelWmToolCard('python', 'Python Apps', 'Virtualenv &amp; WSGI/ASGI app manager', 'npanelShowToolNotice(\'Python Application Manager\',\'Not configured\',\'Per-website Python application runner is not yet configured.\',\'Python venv &amp; systemd/PM2 unit manager\')', 'Not configured')
          + '</div>'
        + '</div>'
        + '<div class="np-wm-tool-group">'
          + '<div class="np-wm-tool-group-head"><h4 class="np-wm-tool-group-title">Security, Cloudflare &amp; Metrics</h4><span class="np-small">Edge, SSL, logs &amp; cron</span></div>'
          + '<div class="np-wm-tools-grid">'
            + npanelWmToolCard('lock', 'SSL / TLS Inspector', 'Origin cert &amp; Cloudflare Edge SSL', 'npanelWmOpenSslModal()')
            + npanelWmToolCard('cloud', 'Cloudflare Overview', 'Zone, proxy, and edge TLS state', 'npanelGo(\'cloudflare\')')
            + npanelWmToolCard('broom', 'Purge Cache', 'Purge Cloudflare cache by URL or all', 'npanelWmOpenPurgeModal()')
            + npanelWmToolCard('security-checked', 'Security Controls', 'Open Northpers security manager', 'npanelGo(\'security\')')
            + npanelWmToolCard('combo-chart', 'Website Analytics', 'Traffic, status codes &amp; top paths', 'npanelSwitchWebsiteTab(\'resources\')')
            + npanelWmToolCard('activity-history', 'Server Monitoring', 'Live CPU, memory, and service metrics', 'npanelGo(\'server\')')
            + npanelWmToolCard('console', 'Access &amp; Error Logs', 'Inspect Nginx access and error logs', 'npanelGo(\'logs\')')
            + npanelWmToolCard('clock', 'Cron Jobs', 'Server crontab inventory', 'npanelGo(\'cron\')', 'Read-only')
          + '</div>'
        + '</div>'
        + '<div class="np-wm-tool-group">'
          + '<div class="np-wm-tool-group-head"><h4 class="np-wm-tool-group-title">Email</h4><span class="np-small">Mail infrastructure</span></div>'
          + '<div class="np-wm-tools-grid">'
            + npanelWmToolCard('new-post', 'Email Accounts', 'Mailboxes, forwarders &amp; quotas', 'npanelShowToolNotice(\'Email Manager\',\'Not configured\',\'No mail server (Postfix / Dovecot) is configured on this host. MX records alone do not enable local email hosting.\',\'Postfix + Dovecot mail stack or external mail API\')', 'Not configured')
          + '</div>'
        + '</div>'
      + '</div>'
      + '<aside class="np-wm-cpanel-aside">'
        + '<div class="np-wm-side-card">'
          + '<div class="np-wm-side-head"><span>General Information</span><span>' + npanelWebsiteBadge(npanelWebsiteDisplayStatus(domain.status), domain.status) + '</span></div>'
          + '<div class="np-wm-side-body">'
            + '<div class="np-wm-side-row"><span class="np-wm-side-key">Website Name</span><span class="np-wm-side-val">' + npanelHref(domain.description || domain.domain) + '</span></div>'
            + '<div class="np-wm-side-row"><span class="np-wm-side-key">Primary Domain</span><span class="np-wm-side-val">' + npanelHref(domain.domain) + '</span></div>'
            + '<div class="np-wm-side-row"><span class="np-wm-side-key">Hosting Type</span><span class="np-wm-side-val">' + npanelHref(npanelWebsiteHostingLabel(domain.hosting_type)) + '</span></div>'
            + '<div class="np-wm-side-row"><span class="np-wm-side-key">Document Root</span><span class="np-wm-side-val">' + npanelHref(docRoot) + '</span></div>'
            + '<div class="np-wm-side-row"><span class="np-wm-side-key">Server Host / IP</span><span class="np-wm-side-val">' + npanelHref(serverIp) + '</span></div>'
            + '<div class="np-wm-side-row"><span class="np-wm-side-key">Web Server</span><span class="np-wm-side-val">' + npanelHref(webServer) + '</span></div>'
            + '<div class="np-wm-side-row"><span class="np-wm-side-key">Runtime</span><span class="np-wm-side-val">' + npanelHref(runtime) + '</span></div>'
            + '<div class="np-wm-side-row"><span class="np-wm-side-key">SSL / TLS</span><span class="np-wm-side-val">' + npanelHref(sslLabel + ' (' + (domain.ssl_mode || 'cloudflare') + ')') + '</span></div>'
            + '<div class="np-wm-side-row"><span class="np-wm-side-key">Cloudflare</span><span class="np-wm-side-val">' + npanelHref(cfLabel + ' · Tunnel: ' + tunnelLabel) + '</span></div>'
            + '<div class="np-wm-side-row"><span class="np-wm-side-key">Last Deployment</span><span class="np-wm-side-val">' + npanelHref(lastDeployment) + '</span></div>'
            + '<div class="np-wm-side-row"><span class="np-wm-side-key">Created Date</span><span class="np-wm-side-val">' + npanelHref(npanelFormatDate(domain.created_at)) + '</span></div>'
          + '</div>'
        + '</div>'
        + '<div class="np-wm-side-card">'
          + '<div class="np-wm-side-head"><span>Statistics</span><span class="np-small">Live</span></div>'
          + '<div class="np-wm-side-body">'
            + '<div class="np-wm-side-row"><span class="np-wm-side-key">Disk Usage</span><span class="np-wm-side-val">' + npanelHref(diskBytes !== null ? npanelFormatBytes(diskBytes) : 'N/A') + '</span></div>'
            + '<div class="np-wm-side-row"><span class="np-wm-side-key">Database Size</span><span class="np-wm-side-val">' + npanelHref(dbSizeBytes !== null ? npanelFormatBytes(dbSizeBytes) : 'N/A') + '</span></div>'
            + (pm2Proc ? '<div class="np-wm-side-row"><span class="np-wm-side-key">PM2 CPU (' + npanelHref(pm2Proc.name) + ')</span><span class="np-wm-side-val">' + Number(pm2Proc.cpu || 0) + '%</span></div>' : '')
            + '<div class="np-wm-side-row"><span class="np-wm-side-key">Files</span><span class="np-wm-side-val">' + (fileCount !== null ? fileCount.toLocaleString() : 'N/A') + '</span></div>'
            + '<div class="np-wm-side-row"><span class="np-wm-side-key">Subdomains</span><span class="np-wm-side-val">' + subdomains.length + '</span></div>'
            + '<div class="np-wm-side-row"><span class="np-wm-side-key">Backups</span><span class="np-wm-side-val">' + (metrics && metrics.backups !== undefined ? metrics.backups : 0) + '</span></div>'
          + '</div>'
        + '</div>'
      + '</aside>'
    + '</div>';
  }

  main.innerHTML = '<div class="np-wm-dash">'
    + '<div class="np-wm-hero">'
      + '<div class="np-wm-hero-left">'
        + '<div class="np-wm-crumb">'
          + '<div class="np-ios-controls" role="group" aria-label="Website window controls">'
            + '<button type="button" class="np-ios-dot np-ios-close" title="Close to Websites" aria-label="Close to Websites" onclick="npanelGo(\'websites\')"><span class="np-ios-glyph" aria-hidden="true">&times;</span></button>'
            + '<button type="button" class="np-ios-dot np-ios-minimize" title="Minimize to Websites" aria-label="Minimize to Websites" onclick="npanelGo(\'websites\')"><span class="np-ios-glyph" aria-hidden="true">&minus;</span></button>'
            + '<button type="button" class="np-ios-dot np-ios-expand" title="Toggle Fullscreen" aria-label="Toggle Fullscreen" onclick="npanelToggleFullscreen()"><span class="np-ios-glyph" aria-hidden="true">+</span></button>'
          + '</div>'
          + '<span>Websites</span><span>/</span><span>' + npanelHref(domain.domain) + '</span>'
        + '</div>'
        + '<div class="np-wm-domain-title"><h3>' + npanelHref(domain.domain) + '</h3>' + npanelWebsiteBadge(npanelWebsiteDisplayStatus(domain.status), domain.status) + '</div>'
        + '<div class="np-wm-hero-meta">' + npanelHref(domain.description || 'Managed website in Northpers nPanel') + ' · Hosting: ' + npanelHref(npanelWebsiteHostingLabel(domain.hosting_type)) + '</div>'
      + '</div>'
      + '<div class="np-wm-hero-actions">'
        + '<button type="button" class="btn btn-outline btn-sm" onclick="npanelVerifyDomain(' + domainId + ')">' + (domain.status === 'suspended' ? 'Verify &amp; Activate' : 'Verify Domain') + '</button>'
        + (domain.status === 'suspended'
          ? '<button type="button" class="btn btn-primary btn-sm" onclick="npanelSetDomainStatus(' + domainId + ',\'active\')">Activate</button>'
          : '<button type="button" class="btn btn-outline btn-sm" onclick="npanelSetDomainStatus(' + domainId + ',\'suspended\')">Suspend</button>')
        + '<button type="button" class="btn btn-outline btn-sm" onclick="npanelWmOpenCloneModal(' + domainId + ',\'' + npanelHref(domain.domain) + '\')">Clone</button>'
        + '<button type="button" class="btn btn-outline btn-sm" onclick="npanelEditDomain(' + domainId + ')">Edit Config</button>'
        + '<button type="button" class="btn btn-danger btn-sm" onclick="npanelDeleteDomain(' + domainId + ')">Delete</button>'
      + '</div>'
    + '</div>'
    + '<div>'
      + '<div class="np-wm-tabs" role="tablist">'
        + '<button type="button" class="np-wm-tab ' + (tab === 'overview' ? 'active' : '') + '" onclick="npanelSwitchWebsiteTab(\'overview\')">Overview &amp; Tools</button>'
        + '<button type="button" class="np-wm-tab ' + (tab === 'resources' ? 'active' : '') + '" onclick="npanelSwitchWebsiteTab(\'resources\')">Resource &amp; Analytics</button>'
        + '<button type="button" class="np-wm-tab ' + (tab === 'domains' ? 'active' : '') + '" onclick="npanelSwitchWebsiteTab(\'domains\')">Domains &amp; Routing (' + subdomains.length + ')</button>'
        + '<button type="button" class="np-wm-tab ' + (tab === 'activity' ? 'active' : '') + '" onclick="npanelSwitchWebsiteTab(\'activity\')">Activity &amp; Logs (' + activity.length + ')</button>'
      + '</div>'
      + tabBody
    + '</div>'
  + '</div>';

  if (tab === 'overview' && npanelWmToolQuery) npanelWmFilterTools(npanelWmToolQuery);
  if (tab === 'resources' && traffic && Array.isArray(traffic.series) && traffic.series.length) {
    npanelWmRenderTrafficChart(traffic.series);
  }
}

NPanelMenus.register('website-manage', npanelRenderWebsiteDashboard);
