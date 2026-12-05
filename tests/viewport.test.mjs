import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'

const rootStyles = new Map()
const classes = new Set()
const app = {
  style: {},
  classList: {
    toggle(name, enabled) {
      if (enabled) classes.add(name)
      else classes.delete(name)
    },
  },
}
const orientation = Object.assign(new EventTarget(), { angle: 0 })
const inputMode = Object.assign(new EventTarget(), { matches: false })
const viewport = Object.assign(new EventTarget(), { height: 780, scale: 1 })
const browser = Object.assign(new EventTarget(), {
  matchMedia: () => inputMode,
  screen: { width: 390, height: 780, orientation },
  visualViewport: viewport,
})
const document = Object.assign(new EventTarget(), {
  readyState: 'complete',
  activeElement: null,
  documentElement: { style: { setProperty: (name, value) => rootStyles.set(name, value) } },
  querySelector: () => app,
})
class Input {
  type = 'text'
}

Object.assign(globalThis, {
  document,
  window: browser,
  HTMLInputElement: Input,
  HTMLTextAreaElement: class {},
  HTMLElement: class {},
  innerWidth: 390,
  innerHeight: 780,
})

let qrVisible = false
globalThis.viewportFixture = {
  createQRCode: () => {
    qrVisible = true
  },
  removeQRCode: () => {
    qrVisible = false
  },
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    switch (specifier) {
      case '@/assets/styles/pc.css':
        return nextResolve('data:text/javascript,', context)
      case '@/utils/dom/createQRCode':
        return nextResolve(
          'data:text/javascript,export const {createQRCode, removeQRCode} = globalThis.viewportFixture',
          context,
        )
      case 'es-toolkit':
        return nextResolve('data:text/javascript,export const debounce = (fn) => fn', context)
      default:
        return nextResolve(specifier, context)
    }
  },
})

function resize(width, height) {
  globalThis.innerWidth = width
  globalThis.innerHeight = height
  viewport.height = height
  viewport.dispatchEvent(new Event('resize'))
}

test('retains both dimensions through keyboard resize and resets the baseline on rotation', async () => {
  await import('../src/plugins/setup/setRem.ts')
  const initialFontSize = document.documentElement.style.fontSize
  document.activeElement = new Input()
  document.dispatchEvent(new Event('focusin'))

  resize(710, 480)
  assert.equal(app.style.width, '390px')
  assert.equal(rootStyles.get('--app-height'), '780px')
  assert.equal(document.documentElement.style.fontSize, initialFontSize)
  assert.equal(classes.has('pc'), false)

  resize(390, 780)
  assert.equal(app.style.width, '')
  resize(710, 480)
  orientation.angle = 90
  orientation.dispatchEvent(new Event('change'))
  assert.equal(rootStyles.get('--app-height'), '480px')
  assert.notEqual(document.documentElement.style.fontSize, initialFontSize)
})

test('centers a foldable viewport and exposes QR only for desktop input', () => {
  document.activeElement = null
  resize(750, 720)
  assert.equal(app.style.width, '375px')
  assert.equal(classes.has('pc'), true)
  assert.equal(qrVisible, false)

  inputMode.matches = true
  resize(1100, 720)
  assert.equal(qrVisible, true)

  inputMode.matches = false
  resize(720, 390)
  assert.equal(app.style.width, '')
  assert.equal(classes.has('pc'), false)
  assert.equal(qrVisible, false)
})
