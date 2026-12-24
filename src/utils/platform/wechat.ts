import axios, { toFormData } from 'axios'

import { services } from '@/config/services'
import { isWeChat } from '@/utils/platform/ua'

type WechatSdk = typeof import('weixin-js-sdk').default
type WechatSdkConfig = {
  appId: string
  timestamp: number
  nonceStr: string
  signature: string
}
type WechatSdkConfigResponse = Omit<WechatSdkConfig, 'timestamp'> & {
  timestamp: number | string
}

let wxSdkPromise: Promise<WechatSdk> | null = null
const loadWechatSdk = async (): Promise<WechatSdk> => {
  if (!wxSdkPromise) {
    wxSdkPromise = import('weixin-js-sdk')
      .then((module) => module.default)
      .catch((error) => {
        wxSdkPromise = null
        throw error
      })
  }
  return wxSdkPromise
}

let wxConfigIsReady = false
let wxConfigPromise: Promise<void> | null = null

async function applyWechatSdkConfig(data: WechatSdkConfig, debug = false): Promise<void> {
  const wx = await loadWechatSdk()

  return new Promise((resolve, reject) => {
    wx.config({
      debug,
      appId: data.appId,
      timestamp: data.timestamp,
      nonceStr: data.nonceStr,
      signature: data.signature,
      jsApiList: [
        'scanQRCode',
        'updateAppMessageShareData',
        'updateTimelineShareData',
        'openLocation',
        'previewImage',
        'hideAllNonBaseMenuItem',
        'closeWindow',
        'hideMenuItems',
        'hideOptionMenu',
      ],
      openTagList: ['wx-open-launch-app', 'wx-open-launch-weapp'],
    })

    wx.error((res) => {
      wxConfigIsReady = false
      reject(new Error(res?.errMsg || '微信 JSSDK 配置失败'))
    })
    wx.ready(resolve)
  })
}

async function requestWechatSdkConfig() {
  const url = location.href.split('#')[0]
  if (!url) throw new Error('无法获取页面URL')
  const { data } = await axios.post<{ data?: unknown }>(
    services.wechat.sdkUrl,
    toFormData({ url, name: services.wechat.name }),
  )
  return data.data
}

export async function ensureWechatSdkReady(config?: WechatSdkConfig) {
  if (wxConfigIsReady) return
  if (wxConfigPromise) return wxConfigPromise

  wxConfigPromise = (async () => {
    try {
      const data = config ?? (await requestWechatSdkConfig())
      if (!isWechatSdkConfig(data)) {
        throw new Error('微信 JSSDK 配置响应格式错误')
      }

      await applyWechatSdkConfig({ ...data, timestamp: Number(data.timestamp) })
      wxConfigIsReady = true
    } finally {
      wxConfigPromise = null
    }
  })()

  return wxConfigPromise
}

/** @deprecated 请使用 ensureWechatSdkReady */
export const getWechatConfig = ensureWechatSdkReady

function isWechatSdkConfig(value: unknown): value is WechatSdkConfigResponse {
  if (!value || typeof value !== 'object') return false

  const config = value as Record<string, unknown>
  return (
    typeof config.appId === 'string' &&
    (typeof config.timestamp === 'number' || typeof config.timestamp === 'string') &&
    Number.isFinite(Number(config.timestamp)) &&
    Number(config.timestamp) > 0 &&
    typeof config.nonceStr === 'string' &&
    typeof config.signature === 'string'
  )
}

export type IWxShare = {
  title?: string
  desc?: string
  link?: string
  imgUrl?: string
}

export async function wechatShare(data: IWxShare, config?: WechatSdkConfig) {
  const { title, desc, link, imgUrl } = data

  try {
    await ensureWechatSdkReady(config)
    const wx = await loadWechatSdk()

    const shareLink = link || location.href.split('#')[0] || ''
    const appMessageTask = new Promise<boolean>((resolve) => {
      wx.updateAppMessageShareData({
        title: title || document.title,
        desc: desc || '',
        link: shareLink,
        imgUrl: imgUrl || '',
        success: () => resolve(true),
        fail: () => resolve(false),
      })
    })
    const timelineTask = new Promise<boolean>((resolve) => {
      wx.updateTimelineShareData({
        title: title || document.title,
        link: shareLink,
        imgUrl: imgUrl || '',
        success: () => resolve(true),
        fail: () => resolve(false),
      })
    })

    const results = await Promise.all([appMessageTask, timelineTask])
    return results.every(Boolean)
  } catch (err) {
    console.log(err)
    return false
  }
}

export async function wechatScan(): Promise<string | void> {
  await ensureWechatSdkReady()
  const wx = await loadWechatSdk()

  return await new Promise<string>((resolve) => {
    wx.scanQRCode({
      needResult: 1,
      scanType: ['qrCode', 'barCode'],
      success(res: { resultStr: string; scan_code: { scan_result: string } }) {
        resolve(res?.resultStr || res?.scan_code?.scan_result || '')
      },
      fail() {
        resolve('')
      },
      cancel() {
        resolve('')
      },
    })
  })
}

type IWxOpenLocation = {
  latitude: number
  longitude: number
  name: string
  address: string
  scale?: number
  infoUrl?: string
}

let openLocationLock = false
/**
 * @example
 * wxOpenLocation({
 *  latitude: 0,
 *  longitude: 0,
 *  name: '',
 *  address: '',
 * })
 */
export function wechatOpenLocation(data: IWxOpenLocation): void {
  if (openLocationLock) return
  openLocationLock = true
  const { latitude, longitude, name, address, scale = 15, infoUrl = '' } = data

  void (async () => {
    try {
      await ensureWechatSdkReady()
      const wx = await loadWechatSdk()
      wx.openLocation({
        latitude,
        longitude,
        name,
        address,
        scale,
        infoUrl,
        complete: () => {
          openLocationLock = false
        },
      })
    } catch (err) {
      console.log(err)
      openLocationLock = false
    }
  })()
}

export function wechatPreviewImage(current: string, urls: string[], onFail?: () => void): void {
  void (async () => {
    try {
      await ensureWechatSdkReady()
      const wx = await loadWechatSdk()
      wx.previewImage({
        current,
        urls,
        fail() {
          onFail?.()
        },
      })
    } catch (err) {
      console.log(err)
      onFail?.()
    }
  })()
}

async function runWechatAction(action: (wx: WechatSdk) => void) {
  try {
    await ensureWechatSdkReady()
    action(await loadWechatSdk())
  } catch {
    console.warn('微信 SDK 操作失败')
  }
}

export function wechatHideAllNonBaseMenuItem() {
  void runWechatAction((wx) => wx.hideAllNonBaseMenuItem())
}

export function closeWindow() {
  if (isWeChat()) void runWechatAction((wx) => wx.closeWindow())
  else window.close()
}

export function wechatDisableTimeline() {
  if (isWeChat()) {
    void runWechatAction((wx) => {
      wx.hideMenuItems({
        menuList: ['menuItem:share:QZone', 'menuItem:share:timeline'],
      })
    })
  } else {
    console.error('disableTimeline: not in wechat')
  }
}
