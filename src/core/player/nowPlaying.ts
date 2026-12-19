import { getPosition, updateMetaData } from '@/plugins/player'
import playerState from '@/store/player/state'
import settingState from '@/store/setting/state'
import { Platform } from 'react-native'
import { formatMusicInfo, normalizeNowPlayingArtwork } from '@/plugins/player/trackPlayerCore'
import { pauseNowPlaying, playNowPlaying, stopNowPlaying, updateNowPlayingInfo } from '@/utils/nativeModules/nowPlaying'
import { getMusicIntervalDuration } from './timeline'

const getElapsedTime = async() => getPosition().catch(() => playerState.progress.nowPlayTime)

let stateRequest = 0

// 点歌时先提交已知信息，CarPlay 打开播放页无需等待音源返回。
export const prepareNowPlaying = async(musicInfo: LX.Player.PlayMusic) => {
  if (Platform.OS !== 'ios') return
  ++stateRequest
  const song = formatMusicInfo(musicInfo)
  const artwork = settingState.setting['player.isShowNotificationImage'] && normalizeNowPlayingArtwork(song.pic)
  await updateNowPlayingInfo({
    isLoading: true,
    title: song.name,
    artist: song.singer ?? '',
    album: '',
    artwork: artwork || '',
    duration: getMusicIntervalDuration(musicInfo) || 0,
    elapsedTime: 0,
    playbackRate: 0,
  }).catch(() => {})
}

export const syncNowPlayingState = async(type: 'play' | 'pause' | 'stop') => {
  const request = ++stateRequest
  const elapsedTime = type == 'stop' ? 0 : await getElapsedTime()
  if (request !== stateRequest) return

  if (type == 'play') {
    await playNowPlaying({
      elapsedTime,
      playbackRate: settingState.setting['player.playbackRate'],
    }).catch(() => {})
    return
  }

  if (type == 'pause') {
    await pauseNowPlaying({
      elapsedTime,
      playbackRate: 0,
    }).catch(() => {})
    return
  }

  await stopNowPlaying({
    elapsedTime,
    playbackRate: 0,
  }).catch(() => {})
}

export const syncNowPlayingMetadata = (force = false) => {
  if (!playerState.playMusicInfo.musicInfo) return
  void updateMetaData(playerState.musicInfo, playerState.isPlay, playerState.lastLyric, force)
}
