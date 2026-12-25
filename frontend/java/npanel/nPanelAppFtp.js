async function npanelRenderFtp(main) {
  var response = await api('/api/admin/npanel/ftp');
  if (!response.success) throw new Error(response.message || 'FTP status is unavailable');
  var ftp = response.ftp || {};
  main.innerHTML = '<div class="np-panel"><div class="np-panel-head"><h3 class="np-panel-title">FTP service</h3><button class="btn btn-outline btn-sm" onclick="npanelLoad()">Refresh</button></div>'
    + '<div class="np-grid">'
      + npanelKpi('Installed', ftp.installed ? 'Yes' : 'No', 'vsftpd package', ftp.installed ? '#15803d' : '#b45309')
      + npanelKpi('Service', ftp.service || 'unknown', 'systemd status', ftp.service === 'active' ? '#15803d' : '#b45309')
      + npanelKpi('Configuration', ftp.configReadable ? 'Readable' : 'Not readable', '/etc/vsftpd.conf')
    + '</div>'
    + '<div class="np-note" style="margin-top:12px">' + npanelHref(ftp.note || 'FTP status is read-only in nPanel.') + '</div></div>';
}

NPanelMenus.register('ftp', npanelRenderFtp);
