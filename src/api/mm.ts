import type { AxiosRequestConfig } from 'axios'

import { toApiResult } from '@/api/result'
import type { ResData } from '@/api/types'
import { services } from '@/config/services'
import { useLockRequest } from '@/hooks/network/useLockRequest'

export type TProjectSwitch = {
  id: number
  name: string
  enabled: boolean
  scheduleOn: string
  scheduleOff: string
  scheduleOnAt: string
  scheduleOffAt: string
  remark: string
  url: string
  sortOrder: number
  projectId: number | null
  version: number
  createdAt: string
  updatedAt: string
}

export type TH5Share = {
  projectId: string | null
  title: string
  shareTitle?: string
  subtitle: string
  icon: string
  link: string
  wechat: { appId: string; timestamp: number; nonceStr: string; signature: string } | null
}

export type TStatRecordInput = { projectId: string; event: string; title?: string; remark?: string }
export type TStatRecord = {
  projectId: string
  projectName: string
  title: string
  event: string
  date: string
  hour: number
}
export type TProjectStats = {
  project: { id: string; name: string }
  timezone: 'Asia/Shanghai'
  startDate: string
  endDate: string
  events: {
    title: string
    name: string
    total: number
    periodTotal: number
    hourly: { date: string; hour: number; count: number }[]
  }[]
  daily: { date: string; counts: Record<string, number>; events: { title: string; name: string; count: number }[] }[]
}
export type TPublicProjects = { items: { projectId: string; name: string; url: string }[] }
export type TIpInfo = {
  ip: string
  version: 4 | 6
  isPrivate: boolean
  location: { country: string; region: string; city: string; district: string; isp: string; raw: string } | null
}

const { get: getProjectSwitch } = useLockRequest(true, 0)
const { get: getProjectSwitches } = useLockRequest(true, 0)
const { post: postH5Share } = useLockRequest(true, 0, { silent: true })
const { post: postStatRecord } = useLockRequest(true, 0, { silent: true })
const { get: getProjectStats } = useLockRequest(true, 0)
const { get: getPublicProjects } = useLockRequest()
const { get: getIpInfo } = useLockRequest(true, 0)

export async function apiProjectSwitch(params: { name: string; projectId?: number }, config?: AxiosRequestConfig) {
  return toApiResult(
    getProjectSwitch<ResData<TProjectSwitch>>('/switches', params, { ...config, baseURL: services.mm.baseURL }),
  )
}

export async function apiProjectSwitches(params: { projectId?: number } = {}, config?: AxiosRequestConfig) {
  return toApiResult(
    getProjectSwitches<ResData<TProjectSwitch[]>>('/switches', params, { ...config, baseURL: services.mm.baseURL }),
  )
}

export function apiH5Share(data: { url: string; wechat: boolean }, config?: AxiosRequestConfig) {
  const requestConfig = { ...config, baseURL: services.mm.baseURL, postEncrypt: false }
  return toApiResult(postH5Share<ResData<TH5Share>>('/h5/share', data, requestConfig))
}

export function apiRecordStat(data: TStatRecordInput, config?: AxiosRequestConfig) {
  const requestConfig = { ...config, baseURL: services.mm.baseURL, postEncrypt: false }
  return toApiResult(postStatRecord<ResData<TStatRecord>>('/stats/record', data, requestConfig))
}

export async function apiProjectStats(
  projectId: string,
  params: { startDate?: string; endDate?: string } = {},
  config?: AxiosRequestConfig,
) {
  return toApiResult(
    getProjectStats<ResData<TProjectStats>>(`/stats/${encodeURIComponent(projectId)}`, params, {
      ...config,
      baseURL: services.mm.baseURL,
    }),
  )
}

export async function apiPublicProjects(config?: AxiosRequestConfig) {
  return toApiResult(
    getPublicProjects<ResData<TPublicProjects>>('/projects', undefined, { ...config, baseURL: services.mm.baseURL }),
  )
}

export async function apiIpInfo(params: { ip?: string } = {}, config?: AxiosRequestConfig) {
  return toApiResult(getIpInfo<ResData<TIpInfo>>('/ip', params, { ...config, baseURL: services.mm.baseURL }))
}
