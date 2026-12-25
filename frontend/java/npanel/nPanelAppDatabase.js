function npanelRenderDatabaseModule(main) {
  var dock = document.getElementById('np-dbmgr-restore');
  if (dock) dock.style.display = 'none';
  main.innerHTML = '<div id="np-dbmgr-window" class="np-dbmgr-window">'
    + '<div class="np-dbmgr-loading" id="np-dbmgr-loading">' + npanelIosLoader('Memuat MySQL Manager...') + '</div>'
    + '<iframe id="np-dbmgr-frame" class="np-dbmgr-frame" src="/AppNorthDbManager.html?embed=npanel&v=mysql-light-20261217a" title="MySQL Manager"></iframe>'
  + '</div>';
  var frame = document.getElementById('np-dbmgr-frame');
  var loading = document.getElementById('np-dbmgr-loading');
  if (frame && loading) {
    frame.addEventListener('load', function () { loading.classList.add('is-done'); });
  }
}

NPanelMenus.register('database', npanelRenderDatabaseModule);
