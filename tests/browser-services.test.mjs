import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'

const stsUrl = 'https://fixture.invalid/sts'
const stubs = {
  '@/config/env': 'export const appStorageName = "test"',
  '@/config/services': 'export const services = globalThis.fixtureServices',
  '@/router': 'export default globalThis.fixtureRouter',
  '@/utils/validate': 'export const isCanceledRequest = () => false',
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (stubs[specifier]) return nextResolve('data:text/javascript,' + encodeURIComponent(stubs[specifier]), context)
    return nextResolve(specifier, context)
  },
})

test('successful navigation retains history in memory if storage rejects writes', async () => {
  const currentRoute = { value: { fullPath: '/start' } }
  let blocked = true
  let saved = '[]'
  globalThis.sessionStorage = {
    getItem: () => saved,
    setItem(key, data) {
      if (blocked) throw new Error('Storage unavailable')
      saved = data
    },
  }
  globalThis.fixtureRouter = {
    currentRoute,
    async replace(path) {
      if (path === '/blocked') return { type: 4 }
      currentRoute.value.fullPath = path
    },
  }
  const { replaceTo, goBack } = await import('../src/router/history.ts')
  await replaceTo('/middle')
  await replaceTo('/last')
  await goBack('/blocked')
  assert.equal(currentRoute.value.fullPath, '/last')
  blocked = false
  await goBack()
  assert.equal(currentRoute.value.fullPath, '/middle')
  assert.deepEqual(JSON.parse(saved), ['/start'])
  await goBack()
  assert.equal(currentRoute.value.fullPath, '/start')
  assert.equal(saved, '[]')
})

test('ARMS skips credentials and live streams and only reads a preview of long responses', async () => {
  globalThis.fixtureServices = { upload: { stsUrl } }
  globalThis.location = new URL('https://fixture.invalid/')
  globalThis.__ARMSEndpoint = 'fixture'
  globalThis.window = {}
  globalThis.document = { createElement: () => ({}), getElementsByTagName: () => [], head: { appendChild() {} } }
  const { registerARMS } = await import('../src/plugins/monitoring/arms.ts')
  registerARMS()
  const { evaluateApi } = window.__rum
  let clones = 0
  const response = {
    status: 200,
    headers: new Headers({ 'content-type': 'text/event-stream; charset=utf-8' }),
    clone() {
      clones++
      throw new Error('not a finite response')
    },
  }
  const url = '/events'
  await evaluateApi({ url }, response)
  response.headers.set('content-type', 'application/json')
  const sts = await evaluateApi({ url: stsUrl, data: { project: 'test' } }, response)
  assert.equal(sts.properties.request_data, '')
  assert.equal(sts.properties.response, '')
  assert.equal(clones, 0)

  let canceled = false
  const preview = await evaluateApi(
    { url },
    {
      ...response,
      clone() {
        return {
          body: new ReadableStream({
            start(controller) {
              controller.enqueue(new TextEncoder().encode('图'.repeat(5000)))
            },
            cancel() {
              canceled = true
            },
          }),
        }
      },
    },
  )
  assert.equal(preview.properties.response, '图'.repeat(2000))
  assert.equal(canceled, true)
  const original = new Response('{"ok": true}')
  const small = await evaluateApi({ url }, original)
  assert.equal(small.properties.response, '{"ok":true}')
  assert.deepEqual(await original.json(), { ok: true })
})
