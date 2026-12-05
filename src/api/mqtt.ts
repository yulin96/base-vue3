import type { AxiosRequestConfig } from 'axios'

import { toApiResult } from '@/api/result'
import type { ResData } from '@/api/types'
import { services } from '@/config/services'
import { useLockRequest } from '@/hooks/network/useLockRequest'

export type MqttPayload = Record<string, unknown>

const { post: postSendMqtt } = useLockRequest()

export const apiSendMqtt = async (channel: string, data: MqttPayload, config?: AxiosRequestConfig) => {
  return toApiResult(postSendMqtt<ResData>(services.mqtt.publishUrl, { ...data, channel }, config))
}
