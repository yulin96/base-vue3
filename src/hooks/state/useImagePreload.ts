import { onScopeDispose, shallowRef } from 'vue'

interface ImagePreloadOptions {
  /** 默认立即加载，后台预加载时可改为空闲分批加载。 */
  idle?: boolean
  batchSize?: number
  delay?: number
  onComplete?: () => void
}

export function useImagePreload(urls: readonly string[], options: ImagePreloadOptions = {}) {
  const { idle = false, batchSize = 3, delay = 300, onComplete } = options
  if (!Number.isInteger(batchSize) || batchSize <= 0) {
    throw new RangeError('batchSize 必须是正整数')
  }

  const count = shallowRef(0)
  const images = new Set<HTMLImageElement>()
  let cancelTask: (() => void) | undefined
  let session = 0

  function cleanup() {
    session++
    cancelTask?.()
    cancelTask = undefined
    for (const image of images) {
      image.onload = image.onerror = null
    }
    images.clear()
  }

  function start() {
    cleanup()
    count.value = 0
    const current = session
    const queue = [...urls]
    if (!queue.length) {
      onComplete?.()
      return
    }

    let index = 0
    let finished = 0

    function scheduleBatch() {
      if (typeof requestIdleCallback === 'function' && typeof cancelIdleCallback === 'function') {
        const id = requestIdleCallback(loadBatch)
        cancelTask = () => cancelIdleCallback(id)
      } else {
        const id = window.setTimeout(loadBatch, 100)
        cancelTask = () => clearTimeout(id)
      }
    }

    function loadBatch() {
      if (current !== session) return
      cancelTask = undefined
      const limit = idle ? Math.min(index + batchSize, queue.length) : queue.length
      for (; index < limit; index++) {
        const image = new Image()
        images.add(image)
        // 失败也计入已处理数，避免进度停滞。
        image.onload = image.onerror = () => {
          if (current !== session || !images.delete(image)) return
          image.onload = image.onerror = null
          count.value = (++finished / queue.length) * 100
          if (finished === queue.length && onComplete && current === session) {
            const id = window.setTimeout(onComplete, delay)
            cancelTask = () => clearTimeout(id)
          }
        }
        image.src = queue[index]!
      }
      if (index < queue.length) scheduleBatch()
    }

    if (idle) scheduleBatch()
    else loadBatch()
  }

  onScopeDispose(cleanup)
  return { count, start, cleanup }
}
