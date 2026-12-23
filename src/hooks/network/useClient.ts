import { useDocumentVisibility } from '@vueuse/core'
import { nanoid } from 'nanoid'
import { effectScope, onBeforeUnmount, readonly, ref, shallowRef, watch, type EffectScope } from 'vue'

import { services } from '@/config/services'

type ROPEventCallback<TArgs extends unknown[] = unknown[]> = (...args: TArgs) => void

// ROP客户端类型定义
interface ROPClient {
  On: <TArgs extends unknown[]>(event: string, callback: ROPEventCallback<TArgs>) => void
  Off?: <TArgs extends unknown[]>(event: string, callback: ROPEventCallback<TArgs>) => void
  Enter: (pub: string, sub: string, suid: string, boolean: boolean) => void
  Subscribe: (topic: string) => void
  Publish: (topic: string, message: string) => void
}

// 为ROP全局对象定义类型
declare global {
  interface Window {
    ROP?: ROPClient
  }
}

const ROP_SCRIPT_MARKER = 'data-rop-client-script'
const ROP_SCRIPT_STATE = 'data-rop-client-state'
const ROP_SCRIPT_TIMEOUT = 15000
let ropScriptLoadingPromise: Promise<void> | null = null

function ensureRopScript(scriptUrl: string): Promise<void> {
  if (window.ROP) return Promise.resolve()

  if (!ropScriptLoadingPromise) {
    ropScriptLoadingPromise = new Promise<void>((resolve, reject) => {
      let ropScript = document.querySelector<HTMLScriptElement>(`script[${ROP_SCRIPT_MARKER}="true"]`)
      let shouldAppendScript = false

      if (ropScript && ropScript.getAttribute(ROP_SCRIPT_STATE) !== 'loading') {
        ropScript.remove()
        ropScript = null
      }

      if (!ropScript) {
        ropScript = document.createElement('script')
        ropScript.src = scriptUrl
        ropScript.type = 'text/javascript'
        ropScript.setAttribute(ROP_SCRIPT_MARKER, 'true')
        ropScript.setAttribute(ROP_SCRIPT_STATE, 'loading')
        shouldAppendScript = true
      }

      const targetScript = ropScript
      const timeoutId = window.setTimeout(() => {
        cleanup()
        targetScript.remove()
        reject(new Error('ROP客户端脚本加载超时'))
      }, ROP_SCRIPT_TIMEOUT)

      const cleanup = () => {
        clearTimeout(timeoutId)
        targetScript.removeEventListener('load', handleLoad)
        targetScript.removeEventListener('error', handleError)
      }

      const handleLoad = () => {
        cleanup()
        if (!window.ROP) {
          targetScript.remove()
          reject(new Error('ROP客户端脚本已加载，但客户端未注册'))
          return
        }

        targetScript.setAttribute(ROP_SCRIPT_STATE, 'loaded')
        resolve()
      }

      const handleError = () => {
        cleanup()
        targetScript.remove()
        reject(new Error('ROP客户端脚本加载失败'))
      }

      targetScript.addEventListener('load', handleLoad, { once: true })
      targetScript.addEventListener('error', handleError, { once: true })
      if (shouldAppendScript) document.head.appendChild(targetScript)
    }).catch((error) => {
      ropScriptLoadingPromise = null
      throw error
    })
  }

  return ropScriptLoadingPromise
}

// 连接状态类型
export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting' | 'error'

// 配置选项接口
export interface UseClientOptions {
  retryDelay?: number
  maxRetries?: number
  scriptUrl?: string
  autoReconnectOnVisibility?: boolean
}

/**
 * ROP客户端连接钩子
 * @param subScribes 订阅的主题，可以是字符串或字符串数组
 * @param pub 发布频道
 * @param sub 订阅频道
 * @param options 配置选项
 * @returns 包含接收数据、连接状态和控制方法的响应式引用
 */
export const useClient = <T = unknown>(
  subScribes: Array<string> | string,
  pub?: string,
  sub?: string,
  options: UseClientOptions = {},
  onMessage?: (message: T) => void,
) => {
  const {
    retryDelay = 1200,
    maxRetries = 100,
    scriptUrl = services.mqtt.scriptUrl,
    autoReconnectOnVisibility = true,
  } = options

  const topics = (Array.isArray(subScribes) ? subScribes : [subScribes]).map((topic) => topic.trim())
  const data = shallowRef<T>()
  const connectionStatus = ref<ConnectionStatus>('disconnected')
  const retryCount = ref(0)
  const removeEventCallbacks: Array<() => void> = []
  let handlersRegistered = false
  let destroyed = false
  let connectionAttempt = 0

  // 定时器引用，用于清理
  let retryTimer: number | undefined
  let visibilityWatcher: EffectScope | null = null

  // 生成唯一会话ID
  const generateSessionId = () => `suid_${nanoid()}`

  // 清理定时器
  const clearRetryTimer = () => {
    if (retryTimer !== undefined) {
      clearTimeout(retryTimer)
      retryTimer = undefined
    }
  }

  const addEventHandler = <TArgs extends unknown[]>(
    ROP: ROPClient,
    event: string,
    callback: ROPEventCallback<TArgs>,
  ) => {
    let listening = true
    const handler: ROPEventCallback<TArgs> = (...args) => {
      if (!listening || destroyed) return
      callback(...args)
    }
    ROP.On(event, handler)
    removeEventCallbacks.push(() => {
      listening = false
      ROP.Off?.(event, handler)
    })
  }

  const removeEventHandlers = () => {
    removeEventCallbacks.forEach((removeEvent) => removeEvent())
    removeEventCallbacks.length = 0
  }

  // 延迟重连
  const scheduleRetry = () => {
    if (destroyed) return
    if (retryTimer !== undefined) {
      connectionStatus.value = 'reconnecting'
      return
    }

    if (retryCount.value >= maxRetries) {
      console.error(`连接失败，已达到最大重试次数: ${maxRetries}`)
      connectionStatus.value = 'error'
      return
    }

    connectionStatus.value = 'reconnecting'
    retryCount.value++

    retryTimer = window.setTimeout(() => {
      retryTimer = undefined
      connect()
    }, retryDelay)
  }

  // 连接函数
  const linkROP = () => {
    if (destroyed) return

    if (!window.ROP) {
      console.error('ROP 客户端未就绪')
      scheduleRetry()
      return
    }

    try {
      connectionStatus.value = 'connecting'

      // 进入频道
      window.ROP.Enter(pub?.trim() || services.mqtt.pub, sub?.trim() || services.mqtt.sub, generateSessionId(), true)
    } catch (error) {
      console.error('连接失败:', error)
      scheduleRetry()
    }
  }

  // 事件处理函数注册
  const setupEventHandlers = () => {
    if (!window.ROP || handlersRegistered) return
    handlersRegistered = true
    const ROP = window.ROP

    addEventHandler(ROP, 'enter_suc', () => {
      console.log('连接成功')
      connectionStatus.value = 'connected'
      retryCount.value = 0
      clearRetryTimer()

      topics.forEach((topic) => ROP.Subscribe(topic))
    })

    addEventHandler(ROP, 'reconnect', () => {
      console.log('重连中')
      connectionStatus.value = 'reconnecting'
    })

    addEventHandler(ROP, 'offline', (err: string) => {
      console.error('离线状态:', err)
      connectionStatus.value = 'disconnected'
      scheduleRetry()
    })

    addEventHandler(ROP, 'enter_fail', (err: string) => {
      console.error('登录失败:', err)
      connectionStatus.value = 'error'
      scheduleRetry()
    })

    addEventHandler(ROP, 'publish_data', (message: unknown, topic: string) => {
      // 只处理订阅的主题消息
      if (topics.includes(topic)) {
        try {
          // 尝试解析JSON，如果失败则直接使用原始消息
          let parsedMessage: unknown
          if (typeof message === 'string') {
            try {
              parsedMessage = JSON.parse(message) as unknown
            } catch {
              parsedMessage = message
            }
          } else {
            parsedMessage = message
          }

          // 数据类型检查和设置
          if (parsedMessage !== null && parsedMessage !== undefined) {
            data.value = parsedMessage as T
            onMessage?.(parsedMessage as T)
          }
        } catch (error) {
          console.error('消息处理失败:', error)
        }
      }
    })

    addEventHandler(ROP, 'losed', () => {
      console.error('连接已断开')
      connectionStatus.value = 'disconnected'
      scheduleRetry()
    })
  }

  const setupVisibilityWatcher = () => {
    if (autoReconnectOnVisibility && !visibilityWatcher) {
      visibilityWatcher = effectScope()
      visibilityWatcher.run(() => {
        const visibility = useDocumentVisibility()
        watch(visibility, (newVisibility) => {
          if (newVisibility === 'visible' && connectionStatus.value !== 'connected') {
            reconnect()
          }
        })
      })
    }
  }

  const connect = () => {
    if (destroyed) return

    const attempt = ++connectionAttempt
    void ensureRopScript(scriptUrl)
      .then(() => {
        if (attempt !== connectionAttempt) return
        setupEventHandlers()
        setupVisibilityWatcher()
        linkROP()
      })
      .catch((error) => {
        if (attempt !== connectionAttempt) return
        console.error('ROP客户端脚本加载失败', error)
        scheduleRetry()
      })
  }

  // 手动重连方法
  const reconnect = () => {
    if (destroyed) return
    retryCount.value = 0
    clearRetryTimer()
    connect()
  }

  // 清理资源
  const cleanup = () => {
    connectionAttempt++
    connectionStatus.value = 'disconnected'
    clearRetryTimer()
    if (visibilityWatcher) {
      visibilityWatcher.stop()
      visibilityWatcher = null
    }
    removeEventHandlers()
    handlersRegistered = false
  }

  const destroy = () => {
    destroyed = true
    cleanup()
  }

  // 组件卸载时清理
  onBeforeUnmount(destroy)

  connect()

  return {
    data: readonly(data),
    connectionStatus: readonly(connectionStatus),
    reconnect,
    cleanup,
  }
}
