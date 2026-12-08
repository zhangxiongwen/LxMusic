import { useState } from 'react'
import { FlatList, TouchableOpacity, View } from 'react-native'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import DorpDownMenu from '@/components/common/DorpDownMenu'
import { useTheme } from '@/store/theme/hook'
import { useMyList } from '@/store/list/hook'
import { createStyle } from '@/utils/tools'
import { scaleSizeW } from '@/utils/pixelRatio'
import { LIST_IDS } from '@/config/constant'
import { BorderWidths } from '@/theme'
import MusicList from '../Mylist/MusicList'
import { navigations } from '@/navigation'
import commonState from '@/store/common/state'

type Kind = 'song' | 'playlist'

const MENUS = [
  { action: 'song', label: '单曲' },
  { action: 'playlist', label: '歌单' },
] as const

const KindMenu = ({ kind, onChange }: { kind: Kind, onChange: (kind: Kind) => void }) => {
  const theme = useTheme()
  const label = kind === 'song' ? '单曲' : '歌单'
  return (
    <DorpDownMenu
      menus={MENUS}
      activeId={kind}
      fontSize={15}
      menuWidth={scaleSizeW(88)}
      onPress={({ action }) => { onChange(action) }}
    >
      <View style={styles.menuBtn}>
        <Text size={15} numberOfLines={1}>{label}</Text>
        <Icon name="chevron-right" size={12} color={theme['c-font']} style={styles.arrow} />
      </View>
    </DorpDownMenu>
  )
}

export default () => {
  const theme = useTheme()
  const lists = useMyList()
  const [kind, setKind] = useState<Kind>('song')
  const playlists = lists.filter((item) => item.id !== LIST_IDS.DEFAULT && item.id !== LIST_IDS.LOVE)

  const openPlaylist = (id: string, name: string) => {
    const componentId = commonState.componentIds[commonState.componentIds.length - 1]?.id
    if (!componentId) return
    navigations.pushUserListScreen(componentId, id, name)
  }

  const menu = <KindMenu kind={kind} onChange={setKind} />

  if (kind === 'song') {
    return <MusicList listId={LIST_IDS.LOVE} leading={menu} />
  }

  return (
    <View style={styles.page}>
      <View style={[styles.bar, { borderBottomColor: theme['c-border-background'] }]}>
        {menu}
      </View>
      <FlatList
        style={styles.page}
        data={playlists}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={(
          <Text style={styles.empty} size={14} color={theme['c-font-label']}>还没有收藏的歌单</Text>
        )}
        renderItem={({ item }) => (
          <TouchableOpacity style={[styles.row, { borderBottomColor: theme['c-border-background'] }]} onPress={() => { openPlaylist(item.id, item.name) }}>
            <Text style={styles.name} numberOfLines={1}>{item.name}</Text>
            <Icon name="chevron-right" size={14} color={theme['c-font-label']} />
          </TouchableOpacity>
        )}
      />
    </View>
  )
}

const styles = createStyle({
  page: {
    flex: 1,
  },
  bar: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: BorderWidths.normal,
  },
  menuBtn: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 12,
    paddingRight: 4,
  },
  arrow: {
    marginLeft: 8,
    transform: [{ rotate: '90deg' }],
  },
  row: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    paddingRight: 16,
    borderBottomWidth: BorderWidths.normal,
  },
  name: {
    flexGrow: 1,
    flexShrink: 1,
    paddingRight: 8,
  },
  empty: {
    textAlign: 'center',
    paddingTop: 48,
  },
})
