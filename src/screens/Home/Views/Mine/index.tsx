import { useEffect, useRef, useState } from 'react'
import { Pressable, View } from 'react-native'
import PagerView, { type PagerViewOnPageSelectedEvent } from 'react-native-pager-view'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'
import { LIST_IDS } from '@/config/constant'
import { setActiveList } from '@/core/list'
import MusicList from '../Mylist/MusicList'
import PlayHistory from '../PlayHistory'
import Collected from './Collected'

const TABS = [
  { key: 'love', label: '我的收藏', listId: LIST_IDS.LOVE },
  { key: 'default', label: '试听列表', listId: LIST_IDS.DEFAULT },
  { key: 'history', label: '播放历史', listId: '' },
] as const

export default () => {
  const theme = useTheme()
  const pagerRef = useRef<PagerView>(null)
  const [index, setIndex] = useState(0)

  useEffect(() => {
    const listId = TABS[index].listId
    if (listId) setActiveList(listId)
  }, [index])

  const selectTab = (next: number) => {
    setIndex(next)
    pagerRef.current?.setPage(next)
  }

  const onPageSelected = (event: PagerViewOnPageSelectedEvent) => {
    setIndex(event.nativeEvent.position)
  }

  return (
    <View style={styles.page}>
      <View style={[styles.tabs, { borderBottomColor: theme['c-border-background'] }]}>
        {TABS.map((tab, tabIndex) => {
          const selected = tabIndex === index
          return (
            <Pressable key={tab.key} style={styles.tab} onPress={() => { selectTab(tabIndex) }}>
              <Text size={15} color={selected ? theme['c-primary-font'] : theme['c-font']}>{tab.label}</Text>
              <View style={[styles.indicator, { backgroundColor: selected ? String(theme['c-primary-font']) : 'transparent' }]} />
            </Pressable>
          )
        })}
      </View>
      <PagerView ref={pagerRef} style={styles.pager} initialPage={0} onPageSelected={onPageSelected}>
        <View key="love" style={styles.page}>
          <Collected />
        </View>
        <View key="default" style={styles.page}>
          <MusicList listId={LIST_IDS.DEFAULT} />
        </View>
        <View key="history" style={styles.page}>
          <PlayHistory />
        </View>
      </PagerView>
    </View>
  )
}

const styles = createStyle({
  page: {
    flex: 1,
  },
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: 0.5,
  },
  tab: {
    flex: 1,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indicator: {
    position: 'absolute',
    left: 18,
    right: 18,
    bottom: 0,
    height: 2,
    borderRadius: 1,
  },
  pager: {
    flex: 1,
  },
})
