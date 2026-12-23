import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'

import { legacyCssCompat } from '../build/legacyCssCompat.ts'

const requireFromVite = createRequire(import.meta.resolve('vite/package.json'))
const postcss = requireFromVite('postcss')

function compile(css) {
  return postcss([legacyCssCompat()]).process(css, { from: 'fixture.css' }).css
}

test('keeps CSS functions intact when splitting transform axes', () => {
  const css = compile('.x { translate: calc(50% - 4px) var(--y, 0px); scale: var(--s, 1) 50%; }')
  assert.ok(css.includes('--tw-translate-x: calc(50% - 4px)'))
  assert.ok(css.includes('--tw-translate-y: var(--y, 0px)'))
  assert.ok(css.includes('--tw-compat-scale-x: var(--s, 1)'))
  assert.ok(css.includes('--tw-compat-scale-y: 0.5'))
})

test('requires the matching positive feature query for viewport units mixed with var()', () => {
  const unsafe = '.content { min-height: max(var(--height, 100vh), 100dvh); }'
  assert.throws(() => compile(unsafe), /Guard viewport units/)
  assert.throws(() => compile(`@supports not (min-height: 100dvh) { ${unsafe} }`), /Guard viewport units/)
  assert.throws(() => compile(`@supports (min-height: 100svh) { ${unsafe} }`), /Guard viewport units/)
  assert.doesNotThrow(() => compile(`@supports (min-height: 100dvh) { @media screen { ${unsafe} } }`))
  assert.doesNotThrow(() => compile('.content { min-height: max(var(--height), 100vh); }'))
  assert.throws(() => compile(`@supports (--probe: 100dvh) { ${unsafe} }`), /Guard viewport units/)
  assert.throws(() => compile('.x { height: calc(VAR(--h) + 1e2dvh); }'), /Guard viewport units/)
  assert.doesNotThrow(() => compile('.x { content: "var(--h) 1dvh"; height: var(--size-100dvh); }'))
})

test('preserves the compiled fallbacks for properties, transform and :where()', () => {
  const css = compile(`
    @layer properties { *, ::backdrop { --foo: initial; } }
    .translate { translate: 12px 4px; }
    .rotate-none { rotate: none; }
    :where(.space-y-5 > :not(:last-child)) { margin-bottom: 5px; }
  `)
  assert.doesNotMatch(css, /@layer properties/)
  assert.match(css, /::backdrop\s*\{ --foo: initial/)
  assert.match(css, /@supports not \(translate: 0\)/)
  assert.match(css, /--tw-translate-x: 12px/)
  assert.match(css, /\.rotate-none\s*\{ --tw-compat-rotate: 0deg/)
  assert.match(css, /html\.no-css-where \.space-y-5/)
})
