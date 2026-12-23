export function isWeChat() {
  return /MicroMessenger/i.test(navigator.userAgent)
}

export function isChrome() {
  return (
    /(?:Chrome|CriOS)\//i.test(navigator.userAgent) && !isEdge() && !/OPR\/|SamsungBrowser\//i.test(navigator.userAgent)
  )
}

export function isFirefox() {
  return /(?:Firefox|FxiOS)\//i.test(navigator.userAgent)
}

export function isMobileSafari() {
  return isIOS() && /Version\/.*Mobile\/.*Safari\//i.test(navigator.userAgent)
}

export function isEdge() {
  return /Edg(?:e|A|iOS)?\//i.test(navigator.userAgent)
}

export function isMobile() {
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|OpenHarmony|HarmonyOS/i.test(
    navigator.userAgent,
  )
}

export function isIOS() {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent)
}

export function getIOSVersion() {
  const match = navigator.userAgent.match(/OS (\d+)_/)
  return match?.[1] ? parseInt(match[1], 10) : null
}
