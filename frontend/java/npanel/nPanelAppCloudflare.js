async function npanelRenderCloudflare(main) {
  var results = await Promise.all([
    api('/api/admin/npanel/cloudflare/overview'),
    api('/api/admin/cloudflare/tunnel').catch(function() { return { success: false }; })
  ]);
  var response = results[0];
  if (!response.success) throw new Error(response.message || 'Cloudflare overview is unavailable');
  npanelCfState.overview = response.overview || {};
  var tunnelRes = results[1];
  npanelCfState.tunnels = (tunnelRes && tunnelRes.success && tunnelRes.inventory && Array.isArray(tunnelRes.inventory.tunnels))
    ? tunnelRes.inventory.tunnels : [];
  var zones = npanelCfState.overview.zones || [];
  if (!npanelCfState.selectedZoneId || !zones.some(function(z) { return z.id === npanelCfState.selectedZoneId; })) {
    npanelCfState.selectedZoneId = zones[0] ? zones[0].id : null;
  }
  npanelCfDraw(main);
  if (npanelCfState.selectedZoneId) {
    await npanelCfLoadZoneDetails(npanelCfState.selectedZoneId);
  }
}

NPanelMenus.register('cloudflare', npanelRenderCloudflare);
