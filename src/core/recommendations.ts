import { getBoardsList } from '@/core/leaderboard'
import { getList, getSortList } from '@/core/songlist'

export const recommendationSources = [
  { id: 'tx', name: '企鹅音乐' },
  { id: 'wy', name: '网易音乐' },
  { id: 'kg', name: '酷狗音乐' },
  { id: 'kw', name: '酷我音乐' },
] as const

// 手机和 CarPlay 共用首页的排序、数量与数据缓存。
export const getHomeRecommendations = async(source: LX.OnlineSource, refresh = false) => {
  const sortId = String(getSortList(source)?.[0]?.id ?? '')
  const [boards, playlists] = await Promise.all([
    getBoardsList(source).catch(() => []),
    getList(source, '', sortId, 1, refresh).catch(() => null),
  ])
  return { boards: boards.slice(0, 4), playlists: (playlists?.list ?? []).slice(0, 12) }
}
