async function npanelRenderDashboard(main) {
  var responses = await Promise.all([
    api('/api/admin/npanel/overview'),
    api('/api/admin/npanel/operations').catch(function () { return null; })
  ]);
  var response = responses[0];
  if (!response.success || !response.overview) throw new Error(response.message || 'Hosting overview is unavailable');
  var overview = response.overview;
  var operations = responses[1] && responses[1].success ? (responses[1].operations || {}) : {};
  var resources = overview.resources || {};
  var cpu = resources.cpu || {};
  var memory = resources.memory || {};
  var disk = resources.disk || {};
  var services = overview.services || {};
  var domains = overview.domains || {};
  var pm2 = overview.pm2 || [];
  var activity = overview.recentActivity || [];
  var serverNames = (overview.hosting && overview.hosting.serverNames) || [];
  var tunnelRoutes = overview.tunnel && overview.tunnel.configuration ? overview.tunnel.configuration.routeCount : 0;
  var tunnelId = overview.tunnel && overview.tunnel.configuration ? overview.tunnel.configuration.tunnelId : '';
  var cfConfigured = !!(overview.cloudflare && overview.cloudflare.configured);
  var pm2Online = pm2.filter(function(proc) { return String(proc.status || '').toLowerCase() === 'online'; }).length;
  var runtime = operations.runtime || {};
  var network = operations.network || {};
  var backupSummary = operations.backups || {};
  var latestBackup = backupSummary.latest || null;
  var clampPct = function(value) { return Math.max(0, Math.min(100, Number(value) || 0)); };
  var domainPct = clampPct(domains.total ? ((Number(domains.active) || 0) / Number(domains.total)) * 100 : 0);
  var cpuPct = clampPct(cpu.usagePercent);
  var memoryPct = clampPct(memory.percent);
  var diskPct = clampPct(disk.percent);

  var pm2Rows = pm2.length ? pm2.map(function(process) {
    return '<tr>'
      + '<td><strong>' + npanelHref(process.name) + '</strong></td>'
      + '<td>' + npanelHdBadge(process.status) + '</td>'
      + '<td>' + npanelHref(process.cpu) + '%</td>'
      + '<td>' + npanelFormatBytes(process.memory) + '</td>'
      + '<td>' + npanelHref(process.restarts) + '</td>'
      + '</tr>';
  }).join('') : '<tr><td colspan="5" class="np-hd-empty">No PM2 processes were reported.</td></tr>';

  var activityRows = activity.length ? activity.map(function(item) {
    return '<tr>'
      + '<td>' + npanelHref(item.action) + '</td>'
      + '<td>' + npanelHref(item.admin_username || 'system') + '</td>'
      + '<td>' + npanelHdBadge(item.execution_status) + '</td>'
      + '<td>' + npanelHref(npanelFormatDate(item.created_at)) + '</td>'
      + '</tr>';
  }).join('') : '<tr><td colspan="4" class="np-hd-empty">No recent nPanel activity.</td></tr>';

  var toolGroups = [
    {
      title: 'Files',
      sub: 'File manager, backups & FTP',
      items: [
        npanelHdToolCard('folder-invoices', 'File Manager', 'Browse, upload, and edit files', 'npanelGo(\'filemanager\')'),
        npanelHdToolCard('hdd', 'Disk Usage', npanelFormatBytes(disk.used || 0) + ' / ' + npanelFormatBytes(disk.total || 0), 'npanelGo(\'server\')', (disk.percent || 0) + '%'),
        npanelHdToolCard('data-backup', 'Backup Manager', 'Create, download, and delete archives', 'npanelGo(\'backups\')'),
        npanelHdToolCard('save-close', 'Backup Wizard', 'Export database & config archive', 'npanelGo(\'backups\')'),
        npanelHdToolCard('upload-to-ftp', 'FTP Status', 'FTP service & config inventory', 'npanelGo(\'ftp\')', 'Read-only'),
        npanelHdToolCard('lock', 'Directory Privacy', 'Password-protect web directories', 'npanelShowToolNotice(\'Directory Privacy\',\'Not configured\',\'Per-directory htpasswd protection is not configured on this host.\',\'Nginx auth_basic rule writer\')', 'Not configured')
      ]
    },
    {
      title: 'Databases',
      sub: 'MySQL databases & SQL console',
      items: [
        npanelHdToolCard('database', 'MySQL Manager', 'Manage databases and tables', 'npanelGo(\'database\')', services.mysql || 'unknown'),
        npanelHdToolCard('sql', 'SQL Console', 'Execute SQL queries & inspect schema', 'npanelGo(\'database\')'),
        npanelHdToolCard('database-backup', 'Database Backup', 'Create compressed .sql.gz dumps', 'npanelGo(\'backups\')'),
        npanelHdToolCard('server', 'Remote MySQL', 'Allow external database hosts', 'npanelShowToolNotice(\'Remote MySQL\',\'Not configured\',\'Remote MySQL host allowlisting is managed directly by the server administrator.\',\'MySQL user host grant manager\')', 'Not configured')
      ]
    },
    {
      title: 'Domains',
      sub: 'Websites, subdomains & DNS zones',
      items: [
        npanelHdToolCard('web', 'Website Management', 'Manage hosted websites & runtimes', 'npanelGo(\'websites\')', (domains.total || 0) + ' sites'),
        npanelHdToolCard('add-property', 'Add Domain', 'Guided wizard to register a domain', 'npanelGo(\'add-domain\')'),
        npanelHdToolCard('domain', 'Subdomain Manager', 'Create and verify subdomains', 'npanelGo(\'subdomains\')', String(overview.subdomains || 0)),
        npanelHdToolCard('dns', 'DNS Zone Editor', 'Manage A, AAAA, CNAME, MX, TXT', 'npanelGo(\'dns\')', (overview.dnsRecords || 0) + ' rec'),
        npanelHdToolCard('data-in-both-directions', 'Domain Migration', 'Import legacy domain records', 'npanelGo(\'migration\')'),
        npanelHdToolCard('forward-arrow', 'Redirects', 'Configure 301/302 & HTTPS rules', 'npanelShowToolNotice(\'Redirects\',\'Not configured\',\'Global Nginx redirect rule writer is not configured in nPanel.\',\'Nginx vhost redirect template\')', 'Not configured')
      ]
    },
    {
      title: 'Cloudflare & Tunnel',
      sub: 'CDN, cache & ingress routing',
      items: [
        npanelHdToolCard('cloud', 'Cloudflare Overview', 'Zone, proxy, and edge TLS state', 'npanelGo(\'cloudflare\')'),
        npanelHdToolCard('api', 'API Management', 'Verify Cloudflare API connectivity', 'npanelGo(\'cloudflare-api\')', cfConfigured ? 'Connected' : 'Setup'),
        npanelHdToolCard('broom', 'Cache Management', 'Purge Cloudflare cache by URL or all', 'npanelGo(\'cache\')'),
        npanelHdToolCard('connected', 'Cloudflare Tunnel', 'Connector health & tunnel state', 'npanelGo(\'tunnel\')', services.cloudflared || 'unknown'),
        npanelHdToolCard('route', 'Tunnel Routes', 'Preview & apply Nginx/Tunnel routes', 'npanelGo(\'tunnel-routes\')', tunnelRoutes + ' routes')
      ]
    },
    {
      title: 'Security',
      sub: 'SSL/TLS, firewall & access',
      items: [
        npanelHdToolCard('lock', 'SSL / TLS', 'Inspect certificates and expiry', 'npanelGo(\'ssl\')'),
        npanelHdToolCard('security-shield', 'Security Controls', 'Open security & access controls', 'npanelGo(\'security\')'),
        npanelHdToolCard('security-checked', 'IP Blocker', 'Manage blocked IPs and rate rules', 'npanelGo(\'security\')'),
        npanelHdToolCard('ssh', 'SSH Access', 'Server terminal & key management', 'npanelShowToolNotice(\'SSH Access\',\'Server CLI\',\'SSH access is managed at the OS level by the server administrator.\',\'OpenSSH server & authorized_keys\')', 'Server CLI')
      ]
    },
    {
      title: 'Software & Services',
      sub: 'Web server & application runtimes',
      items: [
        npanelHdToolCard('settings', 'Hosting Configuration', 'Nginx config test & safe reload', 'npanelGo(\'hosting\')', services.nginx || 'unknown'),
        npanelHdToolCard('source-code', 'PM2 / Node.js Apps', 'Inspect running Node.js processes', 'var el=document.getElementById(\'np-hd-pm2\');if(el)el.scrollIntoView({behavior:\'smooth\'});', pm2Online + '/' + pm2.length + ' online'),
        npanelHdToolCard('php-logo', 'PHP Selector', 'Per-site PHP-FPM version & limits', 'npanelShowToolNotice(\'PHP Selector\',\'Not configured\',\'No PHP-FPM pool manager is configured on this Node.js/Nginx host.\',\'php-fpm service\')', 'Not configured'),
        npanelHdToolCard('python', 'Python Apps', 'Virtualenv & WSGI/ASGI manager', 'npanelShowToolNotice(\'Python Apps\',\'Not configured\',\'Per-site Python application runner is not configured.\',\'Python venv & systemd unit\')', 'Not configured')
      ]
    },
    {
      title: 'Metrics & Advanced',
      sub: 'Monitoring, logs & cron jobs',
      items: [
        npanelHdToolCard('activity-history', 'Server Monitoring', 'Live CPU, memory, and network stats', 'npanelGo(\'server\')'),
        npanelHdToolCard('console', 'Access & Error Logs', 'Inspect Nginx access and error logs', 'npanelGo(\'logs\')'),
        npanelHdToolCard('calendar', 'Cron Jobs', 'Server crontab schedule inventory', 'npanelGo(\'cron\')', 'Read-only'),
        npanelHdToolCard('combo-chart', 'Visitor Analytics', 'Traffic & visitor reports', 'npanelHideOverlay();navTo(\'analytics\');')
      ]
    },
    {
      title: 'Email',
      sub: 'Mailboxes, forwarders & MX routing',
      items: [
        npanelHdToolCard('new-post', 'Email Accounts', 'Mailboxes, quotas & webmail', 'npanelShowToolNotice(\'Email Accounts\',\'Not configured\',\'No local mail server (Postfix/Dovecot) is configured on this host.\',\'Postfix + Dovecot mail stack\')', 'Not configured'),
        npanelHdToolCard('forward-arrow', 'Forwarders', 'Email forwarding & aliases', 'npanelShowToolNotice(\'Forwarders\',\'Not configured\',\'Mail forwarding requires a configured mail transport agent.\',\'Postfix virtual aliases\')', 'Not configured'),
        npanelHdToolCard('mx', 'MX Entry', 'Manage domain MX records in DNS', 'npanelGo(\'dns\')')
      ]
    }
  ];

  main.innerHTML = '<div class="np-hd np-hd-dashboard">'
    + '<div class="np-hd-kpis" aria-label="Server overview">'
      + '<div class="np-hd-kpi"><div class="np-hd-kpi-head"><span class="np-hd-kpi-label">Managed domains</span>' + npanelHdFluentIcon('domain', 22, '', false) + '</div><div class="np-hd-kpi-val">' + npanelHref(domains.total || 0) + '</div><div class="np-hd-kpi-note">' + npanelHref((domains.active || 0) + ' active · ' + (domains.pending || 0) + ' pending') + '</div><div class="np-hd-kpi-meter" aria-hidden="true"><span style="width:' + domainPct.toFixed(1) + '%"></span></div></div>'
      + '<div class="np-hd-kpi"><div class="np-hd-kpi-head"><span class="np-hd-kpi-label">CPU usage</span>' + npanelHdFluentIcon('processor', 22, '', false) + '</div><div class="np-hd-kpi-val">' + npanelHref(cpu.usagePercent || 0) + '%</div><div class="np-hd-kpi-note">' + npanelHref((cpu.cores || 0) + ' cores · load ' + (cpu.load1 || 0)) + '</div><div class="np-hd-kpi-meter" aria-hidden="true"><span style="width:' + cpuPct.toFixed(1) + '%"></span></div></div>'
      + '<div class="np-hd-kpi"><div class="np-hd-kpi-head"><span class="np-hd-kpi-label">Memory</span>' + npanelHdFluentIcon('electronics', 22, '', false) + '</div><div class="np-hd-kpi-val">' + npanelHref(memory.percent || 0) + '%</div><div class="np-hd-kpi-note">' + npanelFormatBytes(memory.used) + ' of ' + npanelFormatBytes(memory.total) + '</div><div class="np-hd-kpi-meter" aria-hidden="true"><span style="width:' + memoryPct.toFixed(1) + '%"></span></div></div>'
      + '<div class="np-hd-kpi"><div class="np-hd-kpi-head"><span class="np-hd-kpi-label">Disk</span>' + npanelHdFluentIcon('hdd', 22, '', false) + '</div><div class="np-hd-kpi-val">' + npanelHref((disk && disk.percent) || 0) + '%</div><div class="np-hd-kpi-note">' + npanelFormatBytes((disk && disk.used) || 0) + ' of ' + npanelFormatBytes((disk && disk.total) || 0) + '</div><div class="np-hd-kpi-meter" aria-hidden="true"><span style="width:' + diskPct.toFixed(1) + '%"></span></div></div>'
    + '</div>'

    + (overview.tunnelError ? '<div class="np-hd-card np-hd-notice-warn"><div class="np-hd-card-body"><strong>Tunnel inspection:</strong> ' + npanelHref(overview.tunnelError) + '</div></div>' : '')

    + '<div class="np-hd-layout">'
      + '<div class="np-hd-main">'
        + '<section class="np-hd-card np-hd-tools-card">'
          + '<div class="np-hd-card-head"><h3 class="np-hd-card-title">Tools</h3><span class="np-hd-card-sub">' + toolGroups.reduce(function(total, group) { return total + group.items.length; }, 0) + ' utilities</span></div>'
          + '<div class="np-hd-card-body np-hd-groups">'
            + toolGroups.map(function(group) {
              return '<section class="np-hd-group">'
                + '<div class="np-hd-group-head"><h4 class="np-hd-group-title">' + npanelHref(group.title) + '</h4><span class="np-hd-group-sub">' + npanelHref(group.sub) + '</span></div>'
                + '<div class="np-hd-tools-grid">' + group.items.join('') + '</div>'
              + '</section>';
            }).join('')
            + '<div id="np-hd-tool-empty" class="np-hd-empty-state" hidden><div class="np-hd-empty" role="status" aria-live="polite"><div class="np-hd-empty-title">No tools matched your search</div><div class="np-hd-empty-sub">Try another keyword or clear the filter to see every tool.</div><button type="button" class="np-hd-btn" onclick="var i=document.getElementById(\'np-hd-tool-search\');if(i){i.value=\'\';}npanelHdFilterTools(\'\')">Clear filter</button></div></div>'
          + '</div>'
        + '</section>'

        + '<section id="np-hd-pm2" class="np-hd-card np-hd-process-card">'
          + '<div class="np-hd-card-head"><h3 class="np-hd-card-title">Processes &amp; Activity</h3><span class="np-hd-card-sub">Live</span></div>'
          + '<div class="np-hd-card-section">'
            + '<div class="np-hd-section-head"><h4 class="np-hd-section-title">PM2 Processes</h4><button type="button" class="np-hd-btn" onclick="npanelGo(\'hosting\')">Hosting Config</button></div>'
            + '<div class="np-table-wrap"><table class="np-hd-table"><thead><tr><th>Name</th><th>Status</th><th>CPU</th><th>Memory</th><th>Restarts</th></tr></thead><tbody>' + pm2Rows + '</tbody></table></div>'
          + '</div>'
          + '<div class="np-hd-card-section">'
            + '<div class="np-hd-section-head"><h4 class="np-hd-section-title">Recent nPanel Activity</h4><button type="button" class="np-hd-btn" onclick="npanelGo(\'logs\')">Open Logs</button></div>'
            + '<div class="np-table-wrap"><table class="np-hd-table"><thead><tr><th>Action</th><th>Admin</th><th>Status</th><th>Time</th></tr></thead><tbody>' + activityRows + '</tbody></table></div>'
          + '</div>'
        + '</section>'
      + '</div>'

      + '<aside class="np-hd-aside">'
        + '<section class="np-hd-card np-hd-info-card">'
          + '<div class="np-hd-card-head"><h3 class="np-hd-card-title">This Server</h3>' + npanelHdBadge(services.nginx === 'active' ? 'Online' : (services.nginx || 'Check')) + '</div>'
          + '<div class="np-hd-card-body">'
            + '<div class="np-hd-info-group"><div class="np-hd-info-head"><h4 class="np-hd-info-title">General</h4></div><div class="np-hd-side-list">'
            + '<div class="np-hd-side-row"><span class="np-hd-side-key">Hostname</span><span class="np-hd-side-val">' + npanelHref(resources.hostname || '-') + '</span></div>'
            + '<div class="np-hd-side-row"><span class="np-hd-side-key">Platform</span><span class="np-hd-side-val">' + npanelHref(resources.platform || '-') + '</span></div>'
            + '<div class="np-hd-side-row"><span class="np-hd-side-key">Server Uptime</span><span class="np-hd-side-val">' + npanelHref(npanelFormatUptime(resources.uptime)) + '</span></div>'
            + '<div class="np-hd-side-row"><span class="np-hd-side-key">App Port</span><span class="np-hd-side-val">' + npanelHref((overview.hosting && overview.hosting.applicationPort) || '-') + '</span></div>'
            + '<div class="np-hd-side-row"><span class="np-hd-side-key">Server Names</span><span class="np-hd-side-val">' + npanelHref(serverNames.length ? serverNames.join(', ') : 'None detected') + '</span></div>'
            + '<div class="np-hd-side-row"><span class="np-hd-side-key">Nginx Config</span><span class="np-hd-side-val">' + npanelHref((overview.hosting && overview.hosting.nginxConfigPath) || 'Not detected') + '</span></div>'
            + '<div class="np-hd-side-row"><span class="np-hd-side-key">Tunnel Config</span><span class="np-hd-side-val">' + npanelHref((overview.hosting && overview.hosting.cloudflaredConfigPath) || 'Not detected') + '</span></div>'
            + '<div class="np-hd-side-row"><span class="np-hd-side-key">Last Refreshed</span><span class="np-hd-side-val">' + npanelHref(npanelFormatDate(overview.generatedAt)) + '</span></div>'
          + '</div></div>'

            + '<div class="np-hd-info-group"><div class="np-hd-info-head"><h4 class="np-hd-info-title">Statistics</h4><span class="np-hd-info-sub">Live</span></div><div class="np-hd-side-list">'
            + '<div class="np-hd-side-row"><span class="np-hd-side-key">Subdomains</span><span class="np-hd-side-val">' + npanelHref(overview.subdomains || 0) + '</span></div>'
            + '<div class="np-hd-side-row"><span class="np-hd-side-key">DNS Records</span><span class="np-hd-side-val">' + npanelHref(overview.dnsRecords || 0) + '</span></div>'
            + '<div class="np-hd-side-row"><span class="np-hd-side-key">Tunnel Routes</span><span class="np-hd-side-val">' + npanelHref(tunnelRoutes) + '</span></div>'
          + '</div></div>'

            + '<div class="np-hd-info-group"><div class="np-hd-info-head"><h4 class="np-hd-info-title">Service Status</h4><span class="np-hd-info-sub">Host</span></div><div class="np-hd-side-list">'
            + '<div class="np-hd-side-row"><span class="np-hd-side-key">Nginx</span><span class="np-hd-side-val">' + npanelHdBadge(services.nginx || 'unknown') + '</span></div>'
            + '<div class="np-hd-side-row"><span class="np-hd-side-key">MySQL</span><span class="np-hd-side-val">' + npanelHdBadge(services.mysql || 'unknown') + '</span></div>'
            + '<div class="np-hd-side-row"><span class="np-hd-side-key">Cloudflare Tunnel</span><span class="np-hd-side-val">' + npanelHdBadge(services.cloudflared || 'unknown') + '</span></div>'
            + '<div class="np-hd-side-row"><span class="np-hd-side-key">Cloudflare API</span><span class="np-hd-side-val">' + npanelHdBadge(cfConfigured ? 'Configured' : 'Not configured') + '</span></div>'
          + '</div></div>'

            + '<div class="np-hd-info-group"><div class="np-hd-info-head"><h4 class="np-hd-info-title">Runtime &amp; Network</h4><span class="np-hd-info-sub">Live inventory</span></div><div class="np-hd-side-list">'
            + '<div class="np-hd-side-row"><span class="np-hd-side-key">Node.js</span><span class="np-hd-side-val np-hd-mono">' + npanelHref(runtime.node || 'Unavailable') + '</span></div>'
            + '<div class="np-hd-side-row"><span class="np-hd-side-key">npm</span><span class="np-hd-side-val np-hd-mono">' + npanelHref(runtime.npm || 'Unavailable') + '</span></div>'
            + '<div class="np-hd-side-row"><span class="np-hd-side-key">Panel PID</span><span class="np-hd-side-val np-hd-mono">' + npanelHref(runtime.pid || '-') + '</span></div>'
            + '<div class="np-hd-side-row"><span class="np-hd-side-key">Listening Ports</span><span class="np-hd-side-val np-hd-mono">' + npanelHref((network.listeningPorts || []).join(', ') || 'None detected') + '</span></div>'
          + '</div></div>'

            + '<div class="np-hd-info-group"><div class="np-hd-info-head"><h4 class="np-hd-info-title">Backup Readiness</h4><button type="button" class="np-hd-btn" onclick="npanelGo(\'backups\')">Open Backups</button></div><div class="np-hd-side-list">'
            + '<div class="np-hd-side-row"><span class="np-hd-side-key">Available Archives</span><span class="np-hd-side-val">' + npanelHref(backupSummary.count || 0) + '</span></div>'
            + '<div class="np-hd-side-row"><span class="np-hd-side-key">Latest Backup</span><span class="np-hd-side-val np-hd-mono">' + npanelHref(latestBackup ? latestBackup.name : 'No backup found') + '</span></div>'
            + '<div class="np-hd-side-row"><span class="np-hd-side-key">Latest Size</span><span class="np-hd-side-val">' + npanelHref(latestBackup ? npanelFormatBytes(latestBackup.size) : '-') + '</span></div>'
            + '<div class="np-hd-side-row"><span class="np-hd-side-key">Cron Access</span><span class="np-hd-side-val">' + npanelHdBadge(operations.scheduler && operations.scheduler.cronReadable ? 'Readable' : 'Unavailable') + '</span></div>'
          + '</div></div>'
          + '</div>'
        + '</section>'
      + '</aside>'
    + '</div>'
  + '</div>';
  npanelSyncDashboardMenu('dashboard');
}

NPanelMenus.register('dashboard', npanelRenderDashboard);
