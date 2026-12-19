import { playNext, setMusicUrl, executeFailureStrategy, clearPlayFailCounts } from '@/core/player/player'
import { Platform } from 'react-native'
import { isPlaybackRequested, setPlaybackRequested, setStatusText } from '@/core/player/playStatus'
import { getPosition, isEmpty, setStop, setResource } from '@/plugins/player'
import { getCurrentTrack } from '@/plugins/player/playList'
import { isActive } from '@/utils/tools'
import playerState from '@/store/player/state'
import settingState from '@/store/setting/state'
import { setNowPlayTime } from '@/core/player/progress'
import { updateScrobbleInfo } from '@/core/player/scrobble'

export default () => {
  let retryNum = 0
  let strategyRetryCount = 0
  let strategyStartIndex = 0
  let prevTimeoutId: string | null = null
  let loadingTimeout: ReturnType<typeof setTimeout> | null = null
  let delayNextTimeout: ReturnType<typeof setTimeout> | null = null
  let triedUrls: Set<string> | null = null

  const startLoadingTimeout = () => {
    clearLoadingTimeout()
    loadingTimeout = setTimeout(() => {
      if (global.lx.isPlayedStop) return
      void handleError()
    }, 25000)
  }

  const clearLoadingTimeout = () => {
    if (!loadingTimeout) return
    clearTimeout(loadingTimeout)
    loadingTimeout = null
  }

  const clearDelayNextTimeout = () => {
    if (!delayNextTimeout) return
    clearTimeout(delayNextTimeout)
    delayNextTimeout = null
  }

  const handleLoadstart = () => {
    if (global.lx.isPlayedStop) return
    startLoadingTimeout()
    setStatusText(global.i18n.t('player__loading'))
  }

  const handlePlaying = () => {
    clearPlayFailCounts()
    setStatusText('')
    clearLoadingTimeout()
  }

  const handleEmpied = () => {
    clearDelayNextTimeout()
  }

  const handleWating = () => {
    if (Platform.OS == 'ios' && !loadingTimeout) startLoadingTimeout()
    setStatusText(global.i18n.t('player__buffering'))
  }

  const handleError = () => {
    console.log('[YNX-DEBUG] handleError triggered, musicInfo.id:', playerState.musicInfo?.id, 'isPlayedStop:', global.lx.isPlayedStop, 'retryNum:', retryNum, 'strategyRetryCount:', strategyRetryCount)
    if (!playerState.musicInfo.id) return
    clearLoadingTimeout()
    if (global.lx.isPlayedStop) return

    const currentMusicInfo = playerState.playMusicInfo.musicInfo
    if (Platform.OS == 'ios') {
      if (!isPlaybackRequested() || global.lx.gettingUrlId) return
      // 即使刚缓存的签名也可能已失效。首次失败直接重取同一首，保留已有进度。
      if (retryNum === 0 && currentMusicInfo && !('progress' in currentMusicInfo) && currentMusicInfo.source !== 'local') {
        retryNum++
        setMusicUrl(currentMusicInfo, true)
        return
      }
    }

    if (settingState.setting['player.enableFailureStrategy'] && playerState.playMusicInfo.musicInfo && retryNum < 2) {
      if (retryNum === 0) setStatusText('音频加载失败，进行3次重试')
      let musicInfo = playerState.playMusicInfo.musicInfo
      void getPosition()
        .then((position) => { if (position) setNowPlayTime(position) })
        .finally(() => {
          if (playerState.playMusicInfo.musicInfo !== musicInfo || !isPlaybackRequested()) return
          retryNum++
          setMusicUrl(playerState.playMusicInfo.musicInfo, true)
        })
      return
    }

    if (currentMusicInfo && strategyRetryCount < 3) {
      setStatusText('进行播放失败策略')
      strategyRetryCount++
      if (!triedUrls) triedUrls = new Set()
      void getCurrentTrack()
        .then((track: any) => {
          if (currentMusicInfo !== playerState.playMusicInfo.musicInfo || !isPlaybackRequested()) return null
          if (track?.url) triedUrls!.add(track.url)
          return executeFailureStrategy(currentMusicInfo, true, new Error('Playback failed'), triedUrls ?? undefined, strategyStartIndex)
        })
        .then((result) => {
          if (currentMusicInfo !== playerState.playMusicInfo.musicInfo || !isPlaybackRequested()) return
          if (result) {
            strategyStartIndex = result.index + 1
            setResource(currentMusicInfo, result.url, playerState.progress.nowPlayTime)
          } else {
            triedUrls = null
            strategyStartIndex = 0
            global.lx.playerError = true
            setPlaybackRequested(false)
            if (!isEmpty()) void setStop()
            setStatusText(global.i18n.t('player__error'))
          }
        })
        .catch(() => {
          if (currentMusicInfo !== playerState.playMusicInfo.musicInfo || !isPlaybackRequested()) return
          triedUrls = null
          strategyStartIndex = 0
          global.lx.playerError = true
          setPlaybackRequested(false)
          if (!isEmpty()) void setStop()
          setStatusText(global.i18n.t('player__error'))
        })
      return
    }

    global.lx.playerError = true
    setPlaybackRequested(false)
    if (!isEmpty()) void setStop()
    setStatusText(global.i18n.t('player__error'))
  }

  const resetRetryState = () => {
    retryNum = 0
    strategyRetryCount = 0
    strategyStartIndex = 0
    triedUrls = null
  }

  const handleSetPlayInfo = () => {
    clearLoadingTimeout()
    retryNum = 0
    strategyRetryCount = 0
    strategyStartIndex = 0
    triedUrls = null
    prevTimeoutId = null
    clearDelayNextTimeout()
    updateScrobbleInfo()
  }

  global.app_event.on('playerLoadstart', handleLoadstart)
  global.app_event.on('playerPlaying', handlePlaying)
  global.app_event.on('playerPause', clearLoadingTimeout)
  global.app_event.on('playerEmptied', clearLoadingTimeout)
  global.app_event.on('playerWaiting', handleWating)
  global.app_event.on('playerEmptied', handleEmpied)
  global.app_event.on('playerError', handleError)
  global.app_event.on('musicToggled', handleSetPlayInfo)
}
