import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { test } from 'node:test'

const origin = 'https://fixture.invalid'
globalThis.location = new URL('https://page.invalid/demo/#/index')
const response = { code: 200, data: {} }
const calls = []
const messages = []

globalThis.apiTransportFixture = {
  services: { mm: { baseURL: origin, realtimeChannel: 'demo' } },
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
const { apiSendRealtimeMessage, realtimeUrl } = await import('../src/api/realtime.ts')

test('resolves both realtime endpoints against the page for a relative MM prefix', async () => {
  const service = globalThis.apiTransportFixture.services.mm
  service.baseURL = '/mm/'
  try {
    await apiSendRealtimeMessage({ type: 'video.stop' })
    const channel = 'https://page.invalid/mm/realtime/channels/demo/'
    assert.equal(calls.pop()[1], channel + 'messages')
    assert.equal(realtimeUrl('events'), channel + 'events')
  } finally {
    service.baseURL = origin
  }
})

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

test('keeps the project list lock through the post-request delay', async ({ mock }) => {
  mock.timers.enable({ apis: ['setTimeout'] })
  assert.deepEqual(await apiPublicProjects(), [null, response])
  const [error, body] = await apiPublicProjects()
  assert.equal(body, null)
  assert.equal(error.code, -9996)
  mock.timers.tick(500)
  assert.deepEqual(await apiPublicProjects(), [null, response])
})

test('sends concurrent realtime messages to the configured channel as plain JSON', async () => {
  const first = { type: 'video.play', payload: { video: 'opening' } }
  const second = { type: 'video.stop' }
  const options = { timeout: 1500 }
  assert.deepEqual(await Promise.all([apiSendRealtimeMessage(first, options), apiSendRealtimeMessage(second)]), [
    [null, response],
    [null, response],
  ])
  assert.deepEqual(
    calls.slice(-2).map((call) => call.slice(0, 4)),
    [
      ['POST', origin + '/realtime/channels/demo/messages', first, { timeout: 1500, postEncrypt: false }],
      ['POST', origin + '/realtime/channels/demo/messages', second, { postEncrypt: false }],
    ],
  )
})

test('returns a configuration error without sending when realtime is disabled', async () => {
  const service = globalThis.apiTransportFixture.services.mm
  const channel = service.realtimeChannel
  const count = calls.length
  service.realtimeChannel = ''
  try {
    const [error, body] = await apiSendRealtimeMessage({ type: 'video.play' })
    assert.match(error.message, /频道/)
    assert.equal(body, null)
    assert.equal(calls.length, count)
  } finally {
    service.realtimeChannel = channel
  }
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
