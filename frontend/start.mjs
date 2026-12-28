import { existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

// A fresh checkout supports npm start. Docker already has the built server.
if (!existsSync('.output/server/index.mjs')) {
  execFileSync(process.execPath, [process.env.npm_execpath, 'run', 'build'], {
    stdio: 'inherit',
  })
}
if (existsSync('.env.local')) process.loadEnvFile('.env.local')
await import('./.output/server/index.mjs')
