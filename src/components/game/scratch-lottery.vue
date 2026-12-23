<script setup lang="ts">
import { useEventListener } from '@vueuse/core'
import { onMounted, useTemplateRef } from 'vue'

import { resizeCanvasBuffer } from '@/utils/dom/canvas'

const {
  percentage = 60,
  strokeSize = 16,
  text = '刮开',
} = defineProps<{
  percentage?: number
  strokeSize?: number
  text?: string
}>()

const emits = defineEmits<{ success: [] }>()

const lotteryCanvas = useTemplateRef('lotteryCanvas')

let ctx: CanvasRenderingContext2D | null = null
let completed = false
let cssWidth = 0
let cssHeight = 0
useEventListener(lotteryCanvas, 'touchstart', (e) => {
  e.stopPropagation()
  e.preventDefault()
})

useEventListener(lotteryCanvas, 'touchmove', (e) => {
  e.stopPropagation()
  e.preventDefault()

  if (!lotteryCanvas.value || !ctx) return

  const rect = lotteryCanvas.value.getBoundingClientRect()
  const touch = e.touches[0]
  if (!touch || !rect.width || !rect.height) return
  const x = ((touch.clientX - rect.left) * cssWidth) / rect.width
  const y = ((touch.clientY - rect.top) * cssHeight) / rect.height
  ctx.globalCompositeOperation = 'destination-out'
  ctx.beginPath()
  ctx.arc(x, y, strokeSize, 0, Math.PI * 2, false)
  ctx.fill()
})

useEventListener(lotteryCanvas, 'touchend', (e) => {
  e.stopPropagation()
  e.preventDefault()

  if (!lotteryCanvas.value || !ctx) return

  if (!completed && checkScratchCompletion(lotteryCanvas.value, ctx)) {
    completed = true
    emits('success')
  }
})

function initLottery() {
  if (!lotteryCanvas.value) return

  const size = resizeCanvasBuffer(lotteryCanvas.value)
  ctx = size ? lotteryCanvas.value.getContext('2d', { willReadFrequently: true }) : null
  if (!size || !ctx) return
  cssWidth = size.width
  cssHeight = size.height
  ctx.setTransform(lotteryCanvas.value.width / cssWidth, 0, 0, lotteryCanvas.value.height / cssHeight, 0, 0)
  ctx.clearRect(0, 0, cssWidth, cssHeight)

  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = '#757575'
  ctx.fillRect(0, 0, cssWidth, cssHeight)

  ctx.font = '12px cjd'
  ctx.fillStyle = '#fff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.letterSpacing = '2px'
  ctx.fillText(text, cssWidth / 2, cssHeight / 2)
}

function checkScratchCompletion(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D) {
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const pixels = imageData.data
  let scratchedPixels = 0
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] === 0) {
      scratchedPixels++
    }
  }
  const totalPixels = canvas.width * canvas.height
  const scratchPercent = (scratchedPixels / totalPixels) * 100

  return scratchPercent >= percentage && scratchedPixels > 0
}

const reset = () => {
  completed = false
  initLottery()
}

onMounted(() => {
  initLottery()
})

defineExpose({ reset })
</script>

<template>
  <canvas ref="lotteryCanvas"></canvas>
</template>
