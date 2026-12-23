import assert from 'node:assert/strict'
import { test } from 'node:test'

import { urlToBlob } from '../src/utils/convert/file.ts'
import { convertConfigToVw, toVw } from '../src/utils/convert/style.ts'
import { createAesCrypto, createIvEncryption, decrypt, encrypt } from '../src/utils/crypto/crypto.ts'
import { resizeCanvasBuffer } from '../src/utils/dom/canvas.ts'
import { isEmail, isPhone, maskPhone } from '../src/utils/form.ts'

test('keeps form validation and phone masking consistent', () => {
  assert.equal(isPhone('13800000000'), true)
  assert.equal(maskPhone('13800000000'), '138****0000')
  assert.equal(isPhone('1380000000'), false)
  assert.equal(isEmail('demo@example.com'), true)
  assert.equal(isEmail('demo@'), false)
})

test('maintains raw text and JSON decoding for the existing AES formats', () => {
  const key = '0123456789abcdef'
  const iv = 'fedcba9876543210'
  const data = { label: '测试' }
  const text = JSON.stringify(data)
  const fixed = createAesCrypto(key, iv)
  const ciphertext = encrypt(text, key, iv)
  assert.equal(fixed.encrypt(data), ciphertext)
  assert.equal(fixed.decrypt(ciphertext), text)
  assert.deepEqual(decrypt(ciphertext, key, iv), data)
  const prefixed = createIvEncryption(key)
  const payload = prefixed.encrypt(data)
  assert.match(payload, /^[a-f0-9]{32}/)
  assert.equal(prefixed.decrypt(payload), text)
  assert.throws(() => createAesCrypto(key, 'short'), RangeError)
})

test('distinguishes mobile Safari from Chrome, Firefox and Edge user agents', async ({ mock }) => {
  globalThis.window = {}
  const ua = await import('../src/utils/platform/ua.ts')
  let agent = 'Android Chrome/122 Mobile Safari/537.36'
  mock.getter(navigator, 'userAgent', () => agent)
  assert.equal(ua.isChrome(), true)
  assert.equal(ua.isMobileSafari(), false)
  agent = 'iPhone Version/18.0 Mobile/15E148 Safari/604.1'
  assert.equal(ua.isMobileSafari(), true)
  agent = 'iPhone CriOS/120 Mobile/15E148 Safari/604.1'
  assert.equal(ua.isChrome(), true)
  assert.equal(ua.isMobileSafari(), false)
  agent = 'iPhone FxiOS/125 Mobile/15E148 Safari/605.1'
  assert.equal(ua.isFirefox(), true)
  agent = 'Android Chrome/126 Mobile Safari/537.36 EdgA/126'
  assert.equal(ua.isEdge(), true)
  assert.equal(ua.isChrome(), false)
})

test('converts each pixel length in a theme value without losing other units or tokens', () => {
  assert.equal(toVw('15px 30px'), '2vw 4vw')
  assert.equal(toVw('0 15px 0 -7.5px'), '0 2vw 0 -1vw')
  assert.equal(toVw('calc(100% - 30px)'), 'calc(100% - 4vw)')
  assert.equal(toVw('var(--size-12px)'), 'var(--size-12px)')
  assert.equal(toVw('15px', 0), '15px')
  assert.deepEqual(convertConfigToVw({ padding: '10px', opacity: 1 }, 500), { padding: '2vw', opacity: 1 })
})

test('high-DPI canvas resizes only once and keeps responsive CSS dimensions', () => {
  globalThis.window = { devicePixelRatio: 2 }
  globalThis.getComputedStyle = (el) => ({
    get width() {
      return el.style.width || el.width + 'px'
    },
    get height() {
      return el.style.height || el.height + 'px'
    },
  })
  const canvas = { style: {}, width: 300, height: 150 }
  assert.equal(resizeCanvasBuffer(canvas).changed, true)
  assert.equal(resizeCanvasBuffer(canvas).changed, false)
  assert.deepEqual([canvas.width, canvas.height], [600, 300])
  canvas.style.width = '180px'
  assert.equal(resizeCanvasBuffer(canvas).changed, true)
  assert.equal(canvas.width, 360)
  canvas.style.width = '0px'
  assert.equal(resizeCanvasBuffer(canvas), undefined)
  assert.equal(canvas.width, 360)
})

test('canvas export errors reject the image conversion promise', async () => {
  globalThis.Image = class {
    set src(_) {
      queueMicrotask(() => this.onload())
    }
  }
  const error = new Error('canvas export failed')
  globalThis.document = {
    createElement: () => ({
      getContext: () => ({ drawImage() {} }),
      toBlob() {
        throw error
      },
    }),
  }
  await assert.rejects(urlToBlob('fixture.png'), (actual) => actual === error)
})
