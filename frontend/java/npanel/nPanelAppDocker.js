async function npanelRenderDocker(main) {
  npanelDockerState.tab = 'containers';
  main.innerHTML = '<div class="np-cp-wrap" id="np-docker-root">'
    + '<div class="np-cp-head">'
      + '<div>'
        + '<div class="np-cp-crumb"><button type="button" onclick="npanelGo(\'dashboard\')">nPanel</button><span>/</span><span>Docker</span></div>'
        + '<h3 class="np-cp-title">' + npanelAddIcon('shipping-container', 22, 'DF414F') + ' Docker Engine Manager</h3>'
        + '<p class="np-cp-sub">Native Docker daemon: containers, Compose stacks, images, volumes, and networks.</p>'
      + '</div>'
      + '<div class="np-cp-actions">'
        + '<button type="button" class="np-cp-btn" onclick="npanelDockerOpenRun()">' + npanelAddIcon('plus', 14, 'DF414F') + ' Run Container</button>'
        + '<button type="button" class="np-cp-btn" onclick="npanelDockerOpenStack()">' + npanelAddIcon('plus', 14, 'DF414F') + ' Compose Stack</button>'
        + '<button type="button" class="np-cp-btn" onclick="npanelDockerPrune()">' + npanelAddIcon('broom', 14, 'DF414F') + ' System Prune</button>'
        + '<button type="button" class="np-cp-btn" onclick="npanelDockerReload()">' + npanelAddIcon('refresh', 14, 'DF414F') + ' Refresh</button>'
      + '</div>'
    + '</div>'
    + '<div id="np-docker-alert"></div>'
    + '<div class="np-cp-kpis" id="np-docker-metrics"><div class="np-cp-kpi" style="grid-column:1/-1">' + npanelIosLoader('Connecting to Docker Engine...') + '</div></div>'
    + '<div class="np-docker-tabs" id="np-docker-tabs"></div>'
    + '<section class="np-cp-card">'
      + '<div class="np-cp-toolbar" id="np-docker-toolbar"></div>'
      + '<div id="np-docker-body">' + npanelIosLoader('Loading...') + '</div>'
    + '</section>'
  + '</div>'
  + '<div id="np-docker-modal"></div>';
  await npanelDockerReload();
}

NPanelMenus.register('docker', npanelRenderDocker);
