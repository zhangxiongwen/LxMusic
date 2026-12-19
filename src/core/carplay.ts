import { AppState, type AppStateStatus, NativeEventEmitter, Platform } from 'react-native'

import { LIST_IDS } from '@/config/constant'
import { getListMusics } from '@/core/list'
import { playList, playPlayMusicInfo } from '@/core/player/player'
import { getDuration, getPosition, isEmpty } from '@/plugins/player'
import { CARPLAY_LIST_KEYS, CarPlayModule, type CarPlayListItem } from '@/utils/nativeModules/carplay'
import { getPlayHistory } from '@/utils/data'
import { initCarPlayRecommendations } from '@/core/carplayRecommendations'

let inited = false
let syncTimer: ReturnType<typeof setTimeout> | null = null

const mapMusicToCarPlayItem = (music: { id: string, name: string, singer: string }): CarPlayListItem => ({
  id: music.id,
  name: music.name,
  singer: music.singer,
})

export const syncAllListsToCarPlay = async() => {
  const carPlay = CarPlayModule
  if (Platform.OS !== 'ios' || carPlay == null || !(await carPlay.isCarPlayConnected())) return

  // Each tab can render as soon as its own data is available.
  await Promise.all([
    getListMusics(LIST_IDS.LOVE).then(list => carPlay.updateLoveList(list.map(mapMusicToCarPlayItem))),
    getListMusics(LIST_IDS.DEFAULT).then(list => carPlay.updateDefaultList(list.map(mapMusicToCarPlayItem))),
    getPlayHistory().then(history => carPlay.updateHistoryList(
      history.map(entry => mapMusicToCarPlayItem(entry.musicInfo))
    )),
  ])
}

const refreshFromCarPlay = () => {
  if (syncTimer != null) clearTimeout(syncTimer)
  syncTimer = null
  void syncAllListsToCarPlay().catch(err => console.warn('[CarPlay] List sync failed', err))
}

const scheduleSyncAllListsToCarPlay = () => {
  if (syncTimer != null) clearTimeout(syncTimer)
  syncTimer = setTimeout(refreshFromCarPlay, 400)
}

/** @deprecated 使用 syncAllListsToCarPlay */
export const syncLoveListToCarPlay = syncAllListsToCarPlay

const playCarPlayItem = async(listKey: string, index: number, musicId: string) => {
  if (Number.isNaN(index) || index < 0) return

  switch (listKey) {
    case CARPLAY_LIST_KEYS.love:
      await playList(LIST_IDS.LOVE, index)
      break
    case CARPLAY_LIST_KEYS.default:
      await playList(LIST_IDS.DEFAULT, index)
      break
    case CARPLAY_LIST_KEYS.history: {
      const history = await getPlayHistory()
      const item = history[index]?.musicInfo.id === musicId
        ? history[index]
        : history.find(entry => entry.musicInfo.id === musicId)
      if (!item) return
      await playPlayMusicInfo({ listId: item.listId ?? 'play_history', musicInfo: item.musicInfo, isTempPlay: false })
      break
    }
    default:
      return
  }

  CarPlayModule?.showNowPlayingTab()
}

const handleAppStateChange = (next: AppStateStatus) => {
  if (next !== 'active') return
  scheduleSyncAllListsToCarPlay()
}

const seekBy = async(seconds: number) => {
  const trackId = global.lx.playerTrackId
  if (isEmpty(trackId) || global.lx.gettingUrlId || !Number.isFinite(seconds)) return
  const [position, duration] = await Promise.all([getPosition(), getDuration()])
  if (global.lx.playerTrackId !== trackId || global.lx.gettingUrlId) return
  if (!Number.isFinite(position) || !Number.isFinite(duration) || duration <= 0) return
  global.app_event.setProgress(Math.max(0, Math.min(duration, position + seconds)))
}

export const initCarPlay = () => {
  if (inited || Platform.OS !== 'ios' || CarPlayModule == null) return
  inited = true

  const emitter = new NativeEventEmitter(CarPlayModule)
  initCarPlayRecommendations(emitter)

  const onPlayPayload = (payload: { listKey?: string, index: number, musicId: string }) => {
    const listKey = payload.listKey ?? CARPLAY_LIST_KEYS.love
    const index = typeof payload.index === 'number' ? payload.index : parseInt(String(payload.index), 10)
    void playCarPlayItem(listKey, index, payload.musicId).catch(err => console.warn('[CarPlay] Playback failed', err))
  }

  emitter.addListener('onCarPlayPlay', onPlayPayload)
  emitter.addListener('onCarPlaySeekBy', (seconds: number) => {
    void seekBy(seconds).catch(err => console.warn('[CarPlay] Seek failed', err))
  })
  emitter.addListener('onCarPlayPlayLove', (payload: { index: number, musicId: string }) => {
    onPlayPayload({ ...payload, listKey: CARPLAY_LIST_KEYS.love })
  })

  emitter.addListener('onCarPlayRefreshList', refreshFromCarPlay)
  emitter.addListener('onCarPlayWake', refreshFromCarPlay)

  global.app_event.on('myListMusicUpdate', () => {
    scheduleSyncAllListsToCarPlay()
  })

  global.app_event.on('playHistoryUpdated', () => {
    scheduleSyncAllListsToCarPlay()
  })

  AppState.addEventListener('change', handleAppStateChange)

  // On cold launch the native scene may already have connected before JS subscribed.
  refreshFromCarPlay()
}
