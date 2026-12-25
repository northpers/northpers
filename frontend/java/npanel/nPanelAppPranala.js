function npanelRenderPranala(main) {
  npanelPranalaLoad();
  var hashSection = npanelPranalaHashSection();
  if (hashSection) {
    npanelPranalaState.settingsSection = hashSection;
    npanelPranalaState.view = 'settings';
  } else if (npanelPranalaState.view !== 'settings') {
    npanelPranalaState.view = 'chat';
  }
  npanelPranalaSyncFromServer().then(function(applied) {
    if (!applied || !document.getElementById('np-pr-page')) return;
    var draftInput = document.getElementById('np-pr-input');
    var draft = draftInput ? String(draftInput.value || '') : '';
    npanelPranalaRenderBody();
    npanelPranalaRenderSidebar();
    npanelPranalaRenderChat();
    npanelPranalaSyncSettingsButton();
    var nextInput = document.getElementById('np-pr-input');
    if (nextInput && draft) { nextInput.value = draft; npanelPranalaInput(nextInput); }
  });
  npanelEnsureDMSansFont();
  npanelPranalaState.editIndex = null;
  npanelPranalaBindChatMenu();
  npanelPranalaBindGlobalShortcuts();
  npanelPranalaMountToolbar();
  main.innerHTML = npanelPranalaPageHtml();
  npanelPranalaApplyAppearance();
  npanelPranalaApplySidebarWidth();
  npanelPranalaRenderSidebar();
  npanelPranalaRenderChat();
  npanelPranalaSyncConfig();
  if (npanelPranalaState.view !== 'settings') npanelPranalaFocusInput();
  if (!npanelPranalaState.hashBound && typeof window !== 'undefined' && window.addEventListener) {
    npanelPranalaState.hashBound = true;
    window.addEventListener('hashchange', function() {
      var section = npanelPranalaHashSection();
      if (section) {
        if (npanelPranalaState.view !== 'settings') {
          npanelPranalaState.settingsSection = section;
          npanelPranalaState.view = 'settings';
          npanelPranalaSyncSidebar();
          npanelPranalaRenderBody();
          npanelPranalaSyncSettingsButton();
        } else {
          npanelPranalaOpenSettingSection(section);
        }
        return;
      }
      if (npanelPranalaState.view === 'settings') {
        npanelPranalaState.view = 'chat';
        npanelPranalaSyncSidebar();
        npanelPranalaRenderBody();
        npanelPranalaSyncSettingsButton();
        npanelPranalaRenderSidebar();
        npanelPranalaRenderChat();
        npanelPranalaFocusInput();
      }
    });
  }
}

NPanelMenus.register('pranala', npanelRenderPranala);
