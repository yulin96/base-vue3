import * as api from '@/api'

type PublicProjectFailure = Extract<Awaited<ReturnType<typeof api.apiPublicProjects>>, readonly [unknown, null]>[0]
type RealtimeFailure = Extract<Awaited<ReturnType<typeof api.apiSendRealtimeMessage>>, readonly [unknown, null]>[0]

export function checkErrors(projectFailure: PublicProjectFailure, realtimeFailure: RealtimeFailure) {
  // @ts-expect-error Request failure can be a plain lock object
  const projectError: Error = projectFailure
  // @ts-expect-error Promise rejection does not have to be an Error
  const realtimeError: Error = realtimeFailure
  return [projectError, realtimeError]
}

export async function checkSuccess() {
  const [error, response] = await api.apiPublicProjects()
  if (response === null) {
    return error
  }
  const id: string | undefined = response.data.items[0]?.projectId
  return id
}
