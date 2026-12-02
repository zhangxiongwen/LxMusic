import { AppState, type AppStateStatus, NativeEventEmitter, Platform } from 'react-native'

import { LIST_IDS } from '@/config/constant'
import { getListMusics } from '@/core/list'
import { playList, playPlayMusicInfo } from '@/core/player/player'
import { CARPLAY_LIST_KEYS, CarPlayModule, type CarPlayListItem } from '@/utils/nativeModules/carplay'
import playerState from '@/store/player/state'

let inited = false
let syncTimer: ReturnType<typeof setTimeout> | null = null

const mapMusicToCarPlayItem = (music: { id: string, name: string, singer: string }): CarPlayListItem => ({
  id: music.id,
  name: music.name,
  singer: music.singer,
})

export const syncAllListsToCarPlay = async() => {
  if (Platform.OS !== 'ios' || CarPlayModule == null) return

  const [love, def] = await Promise.all([
    getListMusics(LIST_IDS.LOVE),
    getListMusics(LIST_IDS.DEFAULT),
  ])

  const history = [...playerState.playedList]
    .reverse()
    .map((entry) => mapMusicToCarPlayItem(entry.musicInfo))

  CarPlayModule.updateLoveList(love.map(mapMusicToCarPlayItem))
  CarPlayModule.updateDefaultList(def.map(mapMusicToCarPlayItem))
  CarPlayModule.updateHistoryList(history)
}

const scheduleSyncAllListsToCarPlay = () => {
  if (syncTimer != null) clearTimeout(syncTimer)
  syncTimer = setTimeout(() => {
    syncTimer = null
    void syncAllListsToCarPlay()
  }, 400)
}

/** @deprecated 使用 syncAllListsToCarPlay */
export const syncLoveListToCarPlay = syncAllListsToCarPlay

const playCarPlayItem = async(listKey: string, index: number) => {
  if (Number.isNaN(index) || index < 0) return

  switch (listKey) {
    case CARPLAY_LIST_KEYS.love:
      await playList(LIST_IDS.LOVE, index)
      break
    case CARPLAY_LIST_KEYS.default:
      await playList(LIST_IDS.DEFAULT, index)
      break
    case CARPLAY_LIST_KEYS.history: {
      const reversed = [...playerState.playedList].reverse()
      const playMusicInfo = reversed[index]
      if (playMusicInfo) await playPlayMusicInfo(playMusicInfo)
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

export const initCarPlay = () => {
  if (inited || Platform.OS !== 'ios' || CarPlayModule == null) return
  inited = true

  const emitter = new NativeEventEmitter(CarPlayModule)

  const onPlayPayload = (payload: { listKey?: string, index: number, musicId: string }) => {
    const listKey = payload.listKey ?? CARPLAY_LIST_KEYS.love
    const index = typeof payload.index === 'number' ? payload.index : parseInt(String(payload.index), 10)
    void playCarPlayItem(listKey, index).catch(() => {})
  }

  emitter.addListener('onCarPlayPlay', onPlayPayload)
  emitter.addListener('onCarPlayPlayLove', (payload: { index: number, musicId: string }) => {
    onPlayPayload({ ...payload, listKey: CARPLAY_LIST_KEYS.love })
  })

  const refreshFromCarPlay = () => {
    scheduleSyncAllListsToCarPlay()
    CarPlayModule?.refreshCarPlayUI()
  }

  emitter.addListener('onCarPlayRefreshList', refreshFromCarPlay)
  emitter.addListener('onCarPlayWake', refreshFromCarPlay)

  global.app_event.on('myListMusicUpdate', () => {
    scheduleSyncAllListsToCarPlay()
  })

  global.state_event.on('playPlayedListChanged', () => {
    scheduleSyncAllListsToCarPlay()
  })

  AppState.addEventListener('change', handleAppStateChange)

  scheduleSyncAllListsToCarPlay()
}