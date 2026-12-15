import { useEffect, useRef, useState, useMemo, useCallback } from 'react'
import { View, BackHandler, TouchableOpacity } from 'react-native'
import MusicList, { type MusicListType } from './MusicList'
import { type ListInfoItem } from '@/store/songlist/state'
import { ListInfoContext } from './state'
import ActionBar from './ActionBar'
import Image from '@/components/common/Image'
import Text from '@/components/common/Text'
import { NAV_SHEAR_NATIVE_IDS } from '@/config/constant'
import { createStyle, toast } from '@/utils/tools'
import { scaleSizeW } from '@/utils/pixelRatio'
import { useTheme } from '@/store/theme/hook'
import { BorderWidths } from '@/theme'
import { pop } from '@/navigation'
import { setComponentId } from '@/core/common'
import PushedNavBar from '@/navigation/PushedNavBar'
import PageContent from '@/components/PageContent'
import commonState from '@/store/common/state'
import { Icon } from '@/components/common/Icon'
import { bindSonglistNavSearch } from './NavSearch'
import { SONGLIST_NAV_SEARCH } from '@/navigation/screenNames'
import { useIsWyPlaylistSubscribed, useWySubscribedPlaylists, useWyUid } from '@/store/user/hook'
import wyApi from '@/utils/musicSdk/wy/user'
import { addWySubscribedPlaylist, removeWySubscribedPlaylist } from '@/store/user/action'
import { COMPONENT_IDS } from '@/config/constant'
import { type DetailInfo } from "@/screens/SonglistDetail/Header.tsx"
import playerState from '@/store/player/state'
import { LIST_IDS } from '@/config/constant'
import listState from '@/store/list/state'
import {usePlayerMusicInfo} from "@/store/player/hook.ts"
import PlayerBar from '@/components/player/PlayerBar'
import MusicInfoOnline = LX.Music.MusicInfoOnline

const IMAGE_WIDTH = scaleSizeW(70)

const ListHeader = ({ detailInfo, info }: { detailInfo: DetailInfo, info: ListInfoItem }) => {
  const theme = useTheme()
  const loggedInUserId = useWyUid()
  const isSubscribed = useIsWyPlaylistSubscribed(info.id)

  const isWyCreator = useMemo(() => {
    return info.source === 'wy' &&
      detailInfo.userId &&
      String(detailInfo.userId) === String(loggedInUserId)
  }, [info.source, detailInfo.userId, loggedInUserId])

  const showSubscribeButton = useMemo(() => {
    return info.source === 'wy' && !isWyCreator
  }, [info.source, isWyCreator])

  const toggleSubscribe = useCallback(() => {
    const newSubState = !isSubscribed
    wyApi.subPlaylist(String(info.id), newSubState).then(() => {
      toast(newSubState ? '收藏成功' : '取消收藏成功')
      if (newSubState) {
        addWySubscribedPlaylist({
          id: info.id,
          userId: detailInfo.userId as number,
          name: detailInfo.name,
          coverImgUrl: detailInfo.imgUrl || '',
          trackCount: (info.total || 0) as number,
        })
      } else {
        removeWySubscribedPlaylist(info.id)
      }
    }).catch((err: any) => {
      toast(`操作失败: ${err.message}，可能是Cookie已失效，请重新登录`)
    })
  }, [isSubscribed, info, detailInfo])

  return (
    <>
      <View style={{ ...styles.listHeaderContainer, borderBottomColor: theme['c-border-background'] }}>
        <View style={styles.headerRow}>
          <View style={{ ...styles.listItemImg, width: IMAGE_WIDTH, height: IMAGE_WIDTH }}>
            {info.isFavorites ? (
              <View style={styles.favoritesPlaceholder}>
                <Icon name="love-filled" color="#FF4D6A" size={36} />
              </View>
            ) : (
              <Image
                nativeID={`${NAV_SHEAR_NATIVE_IDS.songlistDetail_pic}_to_${info.id}`}
                url={detailInfo.imgUrl}
                style={{ flex: 1, borderRadius: 4 }}
              />
            )}
            {detailInfo.playCount ? (
              <Text style={styles.playCount} numberOfLines={1}>
                {detailInfo.playCount}
              </Text>
            ) : null}
          </View>
          <View
            style={{ ...styles.headerInfo, height: IMAGE_WIDTH }}
            nativeID={NAV_SHEAR_NATIVE_IDS.songlistDetail_title}
          >
            <View style={styles.titleBlock}>
              <View style={styles.titleRow}>
                <Text style={styles.titleText} size={14} numberOfLines={1}>
                  {detailInfo.name}
                </Text>
                {showSubscribeButton && (
                  <TouchableOpacity style={styles.subscribeButton} onPress={toggleSubscribe}>
                    <Icon name={isSubscribed ? 'love-filled' : 'love'} color={isSubscribed ? theme['c-liked'] : theme['c-font-label']} size={18} />
                  </TouchableOpacity>
                )}
              </View>
              {detailInfo.desc ? (
                <Text size={12} color={theme['c-font-label']} numberOfLines={1}>
                  {detailInfo.desc}
                </Text>
              ) : null}
            </View>
            <ActionBar />
          </View>
        </View>
      </View>
    </>
  )
}

export default ({ info, onBack, initialScrollToInfo, componentId }: { info: ListInfoItem, onBack?: () => void, initialScrollToInfo?: MusicInfoOnline | null, componentId?: string }) => {
  const musicListRef = useRef<MusicListType>(null)
  const [detailInfo, setDetailInfo] = useState<DetailInfo>({
    name: info.name,
    desc: info.desc || '',
    playCount: info.play_count || '',
    imgUrl: info.img,
    userId: info.userId,
    total: Number(info.total) || 0,
  })
  const [searchText, setSearchText] = useState('')
  const playlists = useWySubscribedPlaylists()
  const isInitialMount = useRef(true)
  const loggedInUserId = useWyUid()
  const playerMusicInfo = usePlayerMusicInfo()
  const initialScrollDoneRef = useRef(false)

  const navTitle = info.name || '歌单'
  useEffect(() => bindSonglistNavSearch(setSearchText), [])
  useEffect(() => {
    if (componentId) setComponentId(COMPONENT_IDS.songlistDetail, componentId)
  }, [componentId])
  const handleBack = onBack ?? (() => {
    if (componentId) void pop(componentId)
  })

  const refreshList = useCallback((isRefresh = false) => {
    if (global.lx.isEnableLog) console.log(`[SonglistDetail] refreshList`, { source: info.source, id: info.id, isRefresh })
    musicListRef.current?.loadList(info.source, info.id, isRefresh).then(setDetailInfo)
  }, [info.source, info.id])

  useEffect(() => {
    const handleJumpPosition = () => {
      let listId = playerState.playMusicInfo.listId
      if (listId === LIST_IDS.TEMP) listId = listState.tempListMeta.id
      if (listId !== `${info.source}__${info.id}`) return
      const musicInfo = playerState.playMusicInfo.musicInfo
      if (musicInfo) {
        musicListRef.current?.scrollToInfo(musicInfo as LX.Music.MusicInfoOnline)
      }
    }
    global.app_event.on('jumpListPosition', handleJumpPosition as () => Promise<void>)
    return () => {
      global.app_event.off('jumpListPosition', handleJumpPosition as () => Promise<void>)
    }
  }, [info.id, info.source])

  useEffect(() => {
    refreshList(true)
  }, [refreshList])

  useEffect(() => {
    // Normalize ID for event matching: strip all known prefixes so different ID formats match
    const normalizeId = (id: string) =>
      id.toString().replace('kg__', '').replace('collection_', '').replace('id_', '')

    const handlePlaylistUpdate = ({ source, listId, addedSong }: { source: string, listId: string, addedSong?: any }) => {
      if (info.source === source && normalizeId(info.id) === normalizeId(listId)) {
        if (addedSong) {
          musicListRef.current?.addSongToList(addedSong)
        } else {
          setTimeout(() => {
            refreshList(true)
          }, 100)
        }
      }
    }
    global.app_event.on('playlist_updated', handlePlaylistUpdate)
    return () => {
      global.app_event.off('playlist_updated', handlePlaylistUpdate)
    }
  }, [info.id, info.source, refreshList])

  useEffect(() => {
    const onBackPress = () => {
      const lastScreen = commonState.componentIds[commonState.componentIds.length - 1]

      if (lastScreen && lastScreen.name !== COMPONENT_IDS.home) {
        return false
      }

      handleBack?.()
      return true
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress)
    return () => subscription.remove()
  }, [handleBack])

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false
      return
    }
    const updatedPlaylist = playlists.find(p => String(p.id) === String(info.id))
    if (!updatedPlaylist) {
      return
    }
    if (updatedPlaylist.name !== detailInfo.name || updatedPlaylist.description !== detailInfo.desc && updatedPlaylist.description != null) {
      setDetailInfo(prev => ({
        ...prev,
        name: updatedPlaylist.name,
        desc: updatedPlaylist.description || '',
      }))
    }
  }, [playlists, handleBack, info.id, detailInfo.name, detailInfo.desc])

  useEffect(() => {
    if (initialScrollToInfo && (detailInfo.total ?? 0) > 0 && !initialScrollDoneRef.current) {
      initialScrollDoneRef.current = true
      setTimeout(() => {
        musicListRef.current?.scrollToInfo(initialScrollToInfo)
      }, 300)
    }
  }, [detailInfo.total, initialScrollToInfo])

  const ListHeaderComponent = useMemo(() => (
    <ListHeader detailInfo={detailInfo} info={info} />
  ), [detailInfo, info])

  const handleListUpdate = useCallback((newList: LX.Music.MusicInfoOnline[]) => {
    setDetailInfo(prev => ({
      ...prev,
      total: newList.length,
    }))
  }, [])

  return (
    <PageContent header={<PushedNavBar componentId={componentId} title={navTitle} titleComponent={SONGLIST_NAV_SEARCH} onBack={handleBack} />}>
      <ListInfoContext.Provider value={info}>
        <MusicList ref={musicListRef} playingId={playerMusicInfo.id} componentId={commonState.componentIds[commonState.componentIds.length - 1]?.id} isCreator={true} searchText={searchText} isFuzzySearch ListHeaderComponent={ListHeaderComponent} onListUpdate={handleListUpdate} />
      </ListInfoContext.Provider>
      <PlayerBar />
    </PageContent>
  )
}

const styles = createStyle({
  listHeaderContainer: {
    flexDirection: 'column',
    flexWrap: 'nowrap',
    borderBottomWidth: BorderWidths.normal,
  },
  listItemImg: {
    flexGrow: 0,
    flexShrink: 0,
    overflow: 'hidden',
  },
  playCount: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: '100%',
    fontSize: 12,
    paddingLeft: 3,
    paddingRight: 3,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    color: '#fff',
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingTop: 10,
    paddingBottom: 10,
    paddingLeft: 10,
    paddingRight: 10,
  },
  headerInfo: {
    flexGrow: 1,
    flexShrink: 1,
    flexDirection: 'column',
    justifyContent: 'space-between',
    marginLeft: 8,
  },
  titleBlock: {
    flexGrow: 0,
    flexShrink: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  titleText: {
    flexGrow: 1,
    flexShrink: 1,
  },
  subscribeButton: {
    paddingLeft: 10,
    paddingRight: 5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  favoritesPlaceholder: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 4,
  },
})
