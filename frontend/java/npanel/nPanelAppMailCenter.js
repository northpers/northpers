async function npanelRenderMailCenter(main) {
  var response = await api('/api/admin/npanel/mail/status');
  if (!response.success || !response.mail) throw new Error(response.message || 'Mail status unavailable');
  var mail = response.mail;
  main.innerHTML = '<div class="np-hd np-hd-utility">'
    + '<div class="np-hd-toolbar"><div><strong class="np-hd-utility-title">Mail Center</strong><div class="np-hd-card-sub">Local mail stack detection. Account management remains read-only.</div></div><div class="np-hd-actions"><button type="button" class="np-hd-btn" onclick="npanelLoad()">Refresh Status</button></div></div>'
    + '<div class="np-hd-layout"><div class="np-hd-main"><section class="np-hd-card"><div class="np-hd-card-head"><h3 class="np-hd-card-title">Mail Services</h3><span class="np-hd-card-sub">' + npanelHref(mail.management) + '</span></div><div class="np-hd-card-body"><div class="np-health-list">'
    + [['Postfix', mail.postfix], ['Dovecot', mail.dovecot]].map(function(item) { var service = item[1] || {}; var active = service.service === 'active'; return '<div class="np-health-row"><div><strong>' + item[0] + '</strong><small>' + (service.installed ? 'Installed · ' : 'Not installed · ') + npanelHref(service.service || 'unknown') + '</small></div><span class="np-health-state ' + (active ? 'np-hd-health-ok' : 'np-hd-health-info') + '">' + (active ? 'Active' : 'Check') + '</span></div>'; }).join('')
    + '</div></div></section></div><aside class="np-hd-aside"><section class="np-hd-card"><div class="np-hd-card-head"><h3 class="np-hd-card-title">Scope</h3></div><div class="np-hd-card-body"><div class="np-hd-side-list"><div class="np-hd-side-row"><span class="np-hd-side-key">Mode</span><span class="np-hd-side-val">Read-only</span></div><div class="np-hd-side-row"><span class="np-hd-side-key">Detected</span><span class="np-hd-side-val">' + (mail.installed ? 'Yes' : 'No') + '</span></div></div><p class="np-hd-card-sub" style="margin:12px 0 0;line-height:1.5">' + npanelHref(mail.note) + '</p></div></section></aside></div></div>';
}

NPanelMenus.register('mail-center', npanelRenderMailCenter);
