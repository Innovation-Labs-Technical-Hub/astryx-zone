import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const gate = fileURLToPath(new URL('./publish-gate.mjs', import.meta.url));
const workflow = parse(readFileSync(new URL('../../.github/workflows/ci.yml', import.meta.url), 'utf8'));

describe('the newest-commit gate', () => {
  let folder, remote, clone, older, newer;
  const git = (cwd, ...args) =>
    execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', ...args], {
      cwd,
      encoding: 'utf8',
      stdio: 'pipe',
    }).trim();
  const commit = (message) => {
    git(remote, 'commit', '--allow-empty', '-m', message);
    return git(remote, 'rev-parse', 'HEAD');
  };
  const run = (sha, cwd = clone) => {
    const output = path.join(mkdtempSync(path.join(folder, 'run-')), 'output');
    const result = spawnSync(process.execPath, [gate], {
      cwd,
      encoding: 'utf8',
      env: { ...process.env, GITHUB_SHA: sha, GITHUB_OUTPUT: output },
    });
    let written = '';
    try {
      written = readFileSync(output, 'utf8');
    } catch {}
    return { status: result.status, written };
  };
  const refuses = ({ status, written }) => {
    assert.notEqual(status, 0);
    assert.equal(written, '');
  };

  before(() => {
    folder = mkdtempSync(path.join(tmpdir(), 'publish-gate-'));
    remote = path.join(folder, 'remote');
    clone = path.join(folder, 'clone');
    git(folder, 'init', '-b', 'main', remote);
    older = commit('older');
    git(folder, 'clone', remote, clone);
    newer = commit('newer');
  });
  after(() => rmSync(folder, { recursive: true, force: true }));

  it('lets the newest commit of main publish', () => {
    assert.deepEqual(run(newer), { status: 0, written: 'publish=true\n' });
  });

  it('holds back an older commit, also one the checkout still has as main', () => {
    assert.deepEqual(run(older), { status: 0, written: 'publish=false\n' });
  });

  it('is not misled by another branch whose name ends like main', () => {
    git(remote, 'branch', 'a/refs/heads/main', older);
    assert.equal(run(older).written, 'publish=false\n');
  });

  it('fails when the run names no commit', () => {
    refuses(run(''));
  });

  it('fails when the remote cannot be asked', () => {
    const lost = path.join(folder, 'lost');
    git(folder, 'init', lost);
    git(lost, 'remote', 'add', 'origin', path.join(folder, 'nowhere'));
    refuses(run(newer, lost));
  });

  it('fails when the remote has no main', () => {
    git(remote, 'branch', '-m', 'main', 'other');
    try {
      refuses(run(newer));
    } finally {
      git(remote, 'branch', '-m', 'other', 'main');
    }
  });
});

describe('the publishing workflow', () => {
  const { check, deploy } = workflow.jobs;
  const upload = check.steps.findIndex((step) => step.uses?.startsWith('actions/upload-pages-artifact@'));
  // Reads a condition on the event and the ref. Anything else, such as always(), throws.
  const holds = (condition, event_name, ref) =>
    new Function('github', `return ${condition.replaceAll('==', '===')};`)({ event_name, ref });

  it('publishes for a push to main and for nothing else', () => {
    for (const condition of [deploy.if, check.steps[upload].if]) {
      assert.equal(holds(condition, 'push', 'refs/heads/main'), true);
      assert.equal(holds(condition, 'push', 'refs/heads/other'), false);
      assert.equal(holds(condition, 'pull_request', 'refs/pull/1/merge'), false);
      assert.equal(holds(condition, 'pull_request', 'refs/heads/main'), false);
    }
    assert.deepEqual(Object.keys(workflow.on), ['pull_request', 'push']);
  });

  it('publishes what the check job built and checked, after it passed', () => {
    assert.equal(deploy.needs, 'check');
    assert.equal(check['continue-on-error'], undefined);
    assert.equal(check.steps[upload].with.path, 'docs/dist');
    assert.ok(upload > check.steps.findIndex((step) => step.run === 'npm run docs:check'));
    assert.deepEqual(
      deploy.steps.filter((step) => step.run).map((step) => step.run),
      ['node docs/scripts/publish-gate.mjs'],
    );
  });

  it('asks for the artifact that was uploaded, which each attempt names anew', () => {
    const { name } = check.steps[upload].with;
    assert.ok(name.includes('${{ github.run_attempt }}'));
    assert.equal(check.outputs.artifact, name);
    const published = deploy.steps.find((step) => step.uses?.startsWith('actions/deploy-pages@'));
    assert.equal(published.with.artifact_name, '${{ needs.check.outputs.artifact }}');
  });

  it('gives the right to publish to the deploy job only', () => {
    assert.deepEqual(workflow.permissions, { contents: 'read' });
    assert.equal(check.permissions, undefined);
    assert.deepEqual(deploy.permissions, { contents: 'read', pages: 'write', 'id-token': 'write' });
    assert.equal(deploy.environment.name, 'github-pages');
  });

  it('asks whether the commit is still the newest once it is its turn, and drops no waiting run', () => {
    assert.deepEqual(deploy.concurrency, { group: 'pages', 'cancel-in-progress': false, queue: 'max' });
    const asked = deploy.steps.findIndex((step) => step.run === 'node docs/scripts/publish-gate.mjs');
    const published = deploy.steps.findIndex((step) => step.uses?.startsWith('actions/deploy-pages@'));
    assert.ok(asked >= 0 && asked < published);
    assert.equal(deploy.steps[published].if, `steps.${deploy.steps[asked].id}.outputs.publish == 'true'`);
  });
});
