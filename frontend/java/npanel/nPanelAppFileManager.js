async function npanelRenderFileManager(main) {
  npanelFmState.selection = {};
  npanelFmState.searchResults = null;
  npanelFmState.editorMode = false;
  main.innerHTML = '<div class="np-cp-wrap" id="np-fm-root">'
    + '<div class="np-cp-actions" id="np-fm-toolbar"></div>'
    + '<div class="np-cp-actions" id="np-fm-pathbar"></div>'
    + '<div class="np-fm-wrap" id="np-fm-wrap">'
      + '<div class="np-fm-editor-wrap" id="np-fm-editor-wrap">'
        + '<div class="np-fm-editor-toolbar" id="np-fm-editor-toolbar">'
          + '<button type="button" class="np-ios-dot np-ios-close" onclick="npanelFmCloseEditor()" title="Close editor" aria-label="Close editor"><span class="np-ios-glyph" aria-hidden="true">&times;</span></button>'
          + '<span class="np-small" id="np-fm-editor-title"></span>'
        + '</div>'
        + '<div class="np-npcode-host" id="np-fm-editor-host" style="height:calc(100vh - 240px)"></div>'
      + '</div>'
      + '<div class="np-fm-pane-switch" style="display:none"><button type="button" onclick="npanelFmMobilePane(0)">Pane 1</button><button type="button" onclick="npanelFmMobilePane(1)">Pane 2</button></div>'
      + '<div class="np-fm-cli" id="np-fm-cli"><div class="np-fm-cli-row"><code id="np-fm-cli-cwd">$</code><input id="np-fm-cli-input" placeholder="Run command in project terminal…" onkeydown="if(event.key===\'Enter\')npanelFmRunCommand()"></div><div class="np-fm-cli-output" id="np-fm-cli-output" aria-live="polite"></div></div>'
      + '<div class="np-fm-layout" id="np-fm-layout">'
        + '<div class="np-fm-pane-head"><span class="np-fm-lights"><button type="button" class="np-ios-dot np-ios-close" title="Close File Manager layout" aria-label="Close File Manager layout" onclick="event.stopPropagation();npanelFmSetPaneMinimized(true)"><span class="np-ios-glyph" aria-hidden="true">&times;</span></button><button type="button" class="np-ios-dot np-ios-minimize" title="Minimize File Manager layout" aria-label="Minimize File Manager layout" onclick="event.stopPropagation();npanelFmSetPaneMinimized()"><span class="np-ios-glyph" aria-hidden="true">&minus;</span></button><button type="button" class="np-ios-dot np-ios-expand" title="Maximize File Manager layout" aria-label="Maximize File Manager layout" onclick="event.stopPropagation();npanelFmToggleMaximize()"><span class="np-ios-glyph" aria-hidden="true">+</span></button></span><span class="np-fm-pane-title" id="np-fm-pane-title"></span></div>'
    + '<section class="np-fm-pane is-active" id="np-fm-pane-0" onclick="npanelFmSetActivePane(0)"><div class="np-fm-pane-path" id="np-fm-pane-path-0" ondblclick="npanelFmEditPath(0)"></div><div class="np-fm-main" id="np-fm-main">' + npanelIosLoader('Loading files...') + '</div><div class="np-fm-pane-status" id="np-fm-pane-status-0"></div></section>'
        + '<section class="np-fm-pane" id="np-fm-pane-1" onclick="npanelFmSetActivePane(1)"><div class="np-fm-pane-path" id="np-fm-pane-path-1" ondblclick="npanelFmEditPath(1)"></div><div class="np-fm-pane-list" id="np-fm-secondary-list"></div><div class="np-fm-pane-status" id="np-fm-pane-status-1"></div></section>'
      + '</div>'
      + '<div class="np-fm-functionbar">'
        + '<button type="button" class="np-fm-functionbar-btn" onclick="npanelFmOpenActive()"><kbd class="np-fm-functionbar-key"><span class="np-fm-key-command">⌘</span><img class="np-fm-key-arrow" src="https://img.icons8.com/?size=100&amp;id=7810&amp;format=png&amp;color=000000" alt="" aria-hidden="true"></kbd>Open</button>'
        + '<button type="button" class="np-fm-functionbar-btn" onclick="npanelFmEditActive()"><kbd class="np-fm-functionbar-key">F4</kbd>Edit</button>'
        + '<button type="button" class="np-fm-functionbar-btn" onclick="npanelFmCrossTransfer(\'copy\')"><kbd class="np-fm-functionbar-key">F5</kbd>Copy</button>'
        + '<button type="button" class="np-fm-functionbar-btn" onclick="npanelFmCrossTransfer(\'move\')"><kbd class="np-fm-functionbar-key">F6</kbd>Move</button>'
        + '<button type="button" class="np-fm-functionbar-btn" onclick="npanelFmRenameActive()"><kbd class="np-fm-functionbar-key"><img class="np-fm-key-arrow" src="https://img.icons8.com/?size=100&amp;id=70730&amp;format=png&amp;color=000000" alt="" aria-hidden="true">F6</kbd>Rename</button>'
        + '<button type="button" class="np-fm-functionbar-btn" onclick="npanelFmPromptModal(\'New Folder\',\'Nama folder\',\'\',\'mkdir\')"><kbd class="np-fm-functionbar-key">F7</kbd>New Folder</button>'
        + '<button type="button" class="np-fm-functionbar-btn" onclick="npanelFmDelete()"><kbd class="np-fm-functionbar-key"><img class="np-fm-key-arrow" src="https://img.icons8.com/?size=100&amp;id=70730&amp;format=png&amp;color=000000" alt="" aria-hidden="true">F8</kbd>Delete</button>'
        + '<button type="button" class="np-fm-functionbar-btn" onclick="npanelFmCommandPalette()"><kbd class="np-fm-functionbar-key"><span class="np-fm-key-command">⌘</span>P</kbd>Actions</button>'
      + '</div>'
      + '<div class="np-fm-dropzone" id="np-fm-dropzone" style="display:none">Drop files to upload ke folder ini</div>'
    + '</div>'
    + '<input type="file" id="np-fm-upload-input" multiple style="display:none" onchange="npanelFmUploadSelected(this.files)">'
  + '</div>'
  + '<div id="np-fm-modal"></div>';
  try {
    var roots = await npanelFmApi('/roots');
    npanelFmState.roots = roots.roots || [];
    var start = npanelFmState.roots[0] ? npanelFmState.roots[0].path : '';
    await npanelFmNavigate(start);
    npanelFmPanes.dirs[1] = start;
    npanelFmPanes.tabs[0] = [{ path: start, name: 'Project' }];
    npanelFmPanes.tabs[1] = [{ path: start, name: 'Project' }];
    npanelFmRenderTabs();
    await npanelFmRenderSecondary();
    npanelFmLoadTrash();
    npanelFmBindDropzone();
    npanelFmBindKeyboard();
  } catch (error) {
    npanelFmSetAlert(error.message, 'error');
  }
}

NPanelMenus.register('filemanager', npanelRenderFileManager);
