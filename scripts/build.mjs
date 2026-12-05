// scripts/build.mjs
import { spawnSync } from 'node:child_process';

const productionBranch = process.env.PRODUCTION_BRANCH || 'main';
const pagesBranch = process.env.CF_PAGES_BRANCH;
const shouldMigrate = process.argv.includes('--migrate')
  || process.env.RUN_PRISMA_MIGRATIONS === '1'
  || (Boolean(pagesBranch) && pagesBranch === productionBranch);

function run(command, args) {
  const result = spawnSync(command, args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: process.env,
  });

  if (result.error) {
    console.error(`Failed to start ${command}: ${result.error.message}`);
    process.exit(1);
  }

  if (result.status !== 0) {
    process.exit(result.status || 1);
  }
}

if (shouldMigrate) {
  console.log(`[build] Applying Prisma migrations for production branch "${pagesBranch || productionBranch}".`);
  run('npx', ['prisma', 'migrate', 'deploy']);
} else {
  console.log('[build] Skipping database migrations for this build (preview/local).');
}

run('npx', ['prisma', 'generate']);
run('npm', ['install', '--prefix', 'web', '--no-audit', '--no-fund']);
run('npm', ['run', 'build', '--prefix', 'web']);
