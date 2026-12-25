async function npanelRenderCloudflareApi(main) {
  var statusResponse;
  try {
    statusResponse = await api('/api/admin/cloudflare/status');
  } catch (error) {
    statusResponse = { success: false, status: 'unreachable', message: error.message };
  }
  var overviewResponse;
  try {
    overviewResponse = await api('/api/admin/npanel/cloudflare/overview');
  } catch (error) {
    overviewResponse = { success: false, message: error.message };
  }
  var overview = overviewResponse.overview || {};
  var verification = statusResponse.verification || {};
  main.innerHTML = '<div class="np-cp-wrap np-api-management">'
    + '<div class="np-cp-head">'
      + '<div>'
        + '<div class="np-cp-crumb"><button type="button" onclick="npanelGo(\'cloudflare\')">Cloudflare</button><span>/</span><span>API Management</span></div>'
        + '<h3 class="np-cp-title">Cloudflare API Management</h3>'
        + '<p class="np-cp-sub">Cloudflare token verification and API connectivity.</p>'
      + '</div>'
      + '<div class="np-cp-actions">'
        + '<button type="button" class="np-cp-btn" onclick="npanelLoad()"><i class="ri-refresh-line" aria-hidden="true"></i>Refresh</button>'
        + '<button type="button" class="np-cp-btn" onclick="npanelCheckCloudflare()"><i class="ri-checkbox-circle-line" aria-hidden="true"></i>Run Token Check</button>'
        + '<button type="button" class="np-cp-btn" onclick="npanelGo(\'cloudflare\')"><i class="ri-cloud-line" aria-hidden="true"></i>Zone Overview</button>'
      + '</div>'
    + '</div>'
    + '<div class="np-cp-kpis">'
      + '<div class="np-cp-kpi"><div class="np-cp-kpi-top"><span class="np-cp-kpi-label">Configuration</span><i class="ri-settings-3-line" aria-hidden="true"></i></div><div class="np-cp-kpi-val">' + (overview.configured ? 'Configured' : 'Not Configured') + '</div><div class="np-cp-kpi-note">Read from server environment</div></div>'
      + '<div class="np-cp-kpi"><div class="np-cp-kpi-top"><span class="np-cp-kpi-label">Verification</span><i class="ri-checkbox-circle-line" aria-hidden="true"></i></div><div class="np-cp-kpi-val">' + npanelHref(statusResponse.status || 'unknown') + '</div><div class="np-cp-kpi-note">' + npanelHref(statusResponse.message || 'Ready') + '</div></div>'
      + '<div class="np-cp-kpi"><div class="np-cp-kpi-top"><span class="np-cp-kpi-label">Token Status</span><i class="ri-lock-2-line" aria-hidden="true"></i></div><div class="np-cp-kpi-val">' + npanelHref(verification.status || (overview.token && overview.token.status) || 'unknown') + '</div><div class="np-cp-kpi-note">' + (verification.expires_on ? ('Expires ' + npanelFormatDate(verification.expires_on)) : 'No expiry reported') + '</div></div>'
      + '<div class="np-cp-kpi"><div class="np-cp-kpi-top"><span class="np-cp-kpi-label">Zones Visible</span><i class="ri-earth-line" aria-hidden="true"></i></div><div class="np-cp-kpi-val">' + (overview.zones || []).length + '</div><div class="np-cp-kpi-note">Read-only account inventory</div></div>'
    + '</div>'
    + (!statusResponse.success ? '<div class="np-cp-note">' + npanelHref(statusResponse.message || 'Token verification did not complete.') + '</div>' : '')
    + '<section class="np-cp-card">'
      + '<div class="np-cp-card-head"><h4 class="np-cp-card-title"><i class="ri-shield-check-line" aria-hidden="true"></i>Required Token Permissions</h4><span class="np-cp-pill">CLOUDFLARE_API_TOKEN</span></div>'
      + '<div class="np-table-wrap"><table class="np-cp-table"><thead><tr><th>Scope</th><th>Access</th><th>Used By</th></tr></thead><tbody>'
        + '<tr><td><strong>Zone &rarr; Zone</strong></td><td><span class="np-cp-pill">Read</span></td><td>Zone discovery, nameservers, status</td></tr>'
        + '<tr><td><strong>Zone &rarr; DNS</strong></td><td><span class="np-cp-pill">Edit</span></td><td>DNS Zone Editor, Subdomain Manager, Add Domain</td></tr>'
        + '<tr><td><strong>Zone &rarr; Cache Purge</strong></td><td><span class="np-cp-pill">Purge</span></td><td>Cache Management (Purge everything / URLs / Hosts)</td></tr>'
        + '<tr><td><strong>Zone &rarr; Zone Settings</strong></td><td><span class="np-cp-pill">Read</span></td><td>SSL/TLS mode &amp; edge status inspection</td></tr>'
      + '</tbody></table></div>'
    + '</section>'
    + '<section class="np-cp-card">'
      + '<div class="np-cp-card-head"><h4 class="np-cp-card-title"><i class="ri-code-box-line" aria-hidden="true"></i>Diagnostic API Payload</h4>'
        + '<button type="button" class="np-cp-btn" onclick="npanelToggleApiJson()">Toggle Raw JSON</button></div>'
      + '<div id="np-api-json-box" class="np-cp-card-body"' + (npanelApiJsonOpen ? '' : ' hidden') + '>'
        + '<pre class="np-cp-pre">' + npanelHref(JSON.stringify({ status: statusResponse, overview: { configured: overview.configured, token: overview.token, pagination: overview.pagination } }, null, 2)) + '</pre>'
      + '</div>'
    + '</section>'
  + '</div>';
}

NPanelMenus.register('cloudflare-api', npanelRenderCloudflareApi);
