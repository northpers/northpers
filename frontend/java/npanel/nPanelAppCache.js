async function npanelRenderCache(main) {
  var zoneError = '';
  if (!npanelZones.length) {
    try { await npanelFetchZones(); } catch (error) { zoneError = error.message; }
  }
  var zoneOptions = npanelZones.map(function(zone) {
    return '<option value="' + npanelHref(zone.id) + '">' + npanelHref(zone.name) + '</option>';
  }).join('');
  main.innerHTML = '<div class="np-cp-wrap">'
    + '<div class="np-cp-head">'
      + '<div>'
        + '<div class="np-cp-crumb"><button type="button" onclick="npanelGo(\'cloudflare\')">Cloudflare</button><span>/</span><span>Cache Management</span></div>'
        + '<h3 class="np-cp-title">' + npanelAddIcon('broom', 22, 'DF414F') + ' Cache Management</h3>'
        + '<p class="np-cp-sub">Purge Cloudflare edge cache by entire zone, specific URLs, or hostnames.</p>'
      + '</div>'
      + '<div class="np-cp-actions">'
        + '<button type="button" class="np-cp-btn" onclick="npanelReloadCacheZones()">' + npanelAddIcon('refresh', 14, 'DF414F') + ' Reload Zones</button>'
        + '<button type="button" class="np-cp-btn" onclick="npanelGo(\'cloudflare\')">' + npanelAddIcon('cloud', 14, 'DF414F') + ' Zones</button>'
      + '</div>'
    + '</div>'
    + (zoneError ? '<div class="np-cp-note">' + npanelHref(zoneError) + '</div>' : '')
    + '<section class="np-cp-card">'
      + '<div class="np-cp-card-head"><h4 class="np-cp-card-title">' + npanelAddIcon('broom', 16, 'DF414F') + ' Purge Cloudflare Edge Cache</h4>'
        + '<div class="np-cp-actions">'
          + '<button type="button" class="np-cp-btn" onclick="npanelCacheApplyPreset(\'everything\')">Preset: Everything</button>'
          + '<button type="button" class="np-cp-btn" onclick="npanelCacheApplyPreset(\'homepage\')">Preset: Homepage</button>'
          + '<button type="button" class="np-cp-btn" onclick="npanelCacheApplyPreset(\'assets\')">Preset: Assets</button>'
          + '<button type="button" class="np-cp-btn" onclick="npanelCacheApplyPreset(\'host\')">Preset: Host</button>'
        + '</div>'
      + '</div>'
      + '<div class="np-cp-card-body">'
        + '<form onsubmit="npanelPurgeCache(event)" style="display:grid;gap:12px">'
          + '<div class="np-form-grid">'
            + '<div class="np-field"><label style="color:#000">Cloudflare Zone *</label><select class="np-cp-select" name="zoneId" id="npanel-cache-zone" required><option value="">Select a zone</option>' + zoneOptions + '</select></div>'
            + '<div class="np-field"><label style="color:#000">Purge Mode</label><select class="np-cp-select" name="purgeMode" id="npanel-cache-mode" onchange="npanelCacheModeChanged(this.value)"><option value="everything">Purge Everything</option><option value="files">Individual URLs (max 30)</option><option value="hosts">Hostnames</option></select></div>'
          + '</div>'
          + '<div id="np-cache-everything-note" class="np-cp-note">Purging everything clears all cached resources across Cloudflare edge nodes for the selected zone immediately.</div>'
          + '<div id="np-cache-files-wrap" class="np-field" hidden><label style="color:#000">URLs (one per line, max 30)</label><textarea id="npanel-cache-files" class="np-cp-textarea np-clean-mono" name="files" rows="4" placeholder="https://example.com/page"></textarea></div>'
          + '<div id="np-cache-hosts-wrap" class="np-field" hidden><label style="color:#000">Hostnames (one per line)</label><textarea id="npanel-cache-hosts" class="np-cp-textarea np-clean-mono" name="hosts" rows="3" placeholder="example.com"></textarea></div>'
          + '<div class="np-cp-actions"><button type="submit" class="np-cp-btn">' + npanelAddIcon('broom', 14, 'DF414F') + ' Purge Cache Now</button></div>'
        + '</form>'
        + '<div id="npanel-cache-result"></div>'
      + '</div>'
    + '</section>'
    + '<section class="np-cp-card">'
      + '<div class="np-cp-card-head"><h4 class="np-cp-card-title">' + npanelAddIcon('activity-history', 16, 'DF414F') + ' Session Purge History</h4></div>'
      + '<div class="np-table-wrap"><table class="np-cp-table"><thead><tr><th>Time</th><th>Zone</th><th>Mode</th><th>Result</th></tr></thead><tbody id="np-cache-history-body"></tbody></table></div>'
    + '</section>'
  + '</div>';
  npanelCacheRenderHistory();
}

NPanelMenus.register('cache', npanelRenderCache);
