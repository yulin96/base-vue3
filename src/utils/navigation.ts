import type { RouteNamedMap } from 'vue-router/auto-routes'
import { toast } from 'vue-sonner'

import { apiMenus } from '@/api'
import router, { replaceTo, type RouterNameOrPath } from '@/router'
import { isUrl } from '@/utils/validate'

/**
 * 跳转到指定页面
 * @param url - 目标URL
 * @param options - 跳转选项
 */
export function toUrl(url: string, options: { newTab?: boolean; replace?: boolean } = {}): void {
  const { newTab = false, replace = false } = options

  try {
    if (newTab) {
      window.open(url, '_blank')
    } else if (replace) {
      window.location.replace(url)
    } else {
      window.location.href = url
    }
  } catch (e) {
    console.error('页面导航失败:', e)
  }
}

export async function replaceToWithMenus(name: string, path?: (() => void) | RouterNameOrPath) {
  const [status, res] = await apiMenus(name)
  if (!status) return toast.info('敬请期待')

  const url = path || res?.url || ''
  if (!url) return toast.info('敬请期待!')

  if (typeof url === 'function') return url()
  if (isUrl(url)) {
    if (['javascript:', 'data:', 'vbscript:'].includes(new URL(url).protocol)) return toast.warning('菜单地址无效')
    return toUrl(url)
  }
  return replaceTo(router.hasRoute(url) ? { name: url as keyof RouteNamedMap } : url)
}
