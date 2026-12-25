async function npanelRenderAgent(main) {
  npanelAgentStopPoll();
  npanelAgentState.tab = 'catalog';
  npanelAgentState.menu = '';
  npanelAgentState.drawer = '';
  main.innerHTML = '<div class="np-cp-wrap np-agent-page" id="np-agent-root">'
    + '<div class="np-agent-header">'
      + '<div>'
        + '<h3 class="np-agent-title">Agent Hub</h3>'
        + '<p class="np-agent-sub">Install, configure, and run AI coding agents with your API keys.</p>'
      + '</div>'
      + '<div class="np-cp-actions">'
        + '<button type="button" class="np-cp-btn" onclick="npanelAgentTab(\'providers\')">' + npanelAddIcon('key', 14, 'DF414F') + ' Configure API Keys</button>'
        + '<button type="button" class="np-cp-btn" onclick="npanelAgentScanRuntimes()">' + npanelAddIcon('refresh', 14, 'DF414F') + ' Scan Runtimes</button>'
      + '</div>'
    + '</div>'
    + '<div id="np-agent-alert"></div>'
    + '<div class="np-agent-tabs" id="np-agent-tabs"></div>'
    + '<div id="np-agent-body">' + npanelIosLoader('Loading agents...') + '</div>'
  + '</div>'
  + '<div id="np-agent-drawer"></div>'
  + '<div id="np-agent-modal"></div>';
  await npanelAgentReload();
}

NPanelMenus.register('agent', npanelRenderAgent);
