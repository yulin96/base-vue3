import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { test } from 'node:test'

const origin = 'https://fixture.invalid'
const response = { code: 200, data: {} }
const calls = []
const messages = []

globalThis.apiTransportFixture = {
  services: { mm: { baseURL: origin }, mqtt: { publishUrl: '/mqtt' } },
  request(method, args) {
    calls.push([method, ...args])
    return Promise.resolve(response)
  },
  warn(message) {
    messages.push(message)
  },
}

const stubs = {
  '@/config/services': 'export const {services} = globalThis.apiTransportFixture',
  '@/utils/request': `
    const fixture = globalThis.apiTransportFixture
    export const axiosGet = (...args) => fixture.request('GET', args)
    export const axiosPost = (...args) => fixture.request('POST', args)
  `,
  'vue-sonner': 'export const toast = {warning: globalThis.apiTransportFixture.warn}',
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (stubs[specifier]) return nextResolve('data:text/javascript,' + encodeURIComponent(stubs[specifier]), context)
    if (specifier.startsWith('@/')) {
      const source = new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url)
      return nextResolve(source.href, context)
    }
    if (specifier.startsWith('.') && context.parentURL?.startsWith(new URL('../src/', import.meta.url).href)) {
      const source = new URL(specifier + '.ts', context.parentURL)
      if (existsSync(source)) return nextResolve(source.href, context)
    }
    return nextResolve(specifier, context)
  },
})

const { apiProjectStats, apiProjectSwitch, apiPublicProjects, apiRecordStat } = await import('../src/api/mm.ts')
const { apiSendMqtt } = await import('../src/api/mqtt.ts')

test('rejects malformed path input asynchronously before sending a request', async () => {
  await assert.rejects(apiProjectStats('\ud800'), URIError)
  assert.deepEqual(calls, [])
})

test('preserves where request configuration exceptions reach the caller', async () => {
  const error = new Error('configuration read failed')
  const config = {
    get headers() {
      throw error
    },
  }
  await assert.rejects(apiProjectSwitch({ name: '进入' }, config), (actual) => actual === error)
  assert.throws(
    () => apiRecordStat({ projectId: 'fixture1', event: '开始' }, config),
    (actual) => actual === error,
  )
  assert.deepEqual(calls, [])
})

test('keeps independent locks through the post-request delay', async ({ mock }) => {
  mock.timers.enable({ apis: ['setTimeout'] })
  const [projects, mqtt] = await Promise.all([apiPublicProjects(), apiSendMqtt('channel', {})])
  assert.deepEqual(projects, [null, response])
  assert.deepEqual(mqtt, [null, response])

  for (const retry of [apiPublicProjects(), apiSendMqtt('channel', {})]) {
    const [error, body] = await retry
    assert.equal(body, null)
    assert.equal(error.code, -9996)
  }
  mock.timers.tick(500)
  assert.deepEqual(await apiPublicProjects(), [null, response])
})

test('sends concurrent statistics requests as plain JSON and leaves failures silent', async () => {
  const data = { projectId: 'fixture1', event: '打印', remark: ' 份数=2 ' }
  const results = await Promise.all([apiRecordStat(data), apiRecordStat(data)])
  assert.deepEqual(results, [
    [null, response],
    [null, response],
  ])
  for (const [method, path, payload, config, format] of calls.slice(-2)) {
    assert.equal(method, 'POST')
    assert.equal(path, '/stats/record')
    assert.deepEqual(payload, data)
    assert.deepEqual(config, { baseURL: origin, postEncrypt: false })
    assert.ok(format === undefined || format === 'JSON')
  }

  const fixture = globalThis.apiTransportFixture
  const request = fixture.request
  const error = { isAxiosError: true, response: { status: 500 } }
  fixture.request = async () => {
    throw error
  }
  try {
    const [actual, body] = await apiRecordStat(data)
    assert.strictEqual(actual, error)
    assert.equal(body, null)
    assert.deepEqual(messages, [])
  } finally {
    fixture.request = request
  }
})
