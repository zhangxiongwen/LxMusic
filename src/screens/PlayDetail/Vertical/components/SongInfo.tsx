import { memo, useCallback } from 'react'
import { View, TouchableOpacity } from 'react-native'
import { usePlayMusicInfo } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import { navigations } from '@/navigation'
import commonState from '@/store/common/state'
import { createStyle, toast, clipboardWriteText } from '@/utils/tools'
import Text from '@/components/common/Text'
import { handleShowArtistDetail } from '@/components/OnlineList/listAction'
import { useWindowSize } from '@/utils/hooks'
import SourceQualityBadge from '../../components/SourceQualityBadge'

export default memo(() => {
  const playMusicInfo = usePlayMusicInfo()
  const theme = useTheme()
  const { height: winHeight } = useWindowSize()
  const isSmallWindow = winHeight < 700
  const musicInfo = playMusicInfo.musicInfo ? ('progress' in playMusicInfo.musicInfo ? playMusicInfo.musicInfo.metadata.musicInfo : playMusicInfo.musicInfo) : null

  const handleArtistPress = (artist: { id: string | number, mid?: string, name: string }) => {
    if (!musicInfo || (musicInfo.source !== 'wy' && musicInfo.source !== 'tx' && musicInfo.source !== 'kg') || !artist.id) return
    navigations.pushArtistDetailScreen(commonState.componentIds[commonState.componentIds.length - 1]?.id, { id: String(artist.id), mid: artist.mid, name: artist.name, source: musicInfo.source })
  }

  const handleAlbumPress = () => {
    if (!musicInfo) return
    if (musicInfo.source !== 'wy' && musicInfo.source !== 'tx' && musicInfo.source !== 'kg') return
    const albumId = (musicInfo.meta as any)?.albumId || musicInfo.albumId
    const albumName = musicInfo.meta?.albumName || musicInfo.albumName
    const albumMid = (musicInfo.meta as any)?.albumMid || musicInfo.albumMid || albumId
    if (!albumId || !albumName) return
    if (musicInfo.source === 'tx') {
      navigations.pushAlbumDetailScreen(commonState.componentIds[commonState.componentIds.length - 1]?.id, { id: String(albumId), mid: albumMid, name: albumName, source: 'tx' })
    } else {
      navigations.pushAlbumDetailScreen(commonState.componentIds[commonState.componentIds.length - 1]?.id, { id: String(albumId), name: albumName, source: musicInfo.source })
    }
  }

  const songName = musicInfo?.name || ''
  const artistText = musicInfo?.singer || ''
  const albumName = musicInfo?.meta?.albumName || musicInfo?.albumName || ''

  const artists = musicInfo?.artists || []

  const handleSongNamePress = useCallback(() => {
    const songInfo = `${songName} - ${artistText}`
    clipboardWriteText(songInfo)
    toast('已复制')
  }, [songName, artistText])

  return (
    <View style={[styles.container, isSmallWindow && { marginTop: 8, marginBottom: 4 }]}>
      <View style={styles.songNameRow}>
        <TouchableOpacity onPress={handleSongNamePress} activeOpacity={0.6} style={styles.songNameTouch}>
          <Text
            numberOfLines={1}
            size={28}
            color={theme['c-font']}
            style={styles.songName}
          >
            {songName}
          </Text>
        </TouchableOpacity>
      </View>

      <SourceQualityBadge />

      <View style={styles.artistWrapper}>
        {artists.length > 0 ? (
          <View style={styles.artistRow}>
            {artists.map((artist, index) => (
              <TouchableOpacity key={artist.id || index} onPress={() => { handleArtistPress(artist) }}>
                <Text numberOfLines={1} size={16} color={(theme as unknown as Record<string, string>)['c-font-secondary']}>
                  {artist.name}
                  {index < artists.length - 1 ? '、' : ''}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <TouchableOpacity onPress={async() => handleShowArtistDetail(commonState.componentIds[commonState.componentIds.length - 1]?.id, musicInfo as LX.Music.MusicInfoOnline)}>
            <Text numberOfLines={1} size={16} color={(theme as unknown as Record<string, string>)['c-font-secondary']}>
              {artistText}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {albumName ? (
        <TouchableOpacity onPress={handleAlbumPress} disabled={musicInfo?.source !== 'wy' && musicInfo?.source !== 'tx' && musicInfo?.source !== 'kg'}>
          <Text numberOfLines={1} size={14} color={(theme as unknown as Record<string, string>)['c-font-secondary']}>
            {albumName}
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  )
})

const styles = createStyle({
  container: {
    paddingHorizontal: 20,
    marginTop: 20,
    marginBottom: 10,
  },
  songNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  songNameTouch: {
    flex: 1,
  },
  songName: {
    flexShrink: 1,
  },
  artistWrapper: {
    marginBottom: 4,
  },
  artistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
})
