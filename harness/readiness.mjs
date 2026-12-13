// Compare private assignments with independently fetched GitHub evidence.
// Keep the report shareable by omitting private event bodies and bullet IDs.
export function readiness(report, pulls, local, now = Date.now()) {
  const warnings = [];
  const files = new Map();
  const tasks = report.work.map(row => {
    const issues = [...row.warnings];
    const matches = pulls.filter(p => p.branch === row.branch);
    const pull = matches.length === 1 ? matches[0] : null;
    const acknowledged = row.assignment?.acks?.includes(row.agent) ?? false;
    const delivered = pull?.merged && pull.base === 'main' && pull.inMain;
    if (matches.length > 1) issues.push('Multiple PRs for this branch. Verify the intended head.');
    if (delivered) {
      if (row.owner) issues.push('Merged while claimed. Reconcile ownership.');
    } else if (row.status !== 'released') {
      if (!acknowledged) issues.push('Awaiting worker acknowledgement.');
      if (!row.owner) issues.push('Awaiting claim.');
      if (!row.owner && row.assignment && now - Date.parse(row.assignment.at) > 86400000)
        issues.push('Assignment has waited over 24 hours.');
      if (!pull) issues.push('No unique PR supplied for this assignment.');
      if (row.status === 'blocked') issues.push('Owner reported a blocker.');
    }
    if (pull && !delivered) {
      if (pull.state !== 'open' || pull.base !== 'main') issues.push('Verify PR state and target.');
      if (pull.draft) issues.push('Draft PR.');
      if (pull.mergeable !== true) issues.push('Merge conflicts or mergeability unknown.');
      if (row.snapshot?.head !== pull.head || row.snapshot?.pr !== pull.number)
        issues.push('Missing checkpoint for this PR head.');
      if (row.handoff?.head !== pull.head || row.handoff?.pr !== pull.number || row.handoff?.to !== 'asta/integration')
        issues.push('Awaiting a current handoff to integration.');
      if (pull.checks.some(check => !['success','skipped','neutral'].includes(check.result)) ||
          !['build-and-test','project-log'].every(name => pull.checks.some(c => c.name === name && c.result === 'success')))
        issues.push('Required checks missing, pending or unsuccessful.');
      for (const file of pull.files) {
        const other = files.get(file);
        if (other && other !== pull.number) warnings.push('PRs ' + other + ' and ' + pull.number + ' both change ' + file);
        files.set(file, pull.number);
      }
    }
    return {agent:row.agent, status:delivered ? 'merged' : row.status, acknowledged,
      owner:row.owner ?? null, pr:pull?.number, head:pull?.head, issues};
  });
  for (const pull of pulls) {
    if (!tasks.some(task => task.pr === pull.number)) warnings.push('Unmatched PR ' + pull.number);
  }
  if (local.staging?.branch !== 'main' || local.staging.commit !== local.main)
    warnings.push('Check staging against main.');
  const attention = warnings.length > 0 || tasks.some(task => task.issues.length);
  const dashboard = tasks.map(task => {
    const revision = task.pr ? ' · PR ' + task.pr + ' @ ' + task.head.slice(0, 7) : '';
    const pending = task.issues.length ? ' · ' + task.issues.length + ' checks need attention' : '';
    return '- ' + task.agent + ' · ' + task.status + revision + pending;
  });
  return {main:local.main, staging:local.staging?.commit, attention, tasks, warnings, dashboard};
}
