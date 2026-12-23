<script setup lang="ts">
import { randomInt } from 'es-toolkit'
import gsap from 'gsap'
import {
  createVNode,
  nextTick,
  onBeforeUnmount,
  render,
  toRaw,
  watch,
  type ComponentPublicInstance,
  type CSSProperties,
} from 'vue'

import { sleep } from '@/utils/common'
import { sampleEffectValue } from '@/utils/random'

import BarrageCard from './barrage-card.vue'
import type { TBarrage } from './barrage.types'

const {
  row = 6,
  space = 3,
  speed = [120, 80, 100, 90, 110],
} = defineProps<{ row?: number; space?: number | [number, number]; speed?: number | number[] }>()

const barrageList = defineModel<TBarrage[]>('barrageList', { required: true })
let conveyorList: TBarrage[] = []
let disposed = false
let started = false

const activeTasks = new Set<gsap.core.Tween>()
const cardMountNodes = new Set<HTMLDivElement>()
const cardBoxMap = new Map<number, HTMLElement>()
const cardContentMap = new Map<number, Set<HTMLElement>>()
const idleRows = new Map<number, number>()

const setCardBox = (id: number, el: Element | ComponentPublicInstance | null) => {
  if (el instanceof HTMLElement) cardBoxMap.set(id, el)
  else cardBoxMap.delete(id)
}

const addCard = (barrage: TBarrage) => {
  if (disposed) return
  barrageList.value.push(barrage)
  conveyorList.push({ ...barrage, pin: true })
}

const deleteCard = (id: number) => {
  if (disposed) return
  barrageList.value = (barrageList.value || []).filter((i) => i.id != id)
  conveyorList = (conveyorList || []).filter((i) => i.id != id)

  const cardNodes = cardContentMap.get(id)
  if (cardNodes?.size) gsap.to([...cardNodes], { opacity: 1, scale: 0 })
}

const vw1 = innerWidth / 100

const createCard = async (id: number, gap: number) => {
  if (disposed) return
  idleRows.delete(id)
  const el = cardBoxMap.get(id)
  if (!el) return console.error('card box is null')

  if (!conveyorList.length) {
    conveyorList = [...toRaw(barrageList.value)]
  }

  const card = conveyorList.pop()
  if (!card) {
    idleRows.set(id, gap)
    return
  }

  const div = document.createElement('div')
  div.classList.add(`card-item-${card.id}`)
  const marginGap = vw1 * gap

  const height = 60
  Object.assign(div.style, {
    height: `${height}%`,
    left: el.clientWidth + marginGap + 'px',
    willChange: 'transform, opacity',
    top: randomInt(5, 100 - height - 5) + '%',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'absolute',
  } satisfies CSSProperties)

  const div2 = document.createElement('div')
  div2.style.height = '100%'
  cardMountNodes.add(div2)
  const cardNodes = cardContentMap.get(card.id) ?? new Set<HTMLElement>()
  cardNodes.add(div2)
  cardContentMap.set(card.id, cardNodes)
  div.appendChild(div2)

  const vNode = createVNode(BarrageCard, { barrage: card })
  render(vNode, div2)
  el.appendChild(div)

  await nextTick()
  await sleep(100)
  if (disposed) return
  const dom = vNode.el as HTMLElement
  const { width, right } = dom.getBoundingClientRect()

  const _speed = typeof speed === 'number' ? speed : speed[id - 1] || speed[0]!
  const duration = right / ((_speed * vw1) / 10)

  let isCreated = false
  const triggerDistance = width + marginGap
  const triggerTime = (triggerDistance / right) * duration

  const nextCardTimer = gsap.delayedCall(triggerTime, () => {
    if (isCreated) return
    isCreated = true
    createCard(id, sampleEffectValue(space))
  })
  activeTasks.add(nextCardTimer)

  const moveTween = gsap.to(div, {
    x: -right,
    duration: duration,
    ease: 'none',
    z: 0,
    onComplete() {
      activeTasks.delete(moveTween)
      nextCardTimer.kill()
      activeTasks.delete(nextCardTimer)
      render(null, div2)
      cardMountNodes.delete(div2)
      cardNodes.delete(div2)
      if (!cardNodes.size) cardContentMap.delete(card.id)
      div.remove()
    },
  })
  activeTasks.add(moveTween)
}

watch(
  () => barrageList.value.length,
  () => {
    if (!started || disposed || !barrageList.value.length) return
    idleRows.forEach((gap, id) => {
      createCard(id, gap)
    })
  },
)

const start = () => {
  if (started || disposed) return
  started = true
  for (let index = 1; index <= row; index++) {
    createCard(index, (index - 1) * 2)
  }
}

const stop = () => {
  disposed = true
  activeTasks.forEach((task) => task.kill())
  activeTasks.clear()

  cardMountNodes.forEach((mountNode) => {
    render(null, mountNode)
    mountNode.parentElement?.remove()
  })
  cardMountNodes.clear()
  cardBoxMap.clear()
  cardContentMap.clear()
  idleRows.clear()
}

onBeforeUnmount(() => {
  stop()
})

defineExpose({ deleteCard, addCard, start, stop })
</script>

<template>
  <div
    v-for="item in row"
    :key="item"
    :ref="(el) => setCardBox(item, el)"
    :style="{ height: `${100 / row}%` }"
    :class="`relative center w-full`"
  ></div>
</template>
