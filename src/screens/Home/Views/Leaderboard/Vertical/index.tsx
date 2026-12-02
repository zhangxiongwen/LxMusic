import { useEffect, useRef } from 'react'
import { View } from 'react-native'
import { createStyle } from '@/utils/tools'

import MusicList, { type MusicListType } from '../MusicList'
import { getLeaderboardSetting, saveLeaderboardSetting } from '@/utils/data'
import HeaderBar, { type HeaderBarType, type HeaderBarProps } from './HeaderBar'
import { getBoardsList } from '@/core/leaderboard'

export default () => {
  const musicListRef = useRef<MusicListType>(null)
  const isUnmountedRef = useRef(false)
  const headerBarRef = useRef<HeaderBarType>(null)
  const boundInfo = useRef<{ source: LX.OnlineSource; id: string | null }>({
    source: 'kw',
    id: null,
  })

  const showBound = (source: LX.OnlineSource, id: string, name: string) => {
    headerBarRef.current?.setBound(source, id, name)
    musicListRef.current?.loadList(source, id)
    void saveLeaderboardSetting({ source, boardId: id })
  }

  const onSourceChange: HeaderBarProps['onSourceChange'] = (source) => {
    boundInfo.current.source = source
    void getBoardsList(source).then((list) => {
      const first = list[0]
      if (!first) return
      boundInfo.current.id = first.id
      requestAnimationFrame(() => {
        showBound(source, first.id, first.name ?? 'Unknown')
      })
    })
  }

  useEffect(() => {
    const openBoard = (source: LX.OnlineSource, id: string) => {
      boundInfo.current.source = source
      boundInfo.current.id = id
      void getBoardsList(source).then((list) => {
        const bound = list.find((item) => item.id == id)
        headerBarRef.current?.setBound(source, id, bound?.name ?? 'Unknown')
      })
      musicListRef.current?.loadList(source, id)
      void saveLeaderboardSetting({ source, boardId: id })
    }
    global.app_event.on('openBoard', openBoard)

    isUnmountedRef.current = false
    void getLeaderboardSetting().then(({ source, boardId }) => {
      boundInfo.current.source = source
      boundInfo.current.id = boardId
      void getBoardsList(source).then((list) => {
        const bound = list.find((item) => item.id == boardId)
        headerBarRef.current?.setBound(source, boardId, bound?.name ?? 'Unknown')
      })
      musicListRef.current?.loadList(source, boardId)
    })

    return () => {
      global.app_event.off('openBoard', openBoard)
      isUnmountedRef.current = true
    }
  }, [])

  return (
    <View style={styles.container}>
      <HeaderBar ref={headerBarRef} onShowBound={() => {}} onSourceChange={onSourceChange} />
      <MusicList ref={musicListRef} />
    </View>
  )
}

const styles = createStyle({
  container: {
    width: '100%',
    flex: 1,
    flexDirection: 'column',
  },
})
