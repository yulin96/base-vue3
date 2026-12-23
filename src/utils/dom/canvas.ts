/** 按显示尺寸更新画布分辨率，避免未指定 CSS 尺寸时反复放大画布。 */
export function resizeCanvasBuffer(canvas: HTMLCanvasElement) {
  const style = getComputedStyle(canvas)
  const width = parseFloat(style.width)
  const height = parseFloat(style.height)
  if (!(width > 0 && height > 0)) return

  const dpr = window.devicePixelRatio || 1
  const bufferWidth = Math.max(1, Math.round(width * dpr))
  const bufferHeight = Math.max(1, Math.round(height * dpr))
  const changed = canvas.width !== bufferWidth || canvas.height !== bufferHeight

  if (changed) {
    if (canvas.width !== bufferWidth) canvas.width = bufferWidth
    if (canvas.height !== bufferHeight) canvas.height = bufferHeight
    // 仅在布局尺寸跟随位图变化时固定该轴，保留外部百分比、rem 等响应式尺寸。
    if (Math.abs(parseFloat(style.width) - width) > 1) canvas.style.width = `${width}px`
    if (Math.abs(parseFloat(style.height) - height) > 1) canvas.style.height = `${height}px`
  }

  return { width, height, changed }
}
