import assert from 'node:assert/strict'
import { once } from 'node:events'
import { get, request as httpRequest } from 'node:http'
import test from 'node:test'

import { Catalog } from '../core/catalog.js'
import { makeServer } from '../core/web.js'

interface TestResponse { body: string; status: number }

function request(url: string, headers: Record<string, string> = {}): Promise<TestResponse> {
  return new Promise((resolve, reject) => {
    const call = httpRequest(url, { method: 'GET', headers }, response => {
      const chunks: Buffer[] = []
      response.on('data', chunk => chunks.push(Buffer.from(chunk)))
      response.on('end', () => resolve({
        body: Buffer.concat(chunks).toString(), status: response.statusCode ?? 0,
      }))
    })
    call.on('error', reject)
    call.end()
  })
}

function post(url: string, headers: Record<string, string>): Promise<TestResponse> {
  return new Promise((resolve, reject) => {
    const call = httpRequest(url, { method: 'POST', headers }, response => {
      const chunks: Buffer[] = []
      response.on('data', chunk => chunks.push(Buffer.from(chunk)))
      response.on('end', () => resolve({
        body: Buffer.concat(chunks).toString(), status: response.statusCode ?? 0,
      }))
    })
    call.on('error', reject)
    call.end()
  })
}

test('Web API rejects DNS-rebinding Host headers before reading or mutating state', async () => {
  let merged = false
  const catalog = {
    dashboard: () => ({ skills: [], issues: [], pull_requests: [] }),
    mergePr: () => { merged = true; return { status: 'merged' } },
  } as unknown as Catalog
  const server = makeServer(catalog, '127.0.0.1', 0)
  try {
    await once(server, 'listening')
    const address = server.address(); assert.ok(address && typeof address === 'object')
    const base = `http://127.0.0.1:${address.port}`
    const hostileHost = `attacker.invalid:${address.port}`

    const dashboard = await request(`${base}/api/dashboard`, { Host: hostileHost })
    assert.equal(dashboard.status, 421)
    const userinfo = await request(`${base}/api/dashboard`, { Host: `attacker.invalid@127.0.0.1:${address.port}` })
    assert.equal(userinfo.status, 421)
    const merge = await post(
      `${base}/api/skills/example/pull-requests/1/merge`,
      { Host: hostileHost, 'X-SkillHone-Confirm': 'merge' },
    )
    assert.equal(merge.status, 421)
    assert.equal(merged, false)

    const localhost = await request(`${base}/api/dashboard`, { Host: `localhost:${address.port}` })
    assert.equal(localhost.status, 200)
    const loopback = await getStatus(base)
    assert.equal(loopback, 200)
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()))
  }
})

function getStatus(url: string): Promise<number> {
  return new Promise((resolve, reject) => get(url, response => {
    response.resume()
    response.on('end', () => resolve(response.statusCode ?? 0))
  }).on('error', reject))
}
