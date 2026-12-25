/*
 * nPanel entry point.
 * Menu nPanel dipisah ke frontend/java/npanel/nPanelApp<Menu>.js.
 * Setiap file menu mendaftar lewat NPanelMenus.register(nama, renderer).
 */
(function () {
  var modules = {};
  window.NPanelMenus = {
    register: function (name, renderer) {
      if (name && typeof renderer === 'function') modules[String(name)] = renderer;
    },
    has: function (name) {
      return typeof modules[String(name)] === 'function';
    },
    render: function (name, main) {
      return modules[String(name)](main);
    }
  };
})();
