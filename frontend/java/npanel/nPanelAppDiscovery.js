async function npanelRenderDiscovery(main) {
  npanelDiscoveryMountToolbar();
  main.innerHTML = '<div class="np-disc-loading">' + npanelIosLoader('Scanning server environment...') + '</div>';
  var res;
  try {
    res = await api('/api/admin/npanel/discovery');
  } catch (error) {
    main.innerHTML = '<div class="np-panel"><div class="np-panel-title">Discovery failed</div>'
      + '<div class="np-note-danger" style="margin-top:10px">' + npanelHref(error.message) + '</div>'
      + '<button type="button" class="np-hm-btn-sec" style="margin-top:12px" onclick="npanelLoad()">Retry</button></div>';
    return;
  }
  if (!res.success) {
    main.innerHTML = '<div class="np-panel"><div class="np-note-danger">' + npanelHref(res.message || 'Discovery failed') + '</div></div>';
    return;
  }
  npanelDiscoveryState.data = res.discovery;
  npanelDiscoveryState.access = res.access;
  npanelDiscoveryRender(main);
}

NPanelMenus.register('discovery', npanelRenderDiscovery);
