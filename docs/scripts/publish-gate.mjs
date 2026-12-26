// Says whether the commit of this run may still be published: only while it is the newest on main.
// A run that finishes late, or is run again later, then never puts an older site over a newer one.
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

const { GITHUB_SHA: sha, GITHUB_OUTPUT: output } = process.env;
const branch = 'refs/heads/main';

if (!/^[0-9a-f]{40}$/.test(sha ?? '')) throw new Error(`GITHUB_SHA is not a commit: ${sha}`);

// git matches the end of a name, so other branches can be listed too.
const head = execFileSync('git', ['ls-remote', 'origin', branch], { encoding: 'utf8' })
  .split('\n')
  .map((line) => line.split('\t'))
  .find(([, name]) => name === branch)?.[0];
if (!head) throw new Error(`origin has no ${branch}`);

const publish = head === sha;
appendFileSync(output, `publish=${publish}\n`);
console.log(
  publish
    ? `Publishing ${sha}, the newest commit on main.`
    : `::notice::Not published: main is at ${head}, this run is for ${sha}. The run for the newer commit publishes if its checks pass.`,
);
