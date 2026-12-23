import { isIOS } from '@vueuse/core'
import { showLoadingToast } from 'vant'
import { toast } from 'vue-sonner'

import { toUrl } from '@/utils/navigation'
import { isWeChat } from '@/utils/platform/ua'

let downloading = false

export async function downloadFile(url: string, filename?: string) {
  if (typeof fetch === 'function' && isWeChat() && isIOS) {
    if (downloading) return
    const loading = showLoadingToast('下载中...')
    downloading = true

    try {
      const response = await fetch(url)
      if (!response.ok) throw new Error(`下载失败: HTTP ${response.status}`)

      const blob = await response.blob()
      const downloadName = decodeURIComponent(filename ?? url.split('/').pop() ?? 'download')
      const tempUrl = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = tempUrl
      a.download = downloadName
      document.body.appendChild(a)
      try {
        a.click()
      } finally {
        a.remove()
        window.setTimeout(() => URL.revokeObjectURL(tempUrl), 1000)
      }
    } catch {
      toast.error('下载失败')
    } finally {
      loading.close()
      window.setTimeout(() => {
        downloading = false
      }, 500)
    }
    return
  }

  toUrl(url)
}
