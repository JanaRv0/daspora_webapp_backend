const { spawnSync } = require('node:child_process');
const task = process.argv[2];
if (!['migrate', 'seed', 'demo'].includes(task)) throw Error('Unknown database task');
const result = spawnSync(
  process.execPath,
  ['-r', 'ts-node/register', 'src/database/' + task + '.ts'],
  { stdio: 'inherit', env: { ...process.env, GHD_DATABASE_TASK: 'true' } },
);
process.exit(result.status ?? 1);
