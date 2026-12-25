function npanelRenderAddDomain(main) {
  if (!npanelAddWizardDraft) npanelResetAddWizard();
  npanelEnsureWizardContext(false);
  var draft = npanelAddWizardDraft;
  var step = npanelAddWizardStep || 1;
  var effectiveDomain = npanelWizardEffectiveDomain(draft);
  var computedDocRoot = npanelSafeDocRoot(draft.document_root || npanelComputeDocRoot(draft));
  var primaryRec = npanelPrimaryDomainRecord();

  var stepperItems = [
    [1, 'Domain'],
    [2, 'Hosting'],
    [3, 'Cloudflare DNS'],
    [4, 'SSL / TLS'],
    [5, 'Deploy']
  ].map(function(item) {
    var num = item[0];
    var isActive = step === num;
    var isDone = step > num;
    return '<button type="button" class="np-wizard-step ' + (isActive ? 'active' : (isDone ? 'done' : '')) + '"' + (isActive ? ' aria-current="step"' : '') + ' onclick="npanelWizardGoStep(' + num + ')">'
      + '<span class="np-wizard-num">' + (isDone ? '&#10003;' : num) + '</span>'
      + '<span>' + item[1] + '</span>'
      + (isActive ? '<span class="np-wizard-selected">Selected</span>' : '')
      + '</button>';
  }).join('');

  var stepTitles = {
    1: 'Domain details',
    2: 'Hosting configuration',
    3: 'Cloudflare DNS',
    4: 'SSL / TLS',
    5: 'Review and deploy'
  };

  var stepSubtitles = {
    1: 'Choose the website role, domain name, and document root.',
    2: 'Choose how requests reach the application or document root.',
    3: 'Set Cloudflare proxy behavior and DNS records.',
    4: 'Choose origin encryption and HTTPS policy.',
    5: 'Review the configuration before applying it.'
  };

  var stepMarkup = '';
  if (step === 1) {
    var roleCards = [
      ['primary', 'Primary Domain', 'Main site root (/var/www/html). One per workspace.', Boolean(primaryRec)],
      ['addon', 'Addon Domain', 'Independent site in /var/www/{domain}/public_html.', false],
      ['subdomain', 'Subdomain', 'Prefix under an existing parent domain.', false],
      ['alias', 'Alias / Parked', 'Mirror the primary domain (HTTP 200 or 301).', false]
    ].map(function(item) {
      var active = draft.domain_role === item[0];
      var disabled = item[3];
      return '<button type="button" class="np-add-choice' + (active ? ' active' : '') + '"' + (disabled ? ' disabled title="Primary domain already exists"' : '') + ' onclick="npanelWizardPickOption(\'domain_role\',\'' + item[0] + '\')">'
        + '<div class="np-add-choice-top">' + (disabled ? '<span class="np-add-pill-tag">Exists</span>' : (active ? '<span class="np-add-pill-tag">Selected</span>' : '')) + '</div>'
        + '<strong>' + item[1] + '</strong>'
        + '<small>' + item[2] + '</small>'
        + '</button>';
    }).join('');

    var parentOptions = (npanelDomains && npanelDomains.length ? npanelDomains : [{ domain: draft.parent_domain || 'hostinesia.my.id' }]).map(function(d) {
      var sel = (draft.parent_domain || '') === d.domain ? ' selected' : '';
      return '<option value="' + npanelHref(d.domain) + '"' + sel + '>' + npanelHref(d.domain) + '</option>';
    }).join('');

    var domainInputHtml = draft.domain_role === 'subdomain'
      ? '<div class="np-field" style="grid-column:1 / -1"><label>Subdomain Name *</label>'
        + '<div class="np-add-sub-combo">'
          + '<input class="np-add-mono" maxlength="63" name="subdomain_prefix" value="' + npanelHref(draft.subdomain_prefix) + '" placeholder="api" oninput="npanelWizardSyncLive(this)">'
          + '<span class="np-add-sub-dot">.</span>'
          + '<select class="np-add-mono" name="parent_domain" onchange="npanelWizardSyncLive(this)">' + parentOptions + '</select>'
        + '</div>'
        + '<div id="np-add-domain-feedback" class="np-add-feedback"></div>'
      + '</div>'
      : '<div class="np-field" style="grid-column:1 / -1"><label>Domain Name *</label>'
        + '<input class="np-add-mono" required maxlength="253" name="domain" value="' + npanelHref(draft.domain) + '" placeholder="nl.brand.id" oninput="npanelWizardSyncLive(this)">'
        + '<div id="np-add-domain-feedback" class="np-add-feedback"></div>'
      + '</div>';

    var roleExtraHtml = '';
    if (draft.domain_role === 'addon') {
      var aliasBase = (effectiveDomain || 'site').split('.')[0];
      var primaryHost = primaryRec ? primaryRec.domain : 'primary.local';
      roleExtraHtml = '<div class="np-small">Internal Subdomain Alias: <span id="np-add-addon-alias" class="np-add-mono">' + npanelHref(aliasBase + '.' + primaryHost) + '</span></div>';
    } else if (draft.domain_role === 'alias') {
      roleExtraHtml = '<div class="np-field"><label>Alias Behavior</label><select name="alias_mode" onchange="npanelWizardSyncLive(this)">'
        + '<option value="200"' + (draft.alias_mode !== '301' ? ' selected' : '') + '>Mirror Primary Domain (HTTP 200)</option>'
        + '<option value="301"' + (draft.alias_mode === '301' ? ' selected' : '') + '>301 Permanent Redirect to Primary</option>'
        + '</select></div>';
    }

    stepMarkup = '<div class="np-add-section">'
        + '<div class="np-add-role-grid">' + roleCards + '</div>'
      + '</div>'
      + '<div class="np-add-section">'
        + '<div class="np-form-grid">'
          + domainInputHtml
          + '<div class="np-field" style="grid-column:1 / -1"><label>Document Root *</label>'
            + '<div class="np-add-input-icon">' + npanelAddIcon('folder', 16, 'DF414F')
              + '<input class="np-add-mono" maxlength="255" name="document_root" value="' + npanelHref(draft.share_doc_root ? '/var/www/html' : computedDocRoot) + '" placeholder="/var/www/nl.brand.id/public_html" oninput="npanelWizardSyncLive(this)">'
            + '</div>'
          + '</div>'
        + '</div>'
        + roleExtraHtml
        + '<div class="np-add-toggle-row">'
          + '<label><input type="checkbox" name="share_doc_root"' + (draft.share_doc_root ? ' checked' : '') + ' onchange="npanelWizardSaveInputs();npanelRenderAddDomain(document.getElementById(\'npanel-main\'))"> Share document root (<span class="np-add-mono">/var/www/html</span>) with primary domain</label>'
          + '<span class="np-small">Shared with primary website</span>'
        + '</div>'
        + '<div class="np-add-toggle-row">'
          + '<label><input type="checkbox" name="create_default_dir"' + (draft.create_default_dir !== false ? ' checked' : '') + ' onchange="npanelWizardSaveInputs()"> Create default directory &amp; index file</label>'
          + '<span class="np-small">Safe path (no ../)</span>'
        + '</div>'
      + '</div>'
      + '<div class="np-add-section">'
        + '<div class="np-form-grid">'
          + '<div class="np-field"><label>Website Label</label><input maxlength="2000" name="description" value="' + npanelHref(draft.description) + '" placeholder="Northline Storefront" oninput="npanelWizardSyncLive(this)"></div>'
          + '<div class="np-field"><label>Account / Owner</label><select name="owner" onchange="npanelWizardSyncLive(this)">'
            + '<option value="Administrator"' + (draft.owner === 'Administrator' ? ' selected' : '') + '>Administrator</option>'
            + '<option value="Admin Team"' + (draft.owner === 'Admin Team' ? ' selected' : '') + '>Admin Team</option>'
            + '<option value="Client Account"' + (draft.owner === 'Client Account' ? ' selected' : '') + '>Client Account</option>'
          + '</select></div>'
          + '<div class="np-field" style="grid-column:1 / -1"><label>WWW Redirection Policy</label><select name="www_redirect" onchange="npanelWizardSaveInputs()">'
            + '<option value="none"' + ((draft.www_redirect || 'none') === 'none' ? ' selected' : '') + '>No automatic redirect (Serve both root &amp; www)</option>'
            + '<option value="to_non_www"' + (draft.www_redirect === 'to_non_www' ? ' selected' : '') + '>Redirect www to root domain (301)</option>'
            + '<option value="to_www"' + (draft.www_redirect === 'to_www' ? ' selected' : '') + '>Redirect root domain to www (301)</option>'
          + '</select></div>'
        + '</div>'
      + '</div>'
      + '<div class="np-actions" style="justify-content:space-between">'
        + '<button type="button" class="np-add-btn-sec" onclick="npanelResetAddWizard();npanelGo(\'websites\')">Cancel</button>'
        + '<button type="button" id="np-add-continue-step2" class="np-add-btn-pri" onclick="npanelWizardGoStep(2)">Continue to Hosting</button>'
      + '</div>';
  } else if (step === 2) {
    var stackCards = [
      ['reverse_proxy', 'Reverse Proxy / App Upstream', 'Proxy traffic to Node.js, Go, Python, or Docker upstream.', 'App proxy'],
      ['static_php', 'Document Root / Static & PHP', 'Serve static assets or PHP from the selected document root.', 'Static / PHP']
    ].map(function(item) {
      var active = (draft.hosting_mode || 'reverse_proxy') === item[0];
      return '<button type="button" class="np-add-choice' + (active ? ' active' : '') + '" onclick="npanelWizardPickOption(\'hosting_mode\',\'' + item[0] + '\')">'
        + '<div class="np-add-choice-top"><span class="np-add-pill-tag">' + item[3] + '</span></div>'
        + '<strong>' + item[1] + '</strong>'
        + '<small>' + item[2] + '</small></button>';
    }).join('');

    var transportCards = [
      ['existing_server', 'Local Nginx Upstream', 'Direct proxy_pass on local host.'],
      ['cloudflare_tunnel', 'Cloudflare Tunnel', 'Zero-Trust cloudflared ingress.'],
      ['external_hosting', 'External Origin IP', 'Forward to remote origin server.'],
      ['custom', 'Custom Virtual Host', 'Register and customize manually.']
    ].map(function(item) {
      var active = draft.hosting_type === item[0];
      return '<button type="button" class="np-add-choice' + (active ? ' active' : '') + '" onclick="npanelWizardPickOption(\'hosting_type\',\'' + item[0] + '\')">'
        + '<div class="np-add-choice-top"><strong>' + item[1] + '</strong><span class="np-add-pill-tag">' + (active ? 'Active' : 'Mode') + '</span></div>'
        + '<small>' + item[2] + '</small></button>';
    }).join('');

    var stackFields = draft.hosting_mode === 'static_php'
      ? '<div class="np-form-grid">'
          + '<div class="np-field"><label>Physical Document Root</label><input class="np-add-mono" maxlength="255" name="document_root" value="' + npanelHref(computedDocRoot) + '" oninput="npanelWizardSyncLive(this)"></div>'
          + '<div class="np-field"><label>PHP Version</label><select name="php_version" onchange="npanelWizardSyncLive(this)">'
            + '<option value="static"' + (draft.php_version === 'static' ? ' selected' : '') + '>Disabled / Static Only</option>'
            + '<option value="php82"' + (draft.php_version === 'php82' ? ' selected' : '') + '>PHP 8.2</option>'
            + '<option value="php83"' + (draft.php_version === 'php83' ? ' selected' : '') + '>PHP 8.3</option>'
          + '</select></div>'
        + '</div>'
        + '<div class="np-add-toggle-row"><label><input type="checkbox" name="generate_index"' + (draft.generate_index !== false ? ' checked' : '') + ' onchange="npanelWizardSaveInputs()"> Generate default index.html if folder is empty</label></div>'
      : '<div class="np-form-grid">'
          + '<div class="np-field"><label>Upstream Target</label><input class="np-add-mono" maxlength="255" name="target_service" value="' + npanelHref(draft.target_service) + '" placeholder="127.0.0.1 or northline" oninput="npanelWizardSyncLive(this)"></div>'
          + '<div class="np-field"><label>Application Port</label><input class="np-add-mono" type="number" min="1" max="65535" name="application_port" value="' + npanelHref(draft.application_port) + '" placeholder="9000" oninput="npanelWizardSyncLive(this)"></div>'
        + '</div>'
        + '<div id="np-add-port-warn" class="np-add-badge-warn" style="display:none">' + npanelAddIcon('error', 14, 'DF414F') + ' Non-blocking: ensure upstream port is listening before live traffic.</div>'
        + '<div class="np-add-toggle-row"><label><input type="checkbox" name="websocket_support"' + (draft.websocket_support !== false ? ' checked' : '') + ' onchange="npanelWizardSaveInputs()"> Enable WebSocket Support (Upgrade &amp; Connection headers)</label></div>'
        + '<div class="np-add-toggle-row"><label><input type="checkbox" name="health_check_enabled"' + (draft.health_check_enabled ? ' checked' : '') + ' onchange="npanelWizardSaveInputs()"> Health Check Endpoint</label>'
          + '<input class="np-add-mono" style="width:140px;padding:5px 8px;border:1px solid #E5E7EB;border-radius:6px;font-size:12px" name="health_check_path" value="' + npanelHref(draft.health_check_path || '/health') + '" placeholder="/health">'
        + '</div>';

    stepMarkup = '<div class="np-add-section">'
        + '<div class="np-add-choice-grid">' + stackCards + '</div>'
      + '</div>'
      + '<div class="np-add-section">' + stackFields + '</div>'
      + '<div class="np-add-section">'
        + '<div class="np-form-grid">'
          + '<div class="np-field"><label>Disk Quota</label><select name="disk_quota" onchange="npanelWizardSaveInputs()">'
            + '<option value="unlimited"' + ((draft.disk_quota || 'unlimited') === 'unlimited' ? ' selected' : '') + '>Unlimited</option>'
            + '<option value="1024"' + (draft.disk_quota === '1024' ? ' selected' : '') + '>1 GB (1024 MB)</option>'
            + '<option value="5120"' + (draft.disk_quota === '5120' ? ' selected' : '') + '>5 GB (5120 MB)</option>'
            + '<option value="10240"' + (draft.disk_quota === '10240' ? ' selected' : '') + '>10 GB (10240 MB)</option>'
            + '<option value="51200"' + (draft.disk_quota === '51200' ? ' selected' : '') + '>50 GB (51200 MB)</option>'
          + '</select></div>'
          + '<div class="np-field"><label>Monthly Bandwidth Limit</label><select name="bandwidth_limit" onchange="npanelWizardSaveInputs()">'
            + '<option value="unlimited"' + ((draft.bandwidth_limit || 'unlimited') === 'unlimited' ? ' selected' : '') + '>Unlimited</option>'
            + '<option value="100"' + (draft.bandwidth_limit === '100' ? ' selected' : '') + '>100 GB / month</option>'
            + '<option value="500"' + (draft.bandwidth_limit === '500' ? ' selected' : '') + '>500 GB / month</option>'
            + '<option value="1000"' + (draft.bandwidth_limit === '1000' ? ' selected' : '') + '>1 TB / month</option>'
          + '</select></div>'
          + '<div class="np-field"><label>Directory Permission / Isolator</label><select name="dir_permission" onchange="npanelWizardSaveInputs()">'
            + '<option value="www-data"' + (draft.dir_permission === 'www-data' ? ' selected' : '') + '>www-data (Standard Nginx)</option>'
            + '<option value="user-isolator"' + (draft.dir_permission === 'user-isolator' ? ' selected' : '') + '>User Isolator</option>'
          + '</select></div>'
          + '<div class="np-field"><label>Account / Owner</label><input name="owner" value="' + npanelHref(draft.owner || 'Administrator') + '" oninput="npanelWizardSyncLive(this)"></div>'
        + '</div>'
        + '<div class="np-add-toggle-row"><label><input type="checkbox" name="enable_compression"' + (draft.enable_compression !== false ? ' checked' : '') + ' onchange="npanelWizardSaveInputs()"> Enable Gzip / Brotli HTTP Compression</label><span class="np-small">Performance</span></div>'
        + '<div class="np-add-choice-grid">' + transportCards + '</div>'
      + '</div>'
      + '<div class="np-actions" style="justify-content:space-between">'
        + '<button type="button" class="np-add-btn-sec" onclick="npanelWizardGoStep(1)">Back</button>'
        + '<button type="button" class="np-add-btn-pri" onclick="npanelWizardGoStep(3)">Continue to Cloudflare DNS</button>'
      + '</div>';
  } else if (step === 3) {
    var isProxied = draft.cloudflare_proxy !== 'dns_only';
    stepMarkup = '<div class="np-add-cf-bar">'
        + '<div><strong style="font-size:13px">Cloudflare Proxy Status</strong><div class="np-small">' + (isProxied ? 'Proxied: Traffic routes through Cloudflare CDN, WAF &amp; DDoS shield.' : 'DNS Only: Traffic bypasses Cloudflare proxy directly to origin IP.') + '</div></div>'
        + '<button type="button" class="np-add-cf-cloud ' + (isProxied ? 'proxied' : '') + '" onclick="npanelWizardPickOption(\'cloudflare_proxy\',\'' + (isProxied ? 'dns_only' : 'proxied') + '\')">'
          + npanelAddIcon('cloud-sync', 16, 'DF414F') + ' ' + (isProxied ? 'Proxied (CDN + WAF)' : 'DNS Only (Bypass)')
        + '</button>'
      + '</div>'
      + '<div class="np-add-section">'
        + '<div class="np-form-grid">'
          + '<div class="np-field" style="grid-column:1 / -1"><label>Cloudflare Zone ID</label>'
            + '<div style="display:flex;gap:8px"><input class="np-add-mono" maxlength="32" name="cloudflare_zone_id" value="' + npanelHref(draft.cloudflare_zone_id) + '" placeholder="32-character Cloudflare Zone ID (optional for Manual DNS)" oninput="npanelWizardSyncLive(this)">'
            + '<button type="button" class="np-add-btn-sec" style="white-space:nowrap" onclick="npanelWizardLoadZones()">' + npanelAddIcon('refresh', 16, 'DF414F') + ' Load Zones</button></div>'
          + '</div>'
        + '</div>'
        + '<div id="np-add-zones-box"></div>'
      + '</div>'
      + '<div class="np-add-section">'
        + '<div class="np-add-toggle-row"><label><input type="checkbox" name="auto_dns_root"' + (draft.auto_dns_root !== false ? ' checked' : '') + ' onchange="npanelWizardSaveInputs()"> Auto-provision A / CNAME record for <span class="np-add-mono">@</span> (root)</label></div>'
        + '<div class="np-add-toggle-row"><label><input type="checkbox" name="auto_dns_www"' + (draft.auto_dns_www !== false ? ' checked' : '') + ' onchange="npanelWizardSaveInputs()"> Auto-provision A / CNAME record for <span class="np-add-mono">www</span></label></div>'
        + '<div class="np-add-toggle-row"><label><input type="checkbox" name="auto_dns_mx"' + (draft.auto_dns_mx ? ' checked' : '') + ' onchange="npanelWizardSaveInputs()"> Auto-provision Mail MX &amp; SPF (TXT) template</label><span class="np-small">Email DNS</span></div>'
        + '<div class="np-form-grid">'
          + '<div class="np-field"><label>DNS TTL</label><select name="dns_ttl" onchange="npanelWizardSaveInputs()">'
            + '<option value="auto"' + ((draft.dns_ttl || 'auto') === 'auto' ? ' selected' : '') + '>Auto (Cloudflare Default)</option>'
            + '<option value="60"' + (draft.dns_ttl === '60' ? ' selected' : '') + '>1 Minute (60s)</option>'
            + '<option value="300"' + (draft.dns_ttl === '300' ? ' selected' : '') + '>5 Minutes (300s)</option>'
            + '<option value="3600"' + (draft.dns_ttl === '3600' ? ' selected' : '') + '>1 Hour (3600s)</option>'
          + '</select></div>'
          + '<div class="np-field"><label>Email Routing (MX)</label><select name="email_routing" onchange="npanelWizardSaveInputs()">'
            + '<option value="local"' + ((draft.email_routing || 'local') === 'local' ? ' selected' : '') + '>Local Mail Exchanger</option>'
            + '<option value="remote"' + (draft.email_routing === 'remote' ? ' selected' : '') + '>Remote Mail Exchanger (External MX)</option>'
            + '<option value="disabled"' + (draft.email_routing === 'disabled' ? ' selected' : '') + '>Disabled (No Email)</option>'
          + '</select></div>'
        + '</div>'
        + '<div class="np-field"><label>Existing Record Conflict Policy</label><select name="dns_conflict_policy" onchange="npanelWizardSaveInputs()">'
          + '<option value="overwrite"' + (draft.dns_conflict_policy !== 'keep' ? ' selected' : '') + '>Overwrite existing @ / www records</option>'
          + '<option value="keep"' + (draft.dns_conflict_policy === 'keep' ? ' selected' : '') + '>Keep existing records untouched</option>'
        + '</select></div>'
      + '</div>'
      + '<div class="np-actions" style="justify-content:space-between">'
        + '<button type="button" class="np-add-btn-sec" onclick="npanelWizardGoStep(2)">Back</button>'
        + '<button type="button" class="np-add-btn-pri" onclick="npanelWizardGoStep(4)">Continue to SSL / TLS</button>'
      + '</div>';
  } else if (step === 4) {
    var sslCards = [
      ['full_strict', 'Full (Strict)', 'End-to-end encryption with a valid origin certificate (recommended).', 'Recommended'],
      ['full', 'Full (Origin CA)', 'End-to-end encryption using Cloudflare Origin CA or a self-signed certificate.', 'Origin CA'],
      ['flexible', 'Flexible', 'Encrypts visitor-to-Cloudflare only (HTTP to origin).', 'Legacy'],
      ['letsencrypt', 'Let\'s Encrypt (Certbot)', 'Automated DV certificate for DNS-only origins.', 'Certbot']
    ].map(function(item) {
      var active = (draft.ssl_profile || 'full_strict') === item[0];
      return '<button type="button" class="np-add-choice' + (active ? ' active' : '') + '" onclick="npanelWizardPickOption(\'ssl_profile\',\'' + item[0] + '\')">'
        + '<div class="np-add-choice-top"><span class="np-add-pill-tag">' + item[3] + '</span></div>'
        + '<strong>' + item[1] + '</strong>'
        + '<small>' + item[2] + '</small></button>';
    }).join('');

    stepMarkup = '<div class="np-add-ssl-diagram">'
        + '<span class="np-add-ssl-node">Visitor Browser</span><span>&rarr; HTTPS &rarr;</span>'
        + '<span class="np-add-ssl-node edge">Cloudflare Edge (' + npanelHref(draft.cloudflare_proxy === 'dns_only' ? 'DNS Only' : 'Proxied') + ')</span><span>&rarr; TLS &rarr;</span>'
        + '<span class="np-add-ssl-node np-add-mono">Origin (' + npanelHref(draft.target_service || 'northline') + ')</span>'
      + '</div>'
      + '<div class="np-add-choice-grid">' + sslCards + '</div>'
      + '<div class="np-add-section">'
        + '<div class="np-form-grid">'
          + '<div class="np-field"><label>Origin Certificate Management</label><select name="origin_cert_type" onchange="npanelWizardSaveInputs()">'
            + '<option value="cf_origin_15y"' + (draft.origin_cert_type !== 'certbot' ? ' selected' : '') + '>Cloudflare Origin CA (15 Years)</option>'
            + '<option value="certbot"' + (draft.origin_cert_type === 'certbot' ? ' selected' : '') + '>Let\'s Encrypt (Certbot Auto-Renew)</option>'
          + '</select></div>'
          + '<div class="np-field"><label>Minimum TLS Version</label><select name="min_tls_version" onchange="npanelWizardSaveInputs()">'
            + '<option value="1.2"' + ((draft.min_tls_version || '1.2') === '1.2' ? ' selected' : '') + '>TLS 1.2 (Recommended)</option>'
            + '<option value="1.3"' + (draft.min_tls_version === '1.3' ? ' selected' : '') + '>TLS 1.3 Only (Strict)</option>'
          + '</select></div>'
        + '</div>'
        + '<div class="np-add-toggle-row"><label><input type="checkbox" name="always_https"' + (draft.always_https !== false ? ' checked' : '') + ' onchange="npanelWizardSaveInputs()"> Always Use HTTPS (Redirect HTTP to HTTPS)</label></div>'
        + '<div class="np-add-toggle-row"><label><input type="checkbox" name="auto_https_rewrites"' + (draft.auto_https_rewrites !== false ? ' checked' : '') + ' onchange="npanelWizardSaveInputs()"> Automatic HTTPS Rewrites (Prevent mixed content)</label></div>'
        + '<div class="np-add-toggle-row"><label><input type="checkbox" name="hsts_enabled"' + (draft.hsts_enabled ? ' checked' : '') + ' onchange="npanelWizardSaveInputs()"> Enable HSTS (HTTP Strict Transport Security)</label><span class="np-small">Security</span></div>'
        + '<div class="np-add-toggle-row"><label><input type="checkbox" name="disable_directory_index"' + (draft.disable_directory_index !== false ? ' checked' : '') + ' onchange="npanelWizardSaveInputs()"> Disable Directory Indexing (autoindex off)</label><span class="np-small">Nginx setting</span></div>'
      + '</div>'
      + '<div class="np-actions" style="justify-content:space-between">'
        + '<button type="button" class="np-add-btn-sec" onclick="npanelWizardGoStep(3)">Back</button>'
        + '<button type="button" class="np-add-btn-pri" onclick="npanelWizardGoStep(5)">Review and deploy</button>'
      + '</div>';
  } else {
    stepMarkup = '<div class="np-wm-info-grid" style="padding:0">'
        + '<div class="np-wm-info-item"><div class="np-wm-info-label">Domain</div><div class="np-wm-info-value np-add-mono">' + npanelHref(effectiveDomain) + '</div></div>'
        + '<div class="np-wm-info-item"><div class="np-wm-info-label">Role</div><div class="np-wm-info-value">' + npanelHref(draft.domain_role) + '</div></div>'
        + '<div class="np-wm-info-item"><div class="np-wm-info-label">Document Root</div><div class="np-wm-info-value np-add-mono">' + npanelHref(draft.share_doc_root ? '/var/www/html' : computedDocRoot) + '</div></div>'
        + '<div class="np-wm-info-item"><div class="np-wm-info-label">Stack</div><div class="np-wm-info-value">' + npanelHref(draft.hosting_mode === 'static_php' ? 'Static / PHP' : 'Reverse Proxy') + '</div></div>'
        + '<div class="np-wm-info-item"><div class="np-wm-info-label">Upstream</div><div class="np-wm-info-value np-add-mono">' + npanelHref((draft.target_service || 'northline') + (draft.application_port ? (':' + draft.application_port) : '')) + '</div></div>'
        + '<div class="np-wm-info-item"><div class="np-wm-info-label">Quotas (Disk / BW)</div><div class="np-wm-info-value">' + npanelHref((draft.disk_quota || 'unlimited') + ' / ' + (draft.bandwidth_limit || 'unlimited')) + '</div></div>'
        + '<div class="np-wm-info-item"><div class="np-wm-info-label">Proxy &amp; DNS TTL</div><div class="np-wm-info-value">' + npanelHref((draft.cloudflare_proxy === 'dns_only' ? 'DNS Only' : 'Proxied') + ' · TTL ' + (draft.dns_ttl || 'auto')) + '</div></div>'
        + '<div class="np-wm-info-item"><div class="np-wm-info-label">SSL &amp; Security</div><div class="np-wm-info-value">' + npanelHref((draft.ssl_profile || draft.ssl_mode) + ' · TLS ' + (draft.min_tls_version || '1.2') + (draft.hsts_enabled ? ' · HSTS' : '')) + '</div></div>'
      + '</div>'
      + '<div id="np-add-pipeline-box"></div>'
      + '<div class="np-actions" style="justify-content:space-between">'
        + '<button type="button" class="np-add-btn-sec" onclick="npanelWizardGoStep(4)">Back</button>'
        + '<button type="submit" id="np-add-deploy-btn" class="np-add-btn-pri">Deploy website</button>'
      + '</div>';
  }

  var roleLabels = { primary: 'Primary Domain', addon: 'Addon Domain', subdomain: 'Subdomain', alias: 'Alias / Parked' };
  var summaryRowsHtml = ''
    + '<div class="np-add-summary-row"><span class="np-add-summary-key">Role</span><span class="np-add-summary-val">' + npanelHref(roleLabels[draft.domain_role] || 'Addon Domain') + '</span></div>'
    + '<div class="np-add-summary-row"><span class="np-add-summary-key">Domain</span><span class="np-add-summary-val-wrap"><span class="np-add-summary-val np-add-mono" id="np-sum-domain">' + npanelHref(effectiveDomain || 'Not set yet') + '</span>'
      + '<button type="button" class="np-add-copy-btn" title="Copy Domain" onclick="npanelWizardCopy(document.getElementById(\'np-sum-domain\').textContent,this)">' + npanelAddIcon('copy', 14, 'DF414F') + '</button></span></div>'
    + '<div class="np-add-summary-row"><span class="np-add-summary-key">Doc Root</span><span class="np-add-summary-val-wrap"><span class="np-add-summary-val np-add-mono" id="np-sum-docroot">' + npanelHref(draft.share_doc_root ? '/var/www/html' : computedDocRoot) + '</span>'
      + '<button type="button" class="np-add-copy-btn" title="Copy Document Root" onclick="npanelWizardCopy(document.getElementById(\'np-sum-docroot\').textContent,this)">' + npanelAddIcon('copy', 14, 'DF414F') + '</button></span></div>'
    + '<div class="np-add-summary-row"><span class="np-add-summary-key">Stack</span><span class="np-add-summary-val">' + npanelHref(draft.hosting_mode === 'static_php' ? 'Static / PHP' : 'Reverse Proxy') + '</span></div>'
    + '<div class="np-add-summary-row"><span class="np-add-summary-key">Upstream</span><span class="np-add-summary-val np-add-mono" id="np-sum-service">' + npanelHref(draft.hosting_mode === 'static_php' ? ('PHP: ' + (draft.php_version || 'static')) : ((draft.target_service || 'northline') + (draft.application_port ? ':' + draft.application_port : ''))) + '</span></div>'
    + '<div class="np-add-summary-row"><span class="np-add-summary-key">Quotas</span><span class="np-add-summary-val">' + npanelHref((draft.disk_quota || 'unlimited') + ' / ' + (draft.bandwidth_limit || 'unlimited')) + '</span></div>'
    + '<div class="np-add-summary-row"><span class="np-add-summary-key">CF Proxy</span><span class="np-add-summary-val">' + (draft.cloudflare_proxy === 'dns_only' ? 'DNS Only' : 'Proxied') + '</span></div>'
    + '<div class="np-add-summary-row"><span class="np-add-summary-key">Zone ID</span><span class="np-add-summary-val-wrap"><span class="np-add-summary-val np-add-mono" id="np-sum-zone">' + npanelHref((draft.cloudflare_zone_id || '').trim() || 'Manual / Later') + '</span>'
      + '<button type="button" class="np-add-copy-btn" title="Copy Zone ID" onclick="npanelWizardCopy(document.getElementById(\'np-sum-zone\').textContent,this)">' + npanelAddIcon('copy', 14, 'DF414F') + '</button></span></div>'
    + '<div class="np-add-summary-row"><span class="np-add-summary-key">SSL / TLS</span><span class="np-add-summary-val">' + npanelHref((draft.ssl_profile === 'full_strict' ? 'Full (Strict)' : (draft.ssl_profile || draft.ssl_mode)) + ' · TLS ' + (draft.min_tls_version || '1.2')) + '</span></div>';

  main.innerHTML = '<div class="np-add-wrap">'
    + '<div class="np-add-header">'
      + '<div>'
        + '<div class="np-add-breadcrumb"><button type="button" onclick="npanelGo(\'websites\')">Websites</button><span>/</span><span>Add Website</span></div>'
        + '<h3>Add website</h3>'
        + '<p>Set the domain, hosting target, DNS, and TLS before deployment.</p>'
      + '</div>'
    + '</div>'
    + '<div class="np-wizard-steps">' + stepperItems + '</div>'
    + '<div class="np-add-layout">'
      + '<div class="np-add-card">'
        + '<div class="np-add-card-head"><div><h4 class="np-add-card-title">' + stepTitles[step] + '</h4><div class="np-add-card-sub">' + stepSubtitles[step] + '</div></div></div>'
        + '<div class="np-add-card-body">'
          + '<div id="npanel-domain-form-message" style="display:none;padding:10px 12px;font-size:12px;border-radius:6px"></div>'
          + '<form id="npanel-add-wizard-form" onsubmit="npanelWizardSubmit(event)" style="display:grid;gap:20px">' + stepMarkup + '</form>'
        + '</div>'
      + '</div>'
      + '<aside class="np-add-summary">'
        + '<div class="np-add-summary-head"><span class="np-add-summary-head-title">Configuration summary</span></div>'
        + '<div class="np-add-summary-body">' + summaryRowsHtml + '</div>'
      + '</aside>'
    + '</div>'
    + '<div class="np-add-mobile-summary">'
      + '<button type="button" class="np-add-summary-head" style="width:100%;border:0;cursor:pointer;font-family:inherit" onclick="npanelWizardToggleMobileSummary()">'
        + '<span class="np-add-summary-head-title">Configuration: <span class="np-add-mono">' + npanelHref(effectiveDomain || 'Not set') + '</span></span>'
        + '<span class="np-add-pill-tag">Details</span>'
      + '</button>'
      + '<div id="np-add-mobile-summary-body" class="np-add-summary-body" style="display:' + (npanelWizardMobileSummaryOpen ? 'grid' : 'none') + '">' + summaryRowsHtml + '</div>'
    + '</div>'
  + '</div>';

  if (step === 1) npanelUpdateDomainValidationUI();
}

NPanelMenus.register('add-domain', npanelRenderAddDomain);
