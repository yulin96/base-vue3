import assert from 'node:assert/strict'
import { test } from 'node:test'

import { effectScope } from 'vue'

import { useImagePreload } from '../src/hooks/state/useImagePreload.ts'

function setup(t, options) {
  const scope = effectScope()
  const images = []
  const idle = new Set()
  const onComplete = t.mock.fn()
  t.mock.timers.enable({ apis: ['setTimeout'] })
  globalThis.window = globalThis
  globalThis.Image = class {
    set src(url) {
      images.push({ url, load: this.onload, fail: this.onerror })
    }
  }
  globalThis.requestIdleCallback = (callback) => {
    idle.add(callback)
    return callback
  }
  globalThis.cancelIdleCallback = (callback) => idle.delete(callback)
  t.after(() => {
    scope.stop()
    delete globalThis.Image
    delete globalThis.window
    delete globalThis.requestIdleCallback
    delete globalThis.cancelIdleCallback
  })

  function runBatch() {
    const [callback] = idle
    idle.delete(callback)
    callback()
  }

  const preload = scope.run(() => useImagePreload(['a', 'b'], { onComplete, ...options }))
  return { ...preload, images, runBatch, onComplete, idle, scope }
}

test('immediate preload counts failures once and cancels delayed completion on restart', (t) => {
  const { start, count, images, onComplete } = setup(t)
  start()
  assert.deepEqual(
    images.map((img) => img.url),
    ['a', 'b'],
  )
  images[0].fail()
  images[0].load()
  assert.equal(count.value, 50)
  images[1].load()
  assert.equal(count.value, 100)
  start()
  t.mock.timers.tick(300)
  assert.equal(onComplete.mock.callCount(), 0)
  images[2].load()
  images[3].fail()
  t.mock.timers.tick(300)
  assert.equal(onComplete.mock.callCount(), 1)
})

test('idle preload batches requests, ignores stale events and cancels work on disposal', (t) => {
  const { start, runBatch, images, count, idle, scope } = setup(t, { idle: true, batchSize: 1 })
  start()
  assert.equal(images.length, 0)
  runBatch()
  assert.equal(images.length, 1)
  start()
  images[0].load()
  assert.equal(count.value, 0)
  runBatch()
  runBatch()
  assert.deepEqual(
    images.map((img) => img.url),
    ['a', 'a', 'b'],
  )
  start()
  assert.equal(idle.size, 1)
  scope.stop()
  assert.equal(idle.size, 0)
})

test('idle preload falls back to timers when the browser has no idle callback', (t) => {
  const { start, images, cleanup } = setup(t, { idle: true, batchSize: 1 })
  delete globalThis.requestIdleCallback
  start()
  t.mock.timers.tick(100)
  assert.equal(images.length, 1)
  cleanup()
  t.mock.timers.tick(100)
  assert.equal(images.length, 1)
})
