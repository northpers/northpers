async function npanelRenderGoogleSearch(main) {
  var query = npanelGoogleSearchQuery.trim();
  var googleCseId = await npanelLoadGoogleCseId();
  if (!googleCseId) {
    main.innerHTML = '<div class="np-panel"><div class="np-panel-head"><h3 class="np-panel-title">Google Search</h3></div>'
      + '<div class="np-note">ID Google Search belum diterima dari backend. Pastikan <code>NPANEL_GOOGLE_CSE_ID</code> berisi CX Google Programmable Search yang valid di file <code>.env</code> pada root proyek. CX adalah ID publik, bukan API key.</div>'
      + '<div class="np-actions" style="margin-top:12px"><button class="btn btn-outline btn-sm" onclick="npanelRetryGoogleSearchConfig()">Coba lagi</button><button class="btn btn-outline btn-sm" onclick="document.getElementById(\'npanel-global-search\').focus()">Kembali ke pencarian</button></div></div>';
    return;
  }
  main.innerHTML = '<div class="np-panel np-google-browser"><div class="np-panel-head"><div><h3 class="np-panel-title">Google results</h3><div class="np-small">' + npanelHref(query) + '</div></div>'
    + '<button class="btn btn-outline btn-sm" onclick="document.getElementById(\'npanel-global-search\').focus()">New search</button></div>'
    + '<div id="npanel-google-results" class="np-google-results"></div></div>';
  function renderCse() {
    var cse = window.google && window.google.search && window.google.search.cse;
    if (!cse) return;
    var element = cse.element.getElement('npanel-google-search');
    if (element) element.execute(query);
    else cse.element.render({ div: 'npanel-google-results', tag: 'searchresults-only', gname: 'npanel-google-search', attributes: { linkTarget: '_self' } }).execute(query);
  }
  if (window.google && window.google.search && window.google.search.cse) {
    renderCse();
  } else if (!document.getElementById('npanel-google-cse-script')) {
    var script = document.createElement('script');
    script.id = 'npanel-google-cse-script';
    script.async = true;
    script.src = 'https://cse.google.com/cse.js?cx=' + encodeURIComponent(googleCseId);
    script.onload = renderCse;
    script.onerror = function() {
      var target = document.getElementById('npanel-google-results');
      if (target) target.innerHTML = '<div class="np-search-empty">Google Search could not load. Check the CX and network connection.</div>';
    };
    document.head.appendChild(script);
  }
}

NPanelMenus.register('google-search', npanelRenderGoogleSearch);
