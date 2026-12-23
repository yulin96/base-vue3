<script setup lang="ts">
import { ref } from 'vue'
import { toast } from 'vue-sonner'

const { maxLength = 4 } = defineProps<{ maxLength?: number }>()
const emits = defineEmits<{
  next: [type: 'password' | 'stamp', content: string]
}>()

const showKeyboard = ref(false)
const password = ref('')

const submitPassword = () => {
  if (!password.value) return toast.warning('请输入密码')
  if (password.value.length < maxLength) return toast.warning('请输入完整的密码')
  emits('next', 'password', password.value)
  showKeyboard.value = false
}

const sealTouches = new Set<{ x: number; y: number }>()
const touchstart = (e: TouchEvent) => {
  e.preventDefault()
  for (const touch of e.changedTouches) {
    sealTouches.add({ x: touch.clientX, y: touch.clientY })
  }

  if (sealTouches.size >= 5) {
    emits('next', 'stamp', JSON.stringify([...sealTouches].slice(0, 5)))
    sealTouches.clear()
  }
}

const touchend = (e: TouchEvent) => {
  e.preventDefault()
  sealTouches.clear()
}
</script>

<template>
  <div class="absolute inset-0 z-20">
    <div class="absolute inset-0 z-10" @touchstart="touchstart" @touchend="touchend" @touchcancel="touchend"></div>
    <div class="absolute top-0 left-0 z-20 size-120" @click.stop="showKeyboard = true"></div>

    <teleport to="body">
      <van-popup v-model:show="showKeyboard" position="bottom" class="bg-[#f2f3f5]!" @closed="password = ''">
        <van-password-input
          class="mx-12 pt-50 pb-520 [&_li]:rounded-8"
          :value="password"
          :length="maxLength"
          :gutter="6"
          :focused="true"
        />
        <van-number-keyboard
          v-model="password"
          :maxlength="maxLength"
          :show="true"
          theme="custom"
          close-button-text="完成"
          extra-key="."
          :hide-on-click-outside="false"
          @close="submitPassword"
        />
      </van-popup>
    </teleport>
  </div>
</template>
