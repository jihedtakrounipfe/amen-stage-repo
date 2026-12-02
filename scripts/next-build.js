const { spawnSync } = require('node:child_process');

// Some environments inject Next private config via env var. It's JSON-serialized and strips functions
// like `generateBuildId`, which breaks `next build` in Next 15. Remove it for local/CI builds.
delete process.env.__NEXT_PRIVATE_STANDALONE_CONFIG;
delete process.env.__NEXT_PRIVATE_RENDER_WORKER_CONFIG;

const result = spawnSync(
  process.execPath,
  ['node_modules/next/dist/bin/next', 'build'],
  {
    stdio: 'inherit',
    env: process.env,
    shell: false,
  }
);

process.exit(result.status ?? 1);





