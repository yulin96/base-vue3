import type { AxiosRequestConfig } from 'axios'

import { toApiResult, type ApiResult } from '@/api/result'
import type { ResData } from '@/api/types'
import { services } from '@/config/services'
import { useLockRequest } from '@/hooks/network/useLockRequest'

export type RealtimeMessageInput = {
  type: string
  payload?: unknown
}

export type RealtimeMessage = {
  type: string
  payload: unknown
}

export function realtimeUrl(endpoint: 'messages' | 'events') {
  const channel = services.mm.realtimeChannel
  if (!channel) return undefined
  const base = services.mm.baseURL.replace(/\/+$/, '')
  const url = `${base}/realtime/channels/${encodeURIComponent(channel)}/${endpoint}`
  // 相对路径也与 EventSource 使用同一地址，避免被 Axios 再拼上业务 API 前缀。
  return new URL(url, location.href).href
}

const { post: postRealtimeMessage } = useLockRequest(true, 0, { silent: true })

export async function apiSendRealtimeMessage(
  data: RealtimeMessageInput,
  config?: AxiosRequestConfig,
): Promise<ApiResult<ResData<{ subscribers: number }>>> {
  const url = realtimeUrl('messages')
  if (!url) return [new Error('请先配置实时消息频道。'), null]
  const requestConfig = { ...config, postEncrypt: false }
  return toApiResult(postRealtimeMessage<ResData<{ subscribers: number }>>(url, data, requestConfig))
}
