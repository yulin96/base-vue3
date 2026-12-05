import type { ResData } from './types'

export type ApiResult<TResponse extends ResData> = [error: null, response: TResponse] | [error: unknown, response: null]

export async function toApiResult<TResponse extends ResData>(
  request: Promise<TResponse>,
): Promise<ApiResult<TResponse>> {
  try {
    return [null, await request]
  } catch (error) {
    return [error, null]
  }
}
