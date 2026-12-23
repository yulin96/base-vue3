/**
 * 判断当前页面是否使用 HTTPS 协议
 * @returns {boolean} - 如果是 HTTPS 协议则返回 true，否则返回 false
 */
export function isHttps(): boolean {
  return location.protocol === 'https:'
}

/**
 * 判断给定的数据是否为 FormData 对象
 * @param formData 要检查的数据
 * @returns 如果给定的数据是 FormData 对象，则返回 true；否则返回 false
 */
export function isFormData(formData: unknown): formData is FormData {
  return Object.prototype.toString.call(formData) === '[object FormData]'
}

export function isCanceledRequest(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false

  const err = error as {
    name?: string
    code?: string
    message?: string
    __CANCEL__?: boolean
  }

  return (
    err.name === 'CanceledError' ||
    err.code === 'ERR_CANCELED' ||
    err.message === 'canceled' ||
    err.message === 'Request aborted' ||
    err.__CANCEL__ === true
  )
}

/**
 * 判断字符串是否为有效的 URL
 */
export function isUrl(str: string): boolean {
  try {
    new URL(str)
    return true
  } catch {
    return false
  }
}
