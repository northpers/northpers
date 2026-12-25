async function npanelRenderServerAccountSettings(main) {
  npanelEnsureRemixIconCss();
  main.innerHTML = npanelIosLoader('Loading server settings...');
  try {
    var results = await Promise.all([api('/api/admin/npanel/discovery'), api('/api/admin/npanel/settings')]);
    if (!results[0].success) throw new Error(results[0].message || 'Could not load server details.');
    if (!results[1].success) throw new Error(results[1].message || 'Could not load nPanel settings.');
    var discovery = results[0].discovery || {};
    var identity = discovery.identity || {};
    var account = identity.user || {};
    var os = identity.os || {};
    var panel = identity.panel || {};
    var values = npanelServerSettingValues(results[1].settings, discovery);
    npanelServerSettingsState.original = JSON.parse(JSON.stringify(values));
    npanelServerSettingsState.discovery = discovery;
    npanelServerSettingsState.busy = false;
    var tz = String(values['panel.timezone'] || 'Asia/Jakarta');
    var zones = ['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura', 'UTC'];
    if (zones.indexOf(tz) < 0) zones.push(tz);
    var zoneOptions = zones.map(function(zone) { return '<option value="' + npanelHref(zone) + '" ' + (tz === zone ? 'selected' : '') + '>' + npanelHref(zone) + (zone === 'Asia/Jakarta' ? ' (WIB, UTC+7)' : zone === 'Asia/Makassar' ? ' (WITA, UTC+8)' : zone === 'Asia/Jayapura' ? ' (WIT, UTC+9)' : zone === 'UTC' ? ' (UTC+0)' : '') + '</option>'; }).join('');
    var runtimeValue = 'Node ' + (panel.node || '-') + ' · port ' + (panel.port || '-');
    var uptimeValue = (os.prettyName || os.kernel || 'Linux') + ' ' + (os.arch || '-') + ' · Up ' + npanelFormatUptime((discovery.hardware || {}).uptimeSeconds);

    main.innerHTML = '<div class="np-server-settings-page">'
      + '<header class="np-server-settings-head"><div class="np-server-settings-head-main"><div class="np-server-breadcrumb"><button type="button" onclick="npanelGo(\'dashboard\')">nPanel</button><i class="ri-arrow-right-s-line" aria-hidden="true"></i><span>Settings</span></div>'
        + '</div></header>'
      + '<section class="np-server-settings-section"><h4 class="np-server-settings-section-title"><i class="ri-information-line" aria-hidden="true"></i>Informasi sistem &amp; runtime</h4>'
        + '<div class="np-server-account-bar"><strong>' + npanelHref(account.name || 'Unknown') + (account.isRoot ? ' (root)' : '') + '</strong><span class="np-server-mono">UID ' + npanelHref(account.uid == null ? '-' : account.uid) + '</span></div>'
        + '<div class="np-server-system-grid">'
          + '<div class="np-server-system-card"><div class="np-server-system-label"><i class="ri-home-4-line"></i>Home directory</div><div class="np-server-system-value np-server-mono">' + npanelHref(account.home || '-') + '</div></div>'
          + '<div class="np-server-system-card"><div class="np-server-system-label"><i class="ri-terminal-box-line"></i>nPanel runtime</div><div class="np-server-system-value np-server-mono">' + npanelHref(runtimeValue) + '</div></div>'
          + '<div class="np-server-system-card"><div class="np-server-system-label"><i class="ri-cpu-line"></i>Uptime &amp; OS</div><div class="np-server-system-value np-server-mono">' + npanelHref(uptimeValue) + '</div></div>'
        + '</div></section>'
      + '<section class="np-server-settings-section"><h4 class="np-server-settings-section-title"><i class="ri-settings-3-line" aria-hidden="true"></i>Konfigurasi dasar server</h4>'
        + '<div class="np-server-settings-form-grid">'
          + '<label class="np-server-settings-field">Nama server<input class="np-server-settings-input np-server-mono" type="text" maxlength="253" data-server-setting="panel.server_name" value="' + npanelHref(values['panel.server_name']) + '" oninput="npanelServerSettingsChanged()"><small>Label identitas yang ditampilkan di header nPanel dan notifikasi sistem.</small></label>'
          + '<label class="np-server-settings-field">Web root default<input class="np-server-settings-input np-server-mono" type="text" maxlength="4096" data-server-setting="panel.web_root" value="' + npanelHref(values['panel.web_root']) + '" oninput="npanelServerSettingsChanged()"><small>Path absolut, writable oleh akun nPanel, dan bukan direktori sistem.</small></label>'
          + '<label class="np-server-settings-field">Backup directory default<input class="np-server-settings-input np-server-mono" type="text" maxlength="4096" data-server-setting="panel.backup_dir" value="' + npanelHref(values['panel.backup_dir']) + '" oninput="npanelServerSettingsChanged()"><small>Lokasi arsip backup. Path harus absolut dan writable oleh akun nPanel.</small></label>'
          + '<label class="np-server-settings-field">Zona waktu server<select class="np-server-settings-select" data-server-setting="panel.timezone" onchange="npanelServerSettingsChanged()">' + zoneOptions + '</select><small>Zona waktu untuk penjadwalan cron dan pencatatan log.</small></label>'
        + '</div></section>'
      + '<section class="np-server-settings-section"><h4 class="np-server-settings-section-title"><i class="ri-shield-check-line" aria-hidden="true"></i>Keamanan &amp; kontrol akses</h4><div class="np-server-toggle-list">'
        + npanelServerToggleRow('security.force_https', 'Paksa HTTPS', 'Alihkan akses panel ke koneksi HTTPS.', 'ri-lock-2-line', values['security.force_https'])
        + npanelServerToggleRow('security.open_basedir', 'Isolasi direktori website', 'Batasi akses file PHP ke direktori situs masing-masing.', 'ri-folder-shield-2-line', values['security.open_basedir'])
        + npanelServerToggleRow('security.web_terminal_enabled', 'Izinkan terminal web', 'Aktifkan terminal interaktif di dalam nPanel.', 'ri-terminal-line', values['security.web_terminal_enabled'])
        + npanelServerToggleRow('security.block_root_ssh_password', 'Blokir login root dengan password', 'Gunakan SSH key untuk akses root ke server.', 'ri-shield-keyhole-line', values['security.block_root_ssh_password'])
        + '<div class="np-server-toggle-row"><span class="np-server-toggle-info"><i class="ri-spam-2-line"></i><span class="np-server-toggle-copy"><span class="np-server-toggle-title">Batas percobaan login</span><span class="np-server-toggle-description">Kunci sementara alamat IP setelah percobaan login gagal.</span><span class="np-server-rate-limit"><label class="np-server-switch"><input type="checkbox" data-server-setting="security.login_rate_limit_enabled" aria-label="Aktifkan batas percobaan login" ' + (values['security.login_rate_limit_enabled'] ? 'checked' : '') + ' onchange="npanelServerSettingsChanged()"><span class="np-server-switch-track"></span></label><input type="number" min="1" max="20" data-server-setting="security.login_rate_limit_attempts" value="' + Number(values['security.login_rate_limit_attempts'] || 5) + '" oninput="npanelServerSettingsChanged()"><span>percobaan · lock 15 menit</span></span></span></span></div>'
      + '</div></section>'
      + '<section class="np-server-settings-section"><h4 class="np-server-settings-section-title"><i class="ri-pulse-line" aria-hidden="true"></i>Otomatisasi, pemeliharaan &amp; performa</h4><div class="np-server-toggle-list">'
        + npanelServerToggleRow('automation.pm2_watchdog', 'Auto-restart layanan crash', 'Pantau proses dan mulai ulang layanan yang berhenti.', 'ri-refresh-line', values['automation.pm2_watchdog'])
        + npanelServerToggleRow('automation.daily_backup', 'Backup konfigurasi harian', 'Jadwalkan backup DNS, database panel, dan virtual host pukul 02:00.', 'ri-database-2-line', values['automation.daily_backup'])
        + npanelServerToggleRow('automation.log_rotation', 'Rotasi log otomatis', 'Kompresi log dan hapus log akses/error yang berusia lebih dari 14 hari.', 'ri-file-list-3-line', values['automation.log_rotation'])
        + npanelServerToggleRow('automation.maintenance_mode', 'Mode pemeliharaan', 'Tampilkan respons 503 kepada pengunjung non-admin saat pemeliharaan.', 'ri-tools-line', values['automation.maintenance_mode'])
        + npanelServerToggleRow('monitoring.resource_telemetry', 'Telemetri resource', 'Kumpulkan metrik CPU, RAM, dan disk setiap 5 detik untuk dashboard.', 'ri-pulse-line', values['monitoring.resource_telemetry'])
      + '</div></section>'
      + '<div class="np-server-actionbar"><button id="np-server-settings-save" type="button" class="np-clean-btn np-clean-btn-pri" onclick="npanelSaveServerAccountSettings()"><i class="ri-save-3-line" aria-hidden="true"></i>Save Settings</button>'
        + '<button id="np-server-settings-reset" type="button" class="np-clean-btn" onclick="npanelServerSettingsReset()" hidden><i class="ri-arrow-go-back-line" aria-hidden="true"></i>Reset Changes</button>'
        + '<span id="np-server-settings-status" class="np-server-actionbar-status" role="status"></span><span id="np-server-settings-dirty" class="np-server-settings-sub" hidden>Ada perubahan belum disimpan</span></div>'
      + '<section class="np-server-danger"><h4 class="np-server-danger-title">Danger Zone</h4><p class="np-server-danger-note">Restart tersedia saat daemon dikelola PM2. Clear cache menghapus snapshot discovery server.</p><div class="np-server-danger-actions">'
        + '<button type="button" class="np-clean-btn" onclick="npanelServerSettingsAction(\'restart\')"><i class="ri-restart-line" aria-hidden="true"></i>Restart Daemon nPanel</button>'
        + '<button type="button" class="np-clean-btn" onclick="npanelServerSettingsAction(\'clear-cache\')"><i class="ri-delete-bin-6-line" aria-hidden="true"></i>Clear Discovery Cache</button>'
      + '</div></section>'
    + '</div>';
  } catch (error) {
    main.innerHTML = '<div class="np-server-settings-page"><section class="np-server-settings-section"><p class="np-server-settings-sub">Could not load server settings.</p><div class="np-note-danger">' + npanelHref(error.message) + '</div><button type="button" class="np-clean-btn" onclick="npanelLoad()">Retry</button></section></div>';
  }
}

NPanelMenus.register('server-account-settings', npanelRenderServerAccountSettings);
