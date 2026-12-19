import { type NativeEventEmitter } from 'react-native'
import { getListDetail as getBoard } from '@/core/leaderboard'
import { getListDetail as getPlaylist } from '@/core/songlist'
import { playOnlineList } from '@/core/list'
import { getHomeRecommendations, recommendationSources } from '@/core/recommendations'
import { CarPlayModule, type RecommendationRow, type RecommendationSection } from '@/utils/nativeModules/carplay'
import txDailyRec from '@/utils/musicSdk/tx/dailyRec'
import kgDailyRec from '@/utils/musicSdk/kg/dailyRec'

type Source = typeof recommendationSources[number]
type Song = LX.Music.MusicInfoOnline
type Collection = {
  listId: string
  load: (page: number) => Promise<{ list: Song[], total?: number, limit?: number }>
}
type BrowseEvent = { action: RecommendationRow['action'], id: string, pageId: string }
type Detail = { pageId: string, collection: Collection, songs: Song[], page: number, loading: boolean }

const withTimeout = async<T>(request: Promise<T>) => {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([request, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('加载超时')), 15000)
    })])
  } finally {
    clearTimeout(timer)
  }
}

export const initCarPlayRecommendations = (emitter: NativeEventEmitter) => {
  const carPlay = CarPlayModule!
  let source: Source = recommendationSources[0]
  let homeRequest = 0
  let detail: Detail | null = null
  const collections = new Map<string, Collection>()

  const renderHome = async(refresh = false) => {
    const request = ++homeRequest
    const { id, name } = source
    collections.clear()
    const shortcuts: RecommendationRow[] = [
      { name, detail: '切换平台', symbol: 'arrow.left.arrow.right', action: 'open', id: 'sources' },
    ]
    if (id === 'tx' || id === 'kg') {
      const daily: Collection = id === 'tx'
        ? { listId: 'tx_daily_rec_radar', load: async() => ({ list: (await txDailyRec.getRadarRecommend()).list }) }
        : { listId: 'kg_daily_rec_recommend', load: async() => ({ list: await kgDailyRec.getRecommendSongs() }) }
      collections.set(daily.listId, daily)
      shortcuts.push({ name: '每日推荐', detail: id === 'tx' ? '雷达推荐' : '酷狗音乐', symbol: 'calendar', action: 'open', id: daily.listId })
    }
    const sections: RecommendationSection[] = [{ rows: shortcuts }]
    carPlay.updateRecommendationPage('', [...sections, { rows: [{ name: '正在加载…' }] }])
    const home = await withTimeout(getHomeRecommendations(id, refresh)).catch(() => null)
    if (request !== homeRequest) return

    if (home?.boards.length) {
      const rows = home.boards.map((board): RecommendationRow => {
        const listId = `board__${board.id}`
        collections.set(listId, { listId, load: async page => getBoard(board.id, page) })
        return { name: board.name, symbol: 'chart.bar.fill', action: 'open', id: listId }
      })
      sections.push({ title: '排行榜', rows })
    }
    if (home?.playlists.length) {
      const rows = home.playlists.map((playlist): RecommendationRow => {
        const listId = `${id}__${playlist.id}`
        collections.set(listId, { listId, load: async page => getPlaylist(playlist.id, id, page) })
        return { name: playlist.name, detail: playlist.author || '', symbol: 'music.note.list', action: 'open', id: listId }
      })
      sections.push({ title: '推荐歌单', rows })
    }
    sections.push({ rows: [{
      name: sections.length === 1 ? '暂无推荐，点按重试' : '刷新推荐',
      action: 'refresh', symbol: 'arrow.clockwise',
    }] })
    carPlay.updateRecommendationPage('', sections)
  }

  const loadPage = async(current: Detail) => {
    if (current.loading) return
    current.loading = true
    const show = (footer?: RecommendationRow) => {
      const rows = current.songs.map((song): RecommendationRow => ({
        id: song.id, name: song.name, detail: song.singer || '', action: 'play',
      }))
      if (footer) rows.push(footer)
      carPlay.updateRecommendationPage(current.pageId, [{ rows }])
    }
    show({ name: '正在加载…' })
    try {
      const { list, total, limit } = await withTimeout(current.collection.load(current.page + 1))
      if (detail !== current) return
      if (!list.length) {
        show({ name: '暂无歌曲，点按重试', action: 'retry' })
        return
      }
      const ids = new Set(current.songs.map(song => song.id))
      current.songs.push(...list.filter(song => !ids.has(song.id)))
      current.page++
      show(total && limit && current.page * limit < total
        ? { name: '加载更多歌曲', action: 'more', symbol: 'plus.circle' }
        : undefined)
    } catch {
      if (detail === current) show({ name: '加载失败，点按重试', action: 'retry', symbol: 'arrow.clockwise' })
    } finally {
      current.loading = false
    }
  }

  const browse = async({ action, id, pageId }: BrowseEvent) => {
    switch (action) {
      case 'open': {
        detail = null
        if (id === 'sources') {
          carPlay.updateRecommendationPage(pageId, [{ rows: recommendationSources.map(item => ({
            name: item.name, action: 'select', id: item.id,
            symbol: source.id === item.id ? 'checkmark.circle.fill' : 'circle',
          })) }])
          return
        }
        const collection = collections.get(id)
        if (!collection) {
          carPlay.updateRecommendationPage(pageId, [{ rows: [{ name: '推荐已更新，请返回重新选择' }] }])
          return
        }
        detail = { pageId, collection, songs: [], page: 0, loading: false }
        return loadPage(detail)
      }
      case 'select':
        source = recommendationSources.find(item => item.id === id) ?? source
        return renderHome()
      case 'refresh':
        return renderHome(true)
      case 'more':
      case 'retry':
        if (detail?.pageId === pageId) await loadPage(detail)
        return
      case 'play': {
        if (detail?.pageId !== pageId) return
        const index = detail.songs.findIndex(song => song.id === id)
        if (index < 0) return
        await playOnlineList(detail.collection.listId, detail.songs, index)
        carPlay.showNowPlayingTab()
      }
    }
  }

  emitter.addListener('onCarPlayBrowse', (event: BrowseEvent) => {
    void browse(event).catch(err => console.warn('[CarPlay] Browse failed', err))
  })
  const connect = () => {
    void renderHome().catch(err => console.warn('[CarPlay] Recommendations failed', err))
  }
  emitter.addListener('onCarPlayWake', connect)
  void carPlay.isCarPlayConnected().then(connected => {
    if (connected && !homeRequest) connect()
  }).catch(err => console.warn('[CarPlay] Connection check failed', err))
}
