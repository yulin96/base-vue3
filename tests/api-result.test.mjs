import assert from 'node:assert/strict'
import { test } from 'node:test'

import { toApiResult } from '../src/api/result.ts'

test('keeps the original response for successful HTTP requests with a failed business code', async () => {
  const response = { code: 403, data: null, message: '未开放', requestId: '123' }
  const [error, body] = await toApiResult(Promise.resolve(response))
  assert.equal(error, null)
  assert.strictEqual(body, response)
})

test('keeps transport rejection values, including the request lock object', async () => {
  const lock = { code: -9996, error: '请求正在进行中，请稍后再试' }
  for (const rejection of [new Error('offline'), lock, null]) {
    const [error, body] = await toApiResult(Promise.reject(rejection))
    assert.strictEqual(error, rejection)
    assert.equal(body, null)
  }
})
