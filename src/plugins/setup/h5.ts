import { ref } from 'vue'

import { apiH5Share, apiRecordStat } from '@/api/mm'
import { electronApi, prodModel } from '@/config/env'
import { services } from '@/config/services'
import { isWeChat } from '@/utils/platform/ua'
import { registerWechatShare } from '@/utils/platform/wechatShare'

const visitEvents = { PV: 'PV（浏览量）', UV: 'UV（独立访客数）' }

async function recordVisit(projectId: string) {
  const record = (key: keyof typeof visitEvents) =>
    apiRecordStat({ projectId, title: '访问量', event: visitEvents[key] }, { timeout: 5000 })
  const [, pv] = await record('PV')
  if (pv?.code !== 200 || !pv.data?.date) return

  // 使用服务端的北京时间日期，同一活动的多个标签页在锁内复查。
  const key = `mm:h5:${projectId}:uv`
  const recordVisitor = async () => {
    if (localStorage.getItem(key) === pv.data.date) return
    const [, uv] = await record('UV')
    if (uv?.code === 200 && uv.data?.date) localStorage.setItem(key, uv.data.date)
  }
  try {
    if (navigator.locks) await navigator.locks.request(key, recordVisitor)
    else await recordVisitor()
  } catch {
    // 存储或跨标签页锁不可用时，保留 PV，避免重复统计 UV。
  }
}

async function initializeH5() {
  const projectId = services.mm.h5ProjectId
  if (!projectId) {
    void registerWechatShare()
    return
  }
  if (!/^[23456789abcdefghjkmnpqrstuvwxyz]{8}$/.test(projectId) || electronApi) return
  const url = location.href.split('#')[0]
  if (!url || location.protocol !== 'https:') return

  const [, res] = await apiH5Share({ url, wechat: isWeChat() }, { timeout: 8000 })
  if (res?.code !== 200 || res.data?.projectId !== projectId) return

  const share = res.data
  if (prodModel && import.meta.env.MODE !== 'deploy-test' && !location.pathname.split('/').includes('__test__')) {
    void recordVisit(projectId)
  }
  if (share.title) document.title = share.title
  if (share.icon) {
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
    if (icon) icon.href = share.icon
  }
  void registerWechatShare(share)
  return share.icon
}

let initialization: Promise<string | undefined> | undefined

export function setupH5() {
  const shareImage = ref(
    services.mm.h5ProjectId
      ? (document.querySelector('link[rel="icon"]')?.getAttribute('href') ?? '')
      : import.meta.env.VITE_APP_SHARE_IMGURL,
  )
  initialization ??= initializeH5()
  void initialization.then((icon) => {
    if (icon !== undefined) shareImage.value = icon
  })
  return shareImage
}
