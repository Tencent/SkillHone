import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import { loadSettings, saveSettings } from '../core/settings.js'

test('a failed settings replacement removes its staging file', () => {
  const home = mkdtempSync(join(tmpdir(), 'skillhone-settings-write-'))
  try {
    const settings = loadSettings(home)
    const destination = join(home, 'settings.json')
    mkdirSync(destination)
    const marker = join(destination, 'keep.txt')
    writeFileSync(marker, 'existing data', 'utf8')

    assert.throws(() => saveSettings(home, settings))
    assert.equal(readFileSync(marker, 'utf8'), 'existing data')
    assert.deepEqual(readdirSync(home), ['settings.json'])
  } finally {
    rmSync(home, { force: true, recursive: true })
  }
})
