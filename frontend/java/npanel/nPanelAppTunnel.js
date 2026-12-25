async function npanelRenderTunnel(main) {
  var response = await api('/api/admin/cloudflare/tunnel');
  if (!response.success) throw new Error(response.message || 'Tunnel inventory failed');
  main.innerHTML = '<div class="np-cp-wrap">'
    + '<div class="np-cp-head">'
      + '<div>'
        + '<div class="np-cp-crumb"><button type="button" onclick="npanelGo(\'cloudflare\')">Cloudflare</button><span>/</span><span>Cloudflare Tunnel</span></div>'
        + '<h3 class="np-cp-title">' + npanelAddIcon('connected', 22, 'DF414F') + ' Cloudflare Tunnel</h3>'
        + '<p class="np-cp-sub">Installed cloudflared connector, systemd service health, and active ingress routes.</p>'
      + '</div>'
      + '<div class="np-cp-actions">'
        + '<button type="button" class="np-cp-btn" onclick="npanelLoad()">' + npanelAddIcon('refresh', 14, 'DF414F') + ' Refresh</button>'
        + '<button type="button" class="np-cp-btn" onclick="npanelGo(\'tunnel-routes\')">' + npanelAddIcon('route', 14, 'DF414F') + ' Manage Routes</button>'
      + '</div>'
    + '</div>'
    + npanelTunnelMarkup(response.inventory || {})
  + '</div>';
}

NPanelMenus.register('tunnel', npanelRenderTunnel);
