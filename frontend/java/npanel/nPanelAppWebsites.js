async function npanelRenderWebsites(main) {
  var results = await Promise.allSettled([
    api('/api/admin/domains'),
    api('/api/admin/npanel/websites/summary')
  ]);
  var domainsResult = results[0];
  if (domainsResult.status !== 'fulfilled' || !domainsResult.value || !domainsResult.value.success) {
    var errMsg = (domainsResult.status === 'rejected' && domainsResult.reason && domainsResult.reason.message)
      || (domainsResult.value && domainsResult.value.message)
      || 'Could not load domains';
    throw new Error(errMsg);
  }
  npanelDomains = Array.isArray(domainsResult.value.domains) ? domainsResult.value.domains : [];
  var summaryResult = results[1];
  var backendSummary = (summaryResult.status === 'fulfilled' && summaryResult.value && summaryResult.value.success)
    ? summaryResult.value.summary
    : null;
  npanelWebsiteSummary = backendSummary || {
    total: npanelDomains.length,
    active: npanelDomains.filter(function(domain) {
      return String(domain.status || '').toLowerCase() === 'active';
    }).length,
    pending: npanelDomains.filter(function(domain) {
      var status = String(domain.status || '').toLowerCase();
      return status === 'pending' || status === 'pending_setup' || status === 'pending-setup';
    }).length,
    suspended: npanelDomains.filter(function(domain) {
      return String(domain.status || '').toLowerCase() === 'suspended';
    }).length,
    disk_used_bytes: null,
    bandwidth_used_bytes: null,
    disk_note: 'Not configured: no per-website disk usage source is available.',
    bandwidth_note: 'Not configured: no per-website bandwidth source is available.'
  };
  Object.keys(npanelWebsiteTableState.selected).forEach(function(id) {
    if (!npanelDomains.some(function(domain) { return String(domain.id) === id; })) {
      delete npanelWebsiteTableState.selected[id];
    }
  });
  npanelRenderWebsiteManagement(main);
}

NPanelMenus.register('websites', npanelRenderWebsites);
