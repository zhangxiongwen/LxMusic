import { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from 'react-native'
import Image from '@/components/common/Image'
import Text from '@/components/common/Text'
import { SvgIcon } from '@/components/common/SvgIcon'
import { useTheme } from '@/store/theme/hook'
import { navigations } from '@/navigation'
import { getBoardsList } from '@/core/leaderboard'
import { getList } from '@/core/songlist'
import { saveLeaderboardSetting } from '@/utils/data'
import musicSdk from '@/utils/musicSdk'
import { createStyle, toast } from '@/utils/tools'
import type { BoardItem } from '@/store/leaderboard/state'
import type { ListInfoItem } from '@/store/songlist/state'

const SOURCES: Array<{ id: LX.OnlineSource, name: string }> = [
  { id: 'tx', name: '企鹅音乐' },
  { id: 'wy', name: '网易音乐' },
  { id: 'kg', name: '酷狗音乐' },
  { id: 'kw', name: '酷我音乐' },
]

const DAILY_NAV: Partial<Record<LX.OnlineSource, 'nav_daily_rec' | 'nav_tx_daily_rec' | 'nav_kg_daily_rec'>> = {
  tx: 'nav_tx_daily_rec',
  kg: 'nav_kg_daily_rec',
}

const BOARD_COLORS = ['#6d5efc', '#4c8dff', '#2fbf9b', '#f08a3c']

const sortIdOf = (source: LX.OnlineSource) => {
  const sortList = (musicSdk as any)[source]?.songList?.sortList as Array<{ id: string | number }> | undefined
  return String(sortList?.[0]?.id ?? '')
}

export default () => {
  const theme = useTheme()
  const [source, setSource] = useState<LX.OnlineSource>('tx')
  const [boards, setBoards] = useState<BoardItem[]>([])
  const [playlists, setPlaylists] = useState<ListInfoItem[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const requestIdRef = useRef(0)

  const load = useCallback((refresh = false) => {
    const requestId = ++requestIdRef.current
    if (refresh) setRefreshing(true)
    else {
      setLoading(true)
      setBoards([])
      setPlaylists([])
    }
    Promise.all([
      getBoardsList(source).catch(() => [] as BoardItem[]),
      getList(source, '', sortIdOf(source), 1).catch(() => null),
    ]).then(([boardList, listInfo]) => {
      if (requestIdRef.current !== requestId) return
      setBoards(boardList.slice(0, 4))
      setPlaylists((listInfo?.list ?? []).slice(0, 12))
    }).finally(() => {
      if (requestIdRef.current !== requestId) return
      setLoading(false)
      setRefreshing(false)
    })
  }, [source])

  useEffect(() => {
    load()
  }, [load])

  const openDaily = () => {
    const navId = DAILY_NAV[source]
    if (!navId) {
      toast('这个音源还没有每日推荐')
      return
    }
    navigations.openLibraryPage(navId)
  }

  const openBoard = (board: BoardItem) => {
    void saveLeaderboardSetting({ source, boardId: board.id }).then(() => {
      global.app_event.openBoard(source, board.id)
      navigations.openLibraryPage('nav_top', board.name || '排行榜')
    })
  }

  return (
    <View style={styles.container}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll} contentContainerStyle={styles.chipRow}>
        {SOURCES.map((item) => {
          const selected = item.id === source
          return (
            <Pressable
              key={item.id}
              onPress={() => {
                setSource(item.id)
                if (!DAILY_NAV[item.id]) toast('这个音源还没有每日推荐')
              }}
              style={[
                styles.sourceChip,
                { backgroundColor: selected ? theme['c-primary-font'] : theme['c-button-background'] },
              ]}
            >
              <Text size={13} color={selected ? '#FFFFFF' : theme['c-font']}>{item.name}</Text>
            </Pressable>
          )
        })}
      </ScrollView>
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { load(true) }} tintColor={String(theme['c-primary-font'])} />}
      >
      <Pressable onPress={openDaily} style={[styles.dailyCard, { backgroundColor: theme['c-button-background'] }]}>
        <View style={[styles.dailyIcon, { backgroundColor: theme['c-primary-background'] }]}>
          <SvgIcon name="calendar" size={22} color={theme['c-primary-font']} />
        </View>
        <View style={styles.dailyText}>
          <Text size={16}>每日推荐</Text>
          <Text size={12} color={theme['c-font-label']}>登录后同步你的每日歌单</Text>
        </View>
      </Pressable>

      <Text size={18} style={styles.sectionTitle}>排行榜</Text>
      <View style={styles.boardGrid}>
        {boards.map((board, index) => (
          <Pressable key={board.id} style={styles.boardCell} onPress={() => { openBoard(board) }}>
            <View style={[styles.boardChip, { backgroundColor: BOARD_COLORS[index % BOARD_COLORS.length] }]}>
              <Text size={14} color="#fff" numberOfLines={2}>{board.name}</Text>
            </View>
          </Pressable>
        ))}
      </View>

      <Text size={18} style={styles.sectionTitle}>推荐歌单</Text>
      <View style={styles.playlistGrid}>
        {playlists.map((item) => (
          <Pressable key={item.id} style={styles.playlistCard} onPress={() => { navigations.openSonglistDetail(item) }}>
            <Image url={item.img} style={styles.cover} />
            <Text size={12} numberOfLines={2} style={styles.playlistName}>{item.name}</Text>
          </Pressable>
        ))}
      </View>

      {loading ? <ActivityIndicator style={styles.loading} color={theme['c-primary-font']} /> : null}
      {!loading && boards.length === 0 && playlists.length === 0 ? (
        <Text size={13} color={theme['c-font-label']} style={styles.empty}>这个音源暂时没有推荐内容</Text>
      ) : null}
      </ScrollView>
    </View>
  )
}

const styles = createStyle({
  container: {
    flex: 1,
  },
  chipScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  chipRow: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
    gap: 10,
    alignItems: 'center',
  },
  sourceChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
  },
  dailyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 16,
    padding: 14,
    borderRadius: 16,
  },
  dailyIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dailyText: {
    flex: 1,
    marginLeft: 12,
  },
  sectionTitle: {
    fontWeight: '700',
    marginTop: 22,
    marginBottom: 12,
    marginHorizontal: 16,
  },
  boardGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 10,
  },
  boardCell: {
    width: '50%',
    paddingHorizontal: 6,
    marginBottom: 10,
  },
  boardChip: {
    height: 72,
    borderRadius: 14,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  playlistGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 10,
  },
  playlistCard: {
    width: '33.333%',
    paddingHorizontal: 6,
    marginBottom: 14,
  },
  cover: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 12,
  },
  playlistName: {
    marginTop: 6,
  },
  loading: {
    marginTop: 24,
  },
  empty: {
    marginTop: 20,
    marginHorizontal: 16,
  },
})
