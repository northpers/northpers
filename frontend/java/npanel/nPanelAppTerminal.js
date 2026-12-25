async function npanelRenderTerminal(main) {
  var tr = document.getElementById('np-term-restore');
  if (tr) tr.style.display = 'none';
  main.innerHTML = '<div id="np-term-shell" class="np-term-shell">'
    + '<div class="np-term-main">'
      + '<div class="np-term-titlebar">'
        + '<div class="np-term-left-controls">'
        + '<div class="np-term-lights" role="group" aria-label="Terminal window controls">'
          + '<button type="button" class="np-term-light close" title="Close Terminal" aria-label="Close Terminal" onclick="npanelTermWindowAction(\'close\')"><span class="np-ios-glyph" aria-hidden="true">&times;</span></button>'
          + '<button type="button" class="np-term-light minimize" title="Minimize Terminal" aria-label="Minimize Terminal" onclick="npanelTermWindowAction(\'minimize\')"><span class="np-ios-glyph" aria-hidden="true">&minus;</span></button>'
          + '<button type="button" class="np-term-light maximize" title="Maximize Terminal" aria-label="Maximize Terminal" onclick="npanelTermWindowAction(\'maximize\')"><span class="np-ios-glyph" aria-hidden="true">+</span></button>'
        + '</div>'
        + '<nav class="np-term-menubar" aria-label="Terminal actions">'
          + '<button type="button" class="np-term-menuitem" onclick="npanelGo(\'filemanager\')">File</button>'
          + '<button type="button" class="np-term-menuitem" onclick="npanelTermNewSession()">Add Terminal</button>'
          + '<button type="button" class="np-term-menuitem" onclick="npanelTermToggleSearch()">Search</button>'
          + '<button type="button" class="np-term-menuitem" onclick="npanelTermClearActive()">Delete</button>'
          + '<button type="button" class="np-term-menuitem" onclick="npanelTermToggleSnippets()">More</button>'
        + '</nav>'
        + '</div>'
        + '<div id="np-term-wintitle" class="np-term-wintitle">'
          + npanelAddIcon('opened-folder', 14, 'DF414F')
          + '<span class="np-term-wintitle-txt">hostinesia — ~ — -bash — 80×24</span>'
        + '</div>'
        + '<div id="np-term-tabs" class="np-term-tabstrip"></div>'
      + '</div>'
      + '<div id="np-term-tab-menu" class="np-term-tab-menu"><button type="button" onclick="npanelTermRenameContextSession()">Rename</button></div>'
      + '<div id="np-term-searchbar" class="np-term-searchbar' + (npanelTermState.searchOpen ? ' is-open' : '') + '">'
        + '<div class="np-term-search-wrap">'
        + '<img class="np-term-search-ico" src="https://img.icons8.com/?size=100&id=TQPOC8XaUqZ0&format=png&color=6B7280" alt="" width="14" height="14" loading="lazy">'
        + '<input id="np-term-search-input" type="search" class="np-term-field" placeholder="Search terminal output..." aria-label="Search terminal output" oninput="npanelTermFindText(this.value)">'
        + '<button type="button" class="np-term-search-close" title="Close" onclick="npanelTermToggleSearch()">' + npanelAddIcon('delete-sign', 18, 'DF414F') + '</button>'
        + '</div>'
        + '<span id="np-term-search-status" class="np-small"></span>'
      + '</div>'
      + '<div id="np-term-body" class="np-term-body"></div>'
      + '<div id="np-term-keys" class="np-term-keys' + (npanelTermState.keysMinimized ? ' is-hidden' : '') + '">'
        + '<button type="button" class="np-term-key" onclick="npanelTermSendSeq(\'\\x1b\')">Esc</button>'
        + '<button type="button" class="np-term-key" onclick="npanelTermSendSeq(\'\\t\')">Tab</button>'
        + '<button id="np-term-key-ctrl" type="button" class="np-term-key' + (npanelTermState.ctrlSticky ? ' is-sticky' : '') + '" onclick="npanelTermToggleSticky(\'ctrl\')">Ctrl</button>'
        + '<button id="np-term-key-alt" type="button" class="np-term-key' + (npanelTermState.altSticky ? ' is-sticky' : '') + '" onclick="npanelTermToggleSticky(\'alt\')">Alt</button>'
        + '<button type="button" class="np-term-key" onclick="npanelTermSendSeq(\'\\x03\')">Ctrl+C</button>'
        + '<button type="button" class="np-term-key" onclick="npanelTermSendSeq(\'\\x04\')">Ctrl+D</button>'
        + '<button type="button" class="np-term-key" onclick="npanelTermSendSeq(\'\\x0c\')">Ctrl+L</button>'
        + '<span class="np-term-key-sep"></span>'
        + '<button type="button" class="np-term-key" onclick="npanelTermSendSeq(\'\\x1b[A\')">&#8593;</button>'
        + '<button type="button" class="np-term-key" onclick="npanelTermSendSeq(\'\\x1b[B\')">&#8595;</button>'
        + '<button type="button" class="np-term-key" onclick="npanelTermSendSeq(\'\\x1b[D\')">&#8592;</button>'
        + '<button type="button" class="np-term-key" onclick="npanelTermSendSeq(\'\\x1b[C\')">&#8594;</button>'
        + '<span class="np-term-key-sep"></span>'
        + ['/', '~', '-', '|', '>', '&', '*', '$'].map(function(ch) {
            var esc = ch === '\'' ? '\\\'' : ch;
            return '<button type="button" class="np-term-key" onclick="npanelTermSendSeq(\'' + esc + '\')">' + npanelHref(ch) + '</button>';
          }).join('')
      + '</div>'
    + '</div>'
    + '<aside id="np-term-sideview" class="np-term-sideview' + (npanelTermState.snippetsOpen ? '' : ' is-hidden') + '"></aside>'
    + '<div id="np-term-ctx-menu" class="np-term-ctx">'
      + '<button type="button" onclick="npanelTermCtxAction(\'copy\')">Copy Selection</button>'
      + '<button type="button" onclick="npanelTermCtxAction(\'paste\')">Paste</button>'
      + '<button type="button" onclick="npanelTermCtxAction(\'search\')">Search Selected Text</button>'
      + '<button type="button" onclick="npanelTermCtxAction(\'clear\')">Clear Buffer</button>'
    + '</div>'
  + '</div>';

  if (!window._npTermDocClickBound) {
    window._npTermDocClickBound = true;
    document.addEventListener('click', function() {
      var m = document.getElementById('np-term-ctx-menu');
      if (m) m.style.display = 'none';
    });
  }

  npanelTermRenderSnippetsDrawer();
  npanelTermLoadSnippets();

  var sock = npanelTermEnsureSocket();
  if (sock && npanelTermState.connected) {
    sock.emit('pty-list');
  }
  npanelTermSyncView();
}

NPanelMenus.register('terminal', npanelRenderTerminal);
