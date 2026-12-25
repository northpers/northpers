async function npanelRenderHermes(main) {
  npanelHermesStopPoll();
  npanelHermesStopInstallPoll();
  npanelHermesState.installJobId = '';
  npanelHermesState.installJob = null;
  npanelHermesState.tab = 'config';
  main.innerHTML = '<div class="np-hm-page">'
    + '<div id="np-hm-header-root"></div>'
    + '<div id="np-hm-telemetry-root"></div>'
    + '<div id="np-hm-install-root"></div>'
    + '<div id="np-hm-alert"></div>'
    + '<div class="np-hm-tabs" id="np-hm-tabs"></div>'
    + '<div id="np-hm-body">' + npanelIosLoader('Memuat Hermes Agent...') + '</div>'
  + '</div>'
  + '<div id="np-hm-drawer"></div>';
  await npanelHermesLoad();
}

NPanelMenus.register('hermes', npanelRenderHermes);
