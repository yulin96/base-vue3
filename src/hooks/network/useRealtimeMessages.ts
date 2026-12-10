import { onActivated, onBeforeUnmount, onDeactivated, onMounted, readonly, ref } from 'vue'

import { realtimeUrl, type RealtimeMessage } from '@/api/realtime'

type RealtimeStatus = 'connecting' | 'connected' | 'reconnecting' | 'closed'

type RealtimeOptions = {
  onMessage?: (message: RealtimeMessage) => void
}

function readMessage(event: MessageEvent<string>): RealtimeMessage | undefined {
  try {
    const data: unknown = JSON.parse(event.data)
    if (data && typeof data === 'object' && 'type' in data && typeof data.type === 'string' && 'payload' in data) {
      return { type: data.type, payload: data.payload }
    }
  } catch {
    // 忽略无法解析的事件。
  }
}

export function useRealtimeMessages(options: RealtimeOptions = {}) {
  const status = ref<RealtimeStatus>('closed')
  let source: EventSource | undefined

  function connect() {
    const endpoint = realtimeUrl('events')
    if (source || !endpoint) return
    const url = new URL(endpoint, location.href)
    const stream = new EventSource(url)
    source = stream
    status.value = 'connecting'

    stream.onopen = () => {
      if (source === stream) status.value = 'connected'
    }
    stream.onerror = () => {
      if (source === stream) status.value = stream.readyState === EventSource.CLOSED ? 'closed' : 'reconnecting'
    }
    stream.onmessage = (event) => {
      if (source !== stream) return
      const message = readMessage(event)
      if (message) options.onMessage?.(message)
    }
  }

  function disconnect() {
    source?.close()
    source = undefined
    status.value = 'closed'
  }

  onMounted(connect)
  onActivated(connect)
  onDeactivated(disconnect)
  onBeforeUnmount(disconnect)

  return { status: readonly(status) }
}
