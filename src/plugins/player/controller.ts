import TrackPlayer from 'react-native-track-player'
import { Platform } from 'react-native'
import { updateMetaData } from './playList'
import { initUnifiedPlayerEngine, onUnifiedPlayerEvent } from './engine'
import { getNativeFlacTrackId, setNativeFlacRate, setNativeFlacVolume } from './nativeFlac'
import { getPosition, isEmpty, setStop } from './utils'
import { exitApp } from '@/core/common'
import { playNext, setMusicUrl } from '@/core/player/player'
import { isPlaybackRequested, setIsPlay, setIsProgressing, setPlaybackRequested, setStatusText } from '@/core/player/playStatus'
import { isActive } from '@/utils/tools'
import playerState from '@/store/player/state'
import settingState from '@/store/setting/state'
import { setNowPlayTime } from '@/core/player/progress'

let isInitialized = false

const handleExitApp = async(reason: string) => {
  global.lx.isPlayedStop = false
  exitApp(reason)
}

export const initUnifiedPlayerController = () => {
  if (isInitialized) return
  initUnifiedPlayerEngine()

  let retryNum = 0
  let prevTimeoutId: string | null = null
  let loadingTimeout: ReturnType<typeof setTimeout> | null = null
  let delayNextTimeout: ReturnType<typeof setTimeout> | null = null

  const clearLoadingTimeout = () => {
    if (!loadingTimeout) return
    clearTimeout(loadingTimeout)
    loadingTimeout = null
  }

  const startLoadingTimeout = () => {
    // iOS 的缓冲超时和播放失败统一由 playerEvent 处理，避免同一次失败并发刷新两次。
    if (Platform.OS == 'ios') return
    clearLoadingTimeout()
    loadingTimeout = setTimeout(() => {
      if (prevTimeoutId == playerState.musicInfo.id) {
        prevTimeoutId = null
        void playNext(true)
      } else {
        prevTimeoutId = playerState.musicInfo.id
        if (playerState.playMusicInfo.musicInfo) setMusicUrl(playerState.playMusicInfo.musicInfo, true)
      }
    }, 25000)
  }

  const clearDelayNextTimeout = () => {
    if (!delayNextTimeout) return
    clearTimeout(delayNextTimeout)
    delayNextTimeout = null
  }

  const addDelayNextTimeout = () => {
    clearDelayNextTimeout()
    delayNextTimeout = setTimeout(() => {
      if (global.lx.isPlayedStop) {
        setStatusText('')
        return
      }
      void playNext(true)
    }, 5000)
  }

  const resetRecoveryState = () => {
    retryNum = 0
    prevTimeoutId = null
    clearDelayNextTimeout()
    clearLoadingTimeout()
  }

  const handleControllerError = () => {
    if (!playerState.musicInfo.id) return
    clearLoadingTimeout()
    if (global.lx.isPlayedStop) return
    if (playerState.playMusicInfo.musicInfo && retryNum < 2) {
      const musicInfo = playerState.playMusicInfo.musicInfo
      void getPosition().then((position) => {
        if (position) setNowPlayTime(position)
      }).finally(() => {
        if (playerState.playMusicInfo.musicInfo !== musicInfo) return
        retryNum++
        setMusicUrl(playerState.playMusicInfo.musicInfo, true)
        setStatusText(global.i18n.t('player__refresh_url'))
      })
      return
    }
    setPlaybackRequested(false)
    if (!isEmpty()) void setStop()
    if (isActive()) {
      setStatusText(global.i18n.t('player__error'))
      setTimeout(addDelayNextTimeout)
    } else {
      void playNext(true)
    }
  }

  const isTransientStatus = () => {
    const text = playerState.statusText
    return text == global.i18n.t('player__buffering') || text == global.i18n.t('player__loading')
  }

  // 缓冲和加载都是播放过程。按钮保持暂停，提示保留到真正播出或用户暂停。
  const showWaiting = (text: string) => {
    if (!isPlaybackRequested() || global.lx.isPlayedStop || !playerState.musicInfo.id) return
    setIsProgressing(false)
    setIsPlay(true)
    global.app_event.playerWaiting()
    setStatusText(text)
  }

  const settleStopped = (state: 'paused' | 'stopped' | 'idle', driver: 'trackPlayer' | 'nativeFlac') => {
    clearLoadingTimeout()
    if (driver == 'nativeFlac' && state != 'paused') global.lx.playerTrackId = ''
    // 切歌会先 stop。这个回调如果晚于新歌的缓冲到达，不能把暂停按钮和缓冲提示清掉。
    if (isPlaybackRequested() && !global.lx.isPlayedStop) return
    setIsProgressing(false)
    if (isTransientStatus()) setStatusText('')
    global.app_event.playerPause()
    global.app_event.pause()
  }

  onUnifiedPlayerEvent(async(event) => {
    if (
      event.driver == 'trackPlayer' &&
      (
        global.lx.gettingUrlId ||
        (isEmpty(global.lx.playerTrackId) && /\/\/default\/\/restorePlay$/.test(global.lx.playerTrackId))
      )
    ) return
    switch (event.type) {
      case 'state':
        switch (event.state) {
          case 'loading':
            if (!global.lx.isPlayedStop && playerState.musicInfo.id) startLoadingTimeout()
            global.app_event.playerLoadstart()
            showWaiting(global.i18n.t('player__loading'))
            break
          case 'buffering':
            if (!global.lx.isPlayedStop && playerState.musicInfo.id) startLoadingTimeout()
            showWaiting(global.i18n.t('player__buffering'))
            break
          case 'ready':
            if (isPlaybackRequested() && !global.lx.isPlayedStop && playerState.musicInfo.id) {
              showWaiting(playerState.statusText || global.i18n.t('player__buffering'))
              break
            }
            settleStopped('paused', event.driver)
            break
          case 'playing':
            clearLoadingTimeout()
            setIsProgressing(true)
            setStatusText('')
            if (event.driver == 'nativeFlac') {
              global.lx.playerTrackId = getNativeFlacTrackId()
              void setNativeFlacVolume(settingState.setting['player.volume'])
              void setNativeFlacRate(settingState.setting['player.playbackRate'])
            } else if (Platform.OS == 'ios') {
              void TrackPlayer.setVolume(settingState.setting['player.volume'])
            }
            if (Platform.OS == 'ios' && playerState.musicInfo.id) {
              // Refresh duration/elapsed metadata after playback actually starts so the
              // iOS lockscreen can render an active progress bar.
              void updateMetaData(playerState.musicInfo, true, playerState.lastLyric, true)
            }
            global.app_event.playerPlaying()
            global.app_event.play()
            break
          case 'paused':
          case 'stopped':
          case 'idle':
            settleStopped(event.state, event.driver)
            break
        }
        if (global.lx.isPlayedStop) void handleExitApp('Timeout Exit')
        break
      case 'error':
        if (Platform.OS == 'ios' && !isPlaybackRequested()) break
        global.app_event.error()
        global.app_event.playerError()
        if (Platform.OS != 'ios') handleControllerError()
        break
      case 'trackChanged':
        global.lx.playerTrackId = event.trackId
        if (event.info?.track == null) return
        if (global.lx.isPlayedStop) return handleExitApp('Timeout Exit')
        if (Platform.OS == 'ios' && event.driver == 'trackPlayer') {
          void TrackPlayer.setVolume(settingState.setting['player.volume'])
        }
        if (Platform.OS != 'ios' && event.driver == 'trackPlayer' && isEmpty()) {
          await TrackPlayer.pause()
          global.app_event.playerPause()
          global.app_event.pause()
          global.app_event.playerEnded()
          global.app_event.playerEmptied()
          clearDelayNextTimeout()
          clearLoadingTimeout()
        }
        break
      case 'ended':
        global.lx.playerTrackId = ''
        global.app_event.playerPause()
        global.app_event.pause()
        global.app_event.playerEnded()
        global.app_event.playerEmptied()
        clearDelayNextTimeout()
        clearLoadingTimeout()
        break
    }
  })

  global.app_event.on('musicToggled', resetRecoveryState)
  isInitialized = true
}
