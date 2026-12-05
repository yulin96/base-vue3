import * as api from '@/api'
import { apiSendMqtt } from '@/api/mqtt'

type PublicProjectFailure = Extract<Awaited<ReturnType<typeof api.apiPublicProjects>>, readonly [unknown, null]>[0]
type MqttFailure = Extract<Awaited<ReturnType<typeof apiSendMqtt>>, readonly [unknown, null]>[0]

export function checkErrors(projectFailure: PublicProjectFailure, mqttFailure: MqttFailure) {
  // @ts-expect-error Request failure can be a plain lock object
  const projectError: Error = projectFailure
  // @ts-expect-error Request failure can be a plain lock object
  const mqttError: Error = mqttFailure
  return [projectError, mqttError]
}

export async function checkSuccess() {
  const [error, response] = await api.apiPublicProjects()
  if (response === null) {
    return error
  }
  const id: string | undefined = response.data.items[0]?.projectId
  return id
}
