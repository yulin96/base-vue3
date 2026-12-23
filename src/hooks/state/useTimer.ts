import { useCountdown } from '@vueuse/core'
import { computed, onDeactivated } from 'vue'

/** 验证码发送成功后调用 startTimer，倒计时期间忽略重复启动。 */
export function useTimer(seconds = 60) {
  if (!Number.isInteger(seconds) || seconds <= 0) {
    throw new RangeError('验证码倒计时必须为正整数秒')
  }

  const { remaining: currentTime, isActive: sending, start, stop: stopTimer } = useCountdown(seconds)
  const timerText = computed(() => (sending.value ? `${currentTime.value}秒` : '获取验证码'))

  function startTimer() {
    if (!sending.value) start()
  }

  onDeactivated(stopTimer)
  return { sending, timerText, currentTime, startTimer, stopTimer }
}
