import { View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { BottomNavigation } from 'react-native-paper'
import { initialWindowMetrics, SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon } from '@/components/common/Icon'
import type { NAV_ID_Type } from '@/config/constant'
import { setNavActiveId } from '@/core/common'
import { useNavActiveId } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import { scaleSizeW } from '@/utils/pixelRatio'
import { clearNavOrigin } from './navBack'

type TabRoute = {
  key: NAV_ID_Type
  title: string
  icon: 'home' | 'search-2' | 'love' | 'setting'
}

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

const TABS: TabRoute[] = [
  { key: 'nav_recommend', title: '推荐', icon: 'home' },
  { key: 'nav_search', title: '搜索', icon: 'search-2' },
  { key: 'nav_love', title: '我的', icon: 'love' },
  { key: 'nav_setting', title: '设置', icon: 'setting' },
]

const activeTabId = (id: NAV_ID_Type): NAV_ID_Type => {
  if (id === 'nav_search') return 'nav_search'
  if (id === 'nav_setting' || id === 'nav_webdav') return 'nav_setting'
  if (id === 'nav_love' || id === 'nav_play_history' || id === 'nav_local_download') return 'nav_love'
  return 'nav_recommend'
}

function Bar() {
  const theme = useTheme()
  const active = activeTabId(useNavActiveId())
  const index = Math.max(0, TABS.findIndex(tab => tab.key === active))
  // SafeAreaProvider 按自身位置测量，只返回 tabbar 与系统导航栏实际重叠的部分：
  // 三键导航时 RNN 已把页面抬到导航栏之上，结果为 0；手势导航页面铺满屏幕，结果为小白条高度
  const insets = useSafeAreaInsets()

  const barWash = theme.isDark ? 'rgba(28,28,30,0.94)' : 'rgba(255,255,255,0.94)'
  return (
    <View style={{ backgroundColor: barWash }}>
      <BottomNavigation.Bar
        navigationState={{ index, routes: TABS }}
        labeled
        shifting={false}
        activeColor={String(theme['c-primary-font'])}
        inactiveColor={String(theme['c-font-label'])}
        activeIndicatorStyle={{ backgroundColor: 'transparent', width: 0, height: 0 }}
        keyboardHidesNavigationBar={false}
        renderIcon={({ route, color }) => (
          route.icon === 'love'
            ? <MyTabIcon color={String(color)} />
            : <Icon name={route.icon} size={22} color={color} />
        )}
        style={{
          backgroundColor: 'rgba(255,255,255,0)',
          elevation: 0,
        }}
        safeAreaInsets={{ top: 0, left: 0, right: 0, bottom: insets.bottom }}
        onTabPress={({ route }) => {
          clearNavOrigin()
          setNavActiveId(route.key as NAV_ID_Type)
        }}
      />
    </View>
  )
}

export default function BottomTabs() {
  return (
    <SafeAreaProvider style={{ flex: 0 }} initialMetrics={initialWindowMetrics}>
      <Bar />
    </SafeAreaProvider>
  )
}
