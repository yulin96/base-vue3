import { onBeforeUnmount, onMounted } from 'vue'

import { useImagePreload } from '@/hooks/state/useImagePreload'

export function setupPreloadImg() {
  const { start } = useImagePreload(window.IMG_RESOURCES ?? [], { idle: true })
  function preloadImg() {
    if (document.readyState !== 'complete') return
    document.removeEventListener('readystatechange', preloadImg)

    start()
  }

  onBeforeUnmount(() => document.removeEventListener('readystatechange', preloadImg))

  onMounted(() => {
    if (document.readyState === 'complete') preloadImg()
    else document.addEventListener('readystatechange', preloadImg)
  })
}
