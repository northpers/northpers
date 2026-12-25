function npanelRenderNpCode(main) {
  main.innerHTML = '<div class="np-npcode-host" id="np-npcode-host">'
    + '<div class="np-npcode-fallback" id="np-npcode-fallback">'
      + npanelIosLoader('Memuat NP Code...')
    + '</div>'
  + '</div>';
  var host = document.getElementById('np-npcode-host');
  var fallback = document.getElementById('np-npcode-fallback');
  var pending = fmOpenVSCode(host);
  if (pending && pending.then) {
    pending.then(function () {
      if (!host.isConnected) { fmEdUnembed(); return; }
      if (fallback) fallback.remove();
    }).catch(function (error) {
      if (fallback) {
        fallback.innerHTML = '<div style="color:#f48771;font-size:12px">NP Code gagal dimuat: ' + npanelHref(error.message) + '</div>'
          + '<button type="button" class="btn btn-outline btn-sm" onclick="npanelOpenNpCode()">Open Full Screen</button>';
      }
    });
  } else if (fallback) {
    fallback.remove();
  }
}

NPanelMenus.register('npcode', npanelRenderNpCode);
