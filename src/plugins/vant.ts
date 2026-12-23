import { setDialogDefaultOptions, setToastDefaultOptions } from 'vant'
import 'vant/es/dialog/style'
import 'vant/es/toast/style'

import failIcon from './vant/icon/op_close.svg'
import successIcon from './vant/icon/op_success.svg'
import infoIcon from './vant/icon/promot_info.svg'

setToastDefaultOptions({
  transition: 'center-toast',
  className: 'center_toast',
  teleport: '#app',
  overlay: true,
  overlayClass: 'center_toast_overlay',
  closeOnClickOverlay: true,
})

setToastDefaultOptions('success', { icon: successIcon })
setToastDefaultOptions('fail', { icon: failIcon })
setToastDefaultOptions('text', { icon: infoIcon })

setToastDefaultOptions('loading', {
  duration: 0,
  forbidClick: true,
  closeOnClickOverlay: false,
  loadingType: 'spinner',
})

setDialogDefaultOptions({
  title: '温馨提示',
  theme: 'round-button',
  allowHtml: false,
  teleport: '#app',
  transition: 'popup',
})
