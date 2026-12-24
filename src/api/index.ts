import type { ResData } from '@/api/types'
import { services } from '@/config/services'
import { useLockRequest } from '@/hooks/network/useLockRequest'

export {
  apiH5Share,
  apiIpInfo,
  apiProjectStats,
  apiProjectSwitch,
  apiProjectSwitches,
  apiPublicProjects,
  apiRecordStat,
} from './mm'
export type {
  TH5Share,
  TIpInfo,
  TProjectStats,
  TProjectSwitch,
  TPublicProjects,
  TStatRecord,
  TStatRecordInput,
} from './mm'
export { apiSendRealtimeMessage } from './realtime'
export type { RealtimeMessage, RealtimeMessageInput } from './realtime'

const { get: getMenus } = useLockRequest()
type MenuData = {
  title: string
  status: number
  url: string
  remark: string
}

export const apiMenus = async (title: string, url = services.menus.url): Promise<[boolean, MenuData | null]> => {
  try {
    const response = await getMenus<ResData<MenuData>>(url, { title })
    return [response.data?.status == 1, response.data ?? null]
  } catch {
    return [false, null]
  }
}
