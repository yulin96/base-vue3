if (new URLSearchParams(location.search).has('dev')) {
  const initConsole = () => {
    if (window.VConsole) new window.VConsole()
    else console.warn('调试工具加载失败')
  }

  if (window.VConsole) {
    initConsole()
  } else {
    const script = document.createElement('script')
    script.src = 'https://oss.eventnet.cn/H5/zz/public/vConsole.js'
    script.onload = initConsole
    script.onerror = () => {
      script.remove()
      console.warn('调试工具加载失败')
    }
    document.head.appendChild(script)
  }
}
