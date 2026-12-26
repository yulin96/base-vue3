import type { TH5Share } from '@/api/mm'
import { isWeChat } from '@/utils/platform/ua'

export async function registerWechatShare(share?: TH5Share) {
  if (!isWeChat() || (share && !share.wechat)) return

  const data = share
    ? { title: share.shareTitle?.trim() || share.title, desc: share.subtitle, link: share.link, imgUrl: share.icon }
    : {
        title: import.meta.env.VITE_APP_SHARE_TITLE,
        desc: import.meta.env.VITE_APP_SHARE_DESC,
        link: getShareLinkWithTimestamp(import.meta.env.VITE_APP_SHARE_LINK),
        imgUrl: import.meta.env.VITE_APP_SHARE_IMGURL,
      }

  try {
    const { wechatShare } = await import('@/utils/platform/wechat')
    return await wechatShare(data, share?.wechat ?? undefined)
  } catch {
    return false
  }
}

function getShareLinkWithTimestamp(link?: string): string {
  const rawLink = link || location.href.split('#')[0] || ''
  if (!rawLink) return ''

  try {
    const url = new URL(rawLink, location.origin)
    url.searchParams.set('t', Date.now().toString())
    return url.toString()
  } catch {
    const [urlWithoutHash, hash = ''] = rawLink.split('#')
    const separator = urlWithoutHash.includes('?') ? '&' : '?'
    const nextUrl = `${urlWithoutHash}${separator}t=${Date.now()}`

    return hash ? `${nextUrl}#${hash}` : nextUrl
  }
}
