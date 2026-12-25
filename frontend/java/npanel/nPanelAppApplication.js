async function npanelRenderApplication(main) {
  var res = await api('/api/admin/npanel/apps/system-scan');
  if (!res || !res.success) throw new Error((res && res.message) || 'Failed to scan runtimes');
  npanelAppState.scan = res;
  npanelAppDraw(main);
}

NPanelMenus.register('application', npanelRenderApplication);
NPanelMenus.register('runtime-manager', npanelRenderApplication);
