import { Pressable, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useNavActiveId, useStatusbarHeight } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import { setNavActiveId } from '@/core/common'
import { clearNavOrigin } from './navBack'
import { createStyle } from '@/utils/tools'
import { scaleSizeW } from '@/utils/pixelRatio'
import type { NAV_ID_Type } from '@/config/constant'

// 通用 love 图标是细描边，路径在画布里留白太多，底部栏会显得偏小。
// 这里仍用空心心形，只把外框放大、线条加粗，让它和另外四个图标一样大。
const MyTabIcon = ({ color }: { color: string }) => {
  const size = scaleSizeW(22)
  return (
    <Svg width={size} height={size} viewBox="94 141 793 793">
      <Path
        d="M512 862.4c-14.4 0-28.8-4.8-41.6-14.4C316.8 725.6 153.6 581.6 153.6 403.2c0-105.6 85.6-191.2 191.2-191.2 56 0 109.6 25.6 145.6 67.2C526.4 237.6 580 212 636 212c105.6 0 191.2 85.6 191.2 191.2 0 178.4-162.4 322.4-305.6 442.4-16 10.4-34.4 16.8-54.4 16.8z"
        fill="none"
        stroke={color}
        strokeWidth={72}
        strokeLinejoin="round"
      />
    </Svg>
  )
}

const TABS: Array<{ id: NAV_ID_Type, label: string, icon: string }> = [
  { id: 'nav_recommend', label: '推荐', icon: 'home' },
  { id: 'nav_search', label: '搜索', icon: 'search-2' },
  { id: 'nav_love', label: '我的', icon: 'love' },
  { id: 'nav_setting', label: '设置', icon: 'setting' },
]

const activeTabId = (id: NAV_ID_Type): NAV_ID_Type => {
  if (id === 'nav_search') return 'nav_search'
  if (id === 'nav_setting' || id === 'nav_webdav') return 'nav_setting'
  if (id === 'nav_love' || id === 'nav_play_history' || id === 'nav_local_download') return 'nav_love'
  return 'nav_recommend'
}

export default () => {
  const theme = useTheme()
  const navId = useNavActiveId()
  const active = activeTabId(navId)
  const statusBarHeight = useStatusbarHeight()
  const bottomInset = statusBarHeight === 0 || statusBarHeight > 20 ? 34 : 0

  return (
    <View style={[styles.bar, { paddingBottom: bottomInset, backgroundColor: theme['c-content-background'], borderTopColor: theme['c-border-background'] }]}>
      {TABS.map((tab) => {
        const selected = tab.id === active
        const color = selected ? theme['c-primary-font'] : theme['c-font-label']
        return (
          <Pressable key={tab.id} style={styles.item} onPress={() => { clearNavOrigin(); setNavActiveId(tab.id) }}>
            {tab.icon === 'love'
              ? <MyTabIcon color={String(color)} />
              : <Icon name={tab.icon} size={22} color={color} />}
            <Text size={11} color={color}>{tab.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = createStyle({
  bar: {
    flexDirection: 'row',
    borderTopWidth: 0.5,
    paddingTop: 6,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
})
