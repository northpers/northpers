async function npanelRenderSubdomainsModule(main) {
  var domainsResponse = await api('/api/admin/domains');
  if (!domainsResponse.success) throw new Error(domainsResponse.message || 'Could not load domains');
  npanelDomains = domainsResponse.domains || [];

  var results = await Promise.all([
    Promise.all(npanelDomains.map(async function(domain) {
      try {
        var response = await api('/api/admin/domains/' + encodeURIComponent(domain.id) + '/subdomains');
        return { domain: domain, subdomains: response.success ? (response.subdomains || []) : [], error: response.success ? null : response.message };
      } catch (error) {
        return { domain: domain, subdomains: [], error: error.message };
      }
    })),
    api('/api/admin/cloudflare/tunnel').catch(function() { return { success: false }; }),
    npanelFetchZones().catch(function() { return []; })
  ]);

  npanelSubState.groups = results[0];
  var tunnelRes = results[1];
  npanelSubState.tunnels = (tunnelRes && tunnelRes.success && tunnelRes.inventory && Array.isArray(tunnelRes.inventory.tunnels))
    ? tunnelRes.inventory.tunnels : [];
  if (npanelSubState.tunnels.length && !npanelSubState.quickTunnelId) {
    npanelSubState.quickTunnelId = npanelSubState.tunnels[0].id || npanelSubState.tunnels[0].tunnelId || '';
  }
  npanelSubState.zonesById = {};
  (results[2] || []).forEach(function(z) { if (z && z.id) npanelSubState.zonesById[z.id] = z; });

  npanelSubRenderView();
}

NPanelMenus.register('subdomains', npanelRenderSubdomainsModule);
