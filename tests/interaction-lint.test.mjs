import assert from 'node:assert/strict'
import { test } from 'node:test'

import { ESLint } from 'eslint'

test('checks explicit project controls while allowing gestures, positioned popups and bound props', async () => {
  const lint = new ESLint()
  const cases = [
    ['<div btn tap role="button" />', 0],
    ['<div btn role="button" />', 1],
    ['<div btn tap />', 1],
    ['<div @click.capture="onGesture" />', 0],
    ['<VanPopup />', 1],
    ['<van-popup position="center" />', 1],
    ['<VanPopup transition="popup" />', 0],
    ['<van-popup position="bottom" />', 0],
    ['<VanPopup v-bind="options" />', 0],
    ['<input type="tel" v-model.number="code" />', 1],
    ['<input type="tel" autocomplete="one-time-code" v-model="code" />', 1],
    ['<input type="tel" autocomplete="one-time-code" :maxlength="length" v-model="code" />', 0],
  ]
  for (const [element, expected] of cases) {
    const [result] = await lint.lintText(`<template>${element}</template>`, { filePath: 'src/components/fixture.vue' })
    assert.equal(result.fatalErrorCount, 0, element)
    assert.equal(
      result.messages.filter(({ ruleId }) => ruleId === 'vue/no-restricted-syntax').length,
      expected,
      element,
    )
  }
})
