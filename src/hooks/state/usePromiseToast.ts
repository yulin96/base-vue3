import { shallowRef } from 'vue'
import { toast } from 'vue-sonner'

import { createDeferred, type Deferred } from '@/utils/promise'

export const usePromiseToast = () => {
  const inert = shallowRef(false)

  let resolver: Deferred<string> | undefined
  const createToast = (message?: string) => {
    if (resolver) return
    resolver = createDeferred<string>()
    inert.value = true

    toast.promise(resolver.promise, {
      loading: message || '处理中...',
      success: (value: string) => value,
      error: (value: string) => value,
    })
  }

  function finish(success: boolean, message: string) {
    if (!resolver) return
    if (success) resolver.resolve(message)
    else resolver.reject(message)
    resolver = undefined
    inert.value = false
  }

  return {
    inert,
    createToast,
    resolveToast: (v = '处理成功！') => finish(true, v),
    rejectToast: (e = '处理失败！') => finish(false, e),
  }
}
