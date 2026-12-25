async function npanelRenderBackups(main) {
  npanelBackupStopPoll();
  npanelBackupState.tab = 'archives';
  main.innerHTML = '<div class="np-cp-wrap" id="np-backup-root">'
    + '<div class="np-cp-head">'
      + '<div>'
        + '<div class="np-cp-crumb"><button type="button" onclick="npanelGo(\'dashboard\')">nPanel</button><span>/</span><span>Backup &amp; Snapshot Manager</span></div>'
        + '<h3 class="np-cp-title">' + npanelAddIcon('database-backup', 22, 'DF414F') + ' Backup &amp; Snapshot Manager</h3>'
        + '<p class="np-cp-sub">Full or partial backups, scheduled automation, off-site cloud storage, and 1-click restore.</p>'
      + '</div>'
      + '<div class="np-cp-actions">'
        + '<button type="button" class="np-cp-btn" onclick="npanelBackupOpenCreate()">' + npanelAddIcon('plus', 14, 'DF414F') + ' Create Backup Now</button>'
        + '<button type="button" class="np-cp-btn" onclick="npanelBackupOpenUpload()">' + npanelAddIcon('upload', 14, 'DF414F') + ' Upload &amp; Restore File</button>'
        + '<button type="button" class="np-cp-btn" onclick="npanelBackupTab(\'destinations\')">' + npanelAddIcon('settings', 14, 'DF414F') + ' Storage Destinations</button>'
        + '<button type="button" class="np-cp-btn" onclick="npanelBackupReload()">' + npanelAddIcon('refresh', 14, 'DF414F') + ' Refresh</button>'
      + '</div>'
    + '</div>'
    + '<div id="np-backup-alert"></div>'
    + '<div class="np-cp-kpis" id="np-backup-metrics"><div class="np-cp-kpi" style="grid-column:1/-1">' + npanelIosLoader('Loading backup overview...') + '</div></div>'
    + '<div class="np-docker-tabs" id="np-backup-tabs"></div>'
    + '<section class="np-cp-card">'
      + '<div class="np-cp-toolbar" id="np-backup-toolbar"></div>'
      + '<div id="np-backup-body">' + npanelIosLoader('Loading...') + '</div>'
    + '</section>'
  + '</div>'
  + '<div id="np-backup-modal"></div>';
  await npanelBackupReload();
}

NPanelMenus.register('backups', npanelRenderBackups);
NPanelMenus.register('database-backup', npanelRenderBackups);
