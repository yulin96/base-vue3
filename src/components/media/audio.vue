<script setup lang="ts">
import { useEventListener, useToggle } from '@vueuse/core'
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'

const {
  playIcon = 'https://oss.eventnet.cn/H5/zz/public/svg/music/music_play.svg',
  pausedIcon = 'https://oss.eventnet.cn/H5/zz/public/svg/music/music_pause.svg',
  position = 'top-right',
  invert = true,
} = defineProps<{
  src: string
  playIcon?: string
  pausedIcon?: string
  position?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left'
  invert?: boolean
}>()

const audioRef = useTemplateRef('audioRef')
const playIconRef = useTemplateRef('playIconRef')

const [isPlay, toggleIsPlay] = useToggle(false)

const togglePlayStatus = () => {
  if (!audioRef.value) {
    return console.info('audio is not ready!')
  }

  stopAutoplayListeners()
  if (audioRef.value.paused) {
    audioRef.value.play().catch((err) => {
      console.info('播放失败:', err)
    })
  } else {
    audioRef.value.pause()
  }
}

const clickPlay = (ele: MouseEvent | TouchEvent) => {
  if (!audioRef.value) {
    return console.info('audio is not ready!')
  }

  if (ele.target !== playIconRef.value && audioRef.value.paused) {
    audioRef.value.play().catch((err) => {
      console.info('播放失败:', err)
    })
  }
}

const cleanupClick = useEventListener(document, 'click', clickPlay, { once: true })
const cleanupTouchend = useEventListener(document, 'touchend', clickPlay, { once: true })

let weixinJSBridgeListener: (() => void) | null = null

onMounted(() => {
  weixinJSBridgeListener = () => {
    audioRef.value
      ?.play()
      .then(stopAutoplayListeners)
      .catch((err) => {
        console.info('微信环境下自动播放失败:', err)
      })
  }

  document.addEventListener('WeixinJSBridgeReady', weixinJSBridgeListener, { once: true })

  if (audioRef.value) registerMediaSession(audioRef.value)
})

function stopAutoplayListeners() {
  // 清理微信 JSBridge 事件监听器
  if (weixinJSBridgeListener) {
    document.removeEventListener('WeixinJSBridgeReady', weixinJSBridgeListener)
    weixinJSBridgeListener = null
  }

  // 确保清理 click 和 touchend 事件监听器
  cleanupClick()
  cleanupTouchend()
}

onBeforeUnmount(() => {
  stopAutoplayListeners()

  // 清理 MediaSession
  unregisterMediaSession()

  // 停止音频播放
  if (audioRef.value) {
    audioRef.value.pause()
    audioRef.value.src = ''
  }
})

function registerMediaSession(dom: HTMLAudioElement) {
  if (navigator.mediaSession && typeof MediaMetadata !== 'undefined') {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: import.meta.env.VITE_APP_SHARE_TITLE || import.meta.env.VITE_APP_TITLE,
      artist: import.meta.env.VITE_APP_SHARE_DESC,
      album: import.meta.env.VITE_APP_SHARE_TITLE || import.meta.env.VITE_APP_TITLE,
      artwork: [
        {
          src: import.meta.env.VITE_APP_SHARE_IMGURL || 'https://oss.eventnet.cn/H5/zz/public/favicon.png',
        },
      ],
    })
    navigator.mediaSession.setActionHandler('play', () => {
      dom.play().catch(() => {})
    })
    navigator.mediaSession.setActionHandler('pause', function () {
      dom.pause()
    })
  }
}

function unregisterMediaSession() {
  if (navigator.mediaSession && typeof MediaMetadata !== 'undefined') {
    navigator.mediaSession.metadata = null
    navigator.mediaSession.setActionHandler('play', null)
    navigator.mediaSession.setActionHandler('pause', null)
  }
}
</script>

<template>
  <teleport to="body">
    <div
      class="fixed z-2001 rounded-[50%] border-4 border-[#fff] p-4"
      :class="{
        'top-50 right-50': position === 'top-right',
        'top-50 left-50': position === 'top-left',
        'right-50 bottom-50': position === 'bottom-right',
        'bottom-50 left-50': position === 'bottom-left',
        invert: invert,
      }"
    >
      <audio
        ref="audioRef"
        class="hidden"
        :src="src"
        loop
        autoplay
        @play="toggleIsPlay(true)"
        @pause="toggleIsPlay(false)"
      ></audio>
      <img
        ref="playIconRef"
        class="size-40 animate-spin-slow cursor-pointer"
        :class="{
          'animation-running': isPlay,
          'animation-paused': !isPlay,
        }"
        :src="isPlay ? playIcon : pausedIcon"
        :alt="isPlay ? '正在播放' : '已暂停'"
        @click="togglePlayStatus"
      />
    </div>
  </teleport>
</template>

<style scoped>
.animation-running {
  animation-play-state: running;
}
.animation-paused {
  animation-play-state: paused;
}
</style>
