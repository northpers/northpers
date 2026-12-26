(function(root) {
  'use strict';

  var DEFAULT_API_BASE = '/api/admin/npanel/pranala';
  var IDENTITY_VERSION = '1.10 · 25B';

  function config() {
    var supplied = root.PRANALA_CONFIG && typeof root.PRANALA_CONFIG === 'object'
      ? root.PRANALA_CONFIG
      : {};
    return {
      apiBase: String(supplied.apiBase || root.PRANALA_API_BASE || DEFAULT_API_BASE).replace(/\/+$/, ''),
      credentials: supplied.credentials || 'same-origin',
      theme: supplied.theme || ''
    };
  }

  function endpoint(path) {
    var suffix = String(path || '').replace(/^\/+/, '');
    return config().apiBase + (suffix ? '/' + suffix : '');
  }

  function request(path, options) {
    var opts = Object.assign({}, options || {});
    if (!opts.credentials) opts.credentials = config().credentials;
    return root.fetch(endpoint(path), opts);
  }

  function scopeCss(css) {
    return String(css || '')
      .replace(/#npanel-screen\s+#npanel-main/g, '#pranala-app')
      .replace(/#npanel-screen/g, '#pranala-app')
      .replace(/#npanel-main/g, '#pranala-app');
  }

  function modelLabel(name) {
    var value = String(name || '').trim();
    var label = value && /^Pranala\b/i.test(value) ? value : 'Pranala' + (value ? ' ' + value : '');
    return /\b1\.10\s+·\s+25B\b/.test(label) ? label : label + ' ' + IDENTITY_VERSION;
  }

  root.PranalaStandaloneAdapter = Object.freeze({
    config: config,
    endpoint: endpoint,
    request: request,
    scopeCss: scopeCss,
    modelLabel: modelLabel,
    identityVersion: IDENTITY_VERSION
  });
})(typeof window !== 'undefined' ? window : globalThis);
