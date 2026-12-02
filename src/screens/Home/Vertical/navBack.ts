import type { NAV_ID_Type } from '@/config/constant'
import { setNavActiveId } from '@/core/common'

const ROOTS = new Set<NAV_ID_Type>(['nav_recommend', 'nav_search', 'nav_love', 'nav_setting'])

const PARENT: Partial<Record<NAV_ID_Type, NAV_ID_Type>> = {
  nav_top: 'nav_recommend',
  nav_daily_rec: 'nav_recommend',
  nav_tx_daily_rec: 'nav_recommend',
  nav_kg_daily_rec: 'nav_recommend',
  nav_play_history: 'nav_love',
  nav_tx_playlist: 'nav_songlist',
  nav_kg_playlist: 'nav_songlist',
  nav_my_playlist: 'nav_songlist',
  nav_webdav: 'nav_setting',
  nav_local_download: 'nav_love',
}

let openedFrom: NAV_ID_Type | null = null

export const isRootTab = (id: NAV_ID_Type) => ROOTS.has(id)

export const clearNavOrigin = () => {
  openedFrom = null
}

export const openFromTab = (id: NAV_ID_Type, from: NAV_ID_Type) => {
  openedFrom = from
  setNavActiveId(id)
}

export const goBackFromChild = (id: NAV_ID_Type) => {
  const target = openedFrom ?? PARENT[id] ?? 'nav_recommend'
  openedFrom = null
  setNavActiveId(target)
}
