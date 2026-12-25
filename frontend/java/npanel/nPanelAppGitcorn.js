async function npanelRenderGitcorn(main) {
  npanelGitStopPoll();
  npanelGitState.modal = '';
  npanelGitState.job = null;
  await npanelGitReload(main);
  if (npanelGitState.data && npanelGitState.data.account && npanelGitState.data.account.connected) {
    npanelGitLoadGithubRepos(false);
  }
}

NPanelMenus.register('gitcorn', npanelRenderGitcorn);
NPanelMenus.register('deployment', npanelRenderGitcorn);
