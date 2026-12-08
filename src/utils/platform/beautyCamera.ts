import type BeautyExtension from 'agora-extension-beauty-effect'
import type { BeautyEffectOptions } from 'agora-extension-beauty-effect'
import type { CameraVideoTrackInitConfig, ICameraVideoTrack } from 'agora-rtc-sdk-ng'

const defaultBeauty: BeautyEffectOptions = {
  lighteningContrastLevel: 1,
  smoothnessLevel: 0.6,
  lighteningLevel: 0.35,
  rednessLevel: 0.2,
  sharpnessLevel: 0,
}

interface BeautyCameraOptions {
  camera?: CameraVideoTrackInitConfig
  beauty?: Partial<BeautyEffectOptions>
  signal?: AbortSignal
}

function registerBeauty() {
  return Promise.all([import('agora-rtc-sdk-ng'), import('agora-extension-beauty-effect')]).then(
    ([{ default: agora }, { default: BeautyExtension }]) => {
      const extension = new BeautyExtension()
      agora.disableLogUpload()
      agora.registerExtensions([extension])
      return { agora, extension }
    },
  )
}

let runtime: ReturnType<typeof registerBeauty> | undefined
const activePreviews = new WeakSet<HTMLElement>()

function loadBeauty() {
  return (runtime ??= registerBeauty().catch((error: unknown) => {
    runtime = undefined
    throw error
  }))
}

function checkAborted(signal?: AbortSignal) {
  if (signal?.aborted) throw new DOMException('已取消相机预览', 'AbortError')
}

function waitForCountdownSecond(signal: AbortSignal) {
  checkAborted(signal)
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', cancel)
      resolve()
    }, 1000)

    function cancel() {
      window.clearTimeout(timer)
      reject(new DOMException('已取消倒计时拍照', 'AbortError'))
    }

    signal.addEventListener('abort', cancel, { once: true })
  })
}

function hasProcessedFrame(video: HTMLVideoElement, input: MediaStreamTrack) {
  const stream = video.srcObject
  const output = stream instanceof MediaStream ? stream.getVideoTracks()[0] : undefined
  return output?.readyState === 'live' && output !== input && video.readyState >= video.HAVE_CURRENT_DATA
}

export async function startBeautyCamera(preview: HTMLElement, options: BeautyCameraOptions = {}) {
  const { camera, beauty, signal } = options
  checkAborted(signal)
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('请用 HTTPS 或 localhost 打开页面并允许访问摄像头。')
  if (activePreviews.has(preview)) throw new Error('相机预览已开启或正在启动。')
  activePreviews.add(preview)

  const captureController = new AbortController()
  let track: ICameraVideoTrack | undefined
  let processor: ReturnType<BeautyExtension['createProcessor']> | undefined
  let stopping: Promise<void> | undefined

  function stop() {
    signal?.removeEventListener('abort', onAbort)
    captureController.abort()
    return (stopping ??= (async () => {
      try {
        await processor?.disable()
      } finally {
        try {
          track?.unpipe()
        } finally {
          track?.close()
        }
      }
    })().finally(() => activePreviews.delete(preview)))
  }

  function onAbort() {
    void stop().catch(() => undefined)
  }

  try {
    const { agora, extension } = await loadBeauty()
    checkAborted(signal)
    track = await agora.createCameraVideoTrack(camera)
    checkAborted(signal)
    const input = track.getMediaStreamTrack()
    processor = extension.createProcessor()
    track.pipe(processor).pipe(track.processorDestination)
    processor.setOptions({ ...defaultBeauty, ...beauty })
    await processor.enable()
    checkAborted(signal)
    track.play(preview, { mirror: false, fit: 'contain' })
    const video = preview.querySelector('video')
    if (!video) throw new Error('相机预览未创建。')

    // enable() 可以早于 SDK 把播放器切到美颜轨道，拍照要等到处理后的首帧。
    const deadline = performance.now() + 5000
    while (!hasProcessedFrame(video, input)) {
      checkAborted(signal)
      if (performance.now() >= deadline) throw new Error('美颜画面未就绪，请检查浏览器和相机。')
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
    signal?.addEventListener('abort', onAbort, { once: true })

    async function captureFrame() {
      if (stopping || !video || !hasProcessedFrame(video, input)) throw new Error('美颜画面未就绪。')
      const canvas = document.createElement('canvas')
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      const context = canvas.getContext('2d')
      if (!context) throw new Error('无法创建拍照画布。')
      context.drawImage(video, 0, 0)
      return new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((photo) => (photo ? resolve(photo) : reject(new Error('照片生成失败。'))), 'image/jpeg', 0.94)
      })
    }

    let capturing = false

    async function capture(onCountdown?: (seconds: number) => void) {
      const captureSignal = captureController.signal
      checkAborted(captureSignal)
      if (capturing) throw new Error('正在拍照。')
      capturing = true

      try {
        if (onCountdown) {
          for (const seconds of [3, 2, 1]) {
            checkAborted(captureSignal)
            onCountdown(seconds)
            await waitForCountdownSecond(captureSignal)
          }
        }
        checkAborted(captureSignal)
        const photo = await captureFrame()
        checkAborted(captureSignal)
        return photo
      } finally {
        capturing = false
      }
    }

    return { capture, stop }
  } catch (error) {
    await stop().catch(() => undefined)
    throw error
  }
}
