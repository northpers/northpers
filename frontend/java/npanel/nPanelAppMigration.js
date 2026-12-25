async function npanelRenderMigration(main) {
  npanelMigrationState.loading = true;
  npanelMigrationDraw(main);
  await npanelMigrationScan(false);
}

NPanelMenus.register('migration', npanelRenderMigration);
