import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

for (const script of ['build-ts.mjs', 'prepare-git.mjs']) {
  test(`${script} runs the installed TypeScript entry point without a shell launcher`, t => {
    const root = mkdtempSync(join(tmpdir(), 'skillhone-compiler-'))
    t.after(() => rmSync(root, { recursive: true, force: true }))
    mkdirSync(join(root, 'scripts'))
    for (const name of ['build-ts.mjs', 'prepare-git.mjs']) {
      copyFileSync(join(import.meta.dirname, '..', '..', 'scripts', name), join(root, 'scripts', name))
    }
    mkdirSync(join(root, 'src', 'web'), { recursive: true })
    writeFileSync(join(root, 'src', 'web', 'index.html'), '<main>Demo</main>')
    writeFileSync(join(root, 'src', 'web', 'styles.css'), 'main {}')

    const bin = join(root, 'node_modules', 'typescript', 'bin')
    mkdirSync(bin, { recursive: true })
    writeFileSync(join(bin, 'tsc'), `
const { mkdirSync, writeFileSync } = require('node:fs')
if (process.argv[2] === '--version') process.exit(0)
if (process.argv[2] !== '-p' || process.argv[3] !== 'tsconfig.json') process.exit(2)
mkdirSync('dist')
writeFileSync('dist/cli.js', 'compiled')
`)

    const result = spawnSync(process.execPath, [join(root, 'scripts', script)], {
      cwd: root,
      encoding: 'utf8',
      env: {
        ...process.env,
        SKILLHONE_TSC_PATH: undefined,
        SKILLHONE_NODE_TYPES_PATH: undefined,
        npm_execpath: join(root, 'unexpected-install.mjs'),
      },
    })
    assert.equal(result.status, 0, result.stderr)
    assert.equal(readFileSync(join(root, 'dist', 'cli.js'), 'utf8'), 'compiled')
  })
}
