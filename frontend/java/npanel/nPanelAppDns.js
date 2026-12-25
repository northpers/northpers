async function npanelRenderDnsModule(main) {
  var results = await Promise.all([
    api('/api/admin/domains'),
    npanelFetchZonesSoft(),
    api('/api/admin/cloudflare/tunnel').catch(function() { return { success: false }; })
  ]);
  var response = results[0];
  if (!response.success) throw new Error(response.message || 'Could not load domains');
  npanelDomains = response.domains || [];
  npanelDnsState.cfZones = Array.isArray(results[1]) ? results[1] : [];
  var tunnelRes = results[2];
  npanelDnsState.tunnels = (tunnelRes && tunnelRes.success && tunnelRes.inventory && Array.isArray(tunnelRes.inventory.tunnels))
    ? tunnelRes.inventory.tunnels : [];
  npanelDnsState.groups = npanelDnsGroupDomains(npanelDomains, npanelDnsState.cfZones);

  var requestedId = npanelDnsState.selectedDomainId;
  var activeGroup = npanelDnsState.groups.find(function(g) {
    return Number(g.rootDomain.id) === Number(requestedId)
      || g.subdomains.some(function(s) { return Number(s.id) === Number(requestedId); });
  }) || npanelDnsState.groups[0] || null;

  npanelDnsState.selectedDomainId = activeGroup ? activeGroup.rootDomain.id : null;
  npanelDnsDraw(main);
  if (activeGroup && activeGroup.rootDomain.cloudflare_zone_id) {
    await npanelDnsFetchRecords(activeGroup.rootDomain.id);
  } else {
    npanelDnsState.records = [];
    npanelDnsState.unsupportedRecords = [];
    npanelDnsState.recordsError = '';
    npanelDnsState.selectedIds = [];
    npanelDnsDraw(main);
  }
}

NPanelMenus.register('dns', npanelRenderDnsModule);
