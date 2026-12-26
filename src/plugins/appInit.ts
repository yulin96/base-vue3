import '@/plugins/setup/buttonEffect'
import { setupButtonHaptic } from '@/plugins/setup/buttonHaptic'
import '@/plugins/setup/clickThrottle'
import '@/plugins/setup/dev'
import '@/plugins/setup/gsap'
import '@/plugins/vant'
import '@/plugins/setup/resetWxFontSize'
import '@vant/touch-emulator'

window.document.documentElement.style.setProperty('--main-color', import.meta.env.VITE_APP_MAIN_COLOR)
setupButtonHaptic()

const title = import.meta.env.VITE_APP_H5_PROJECT_ID?.trim() ? document.title : import.meta.env.VITE_APP_TITLE
if (title) {
  document.title = title + '​'
  document.title = title
}
