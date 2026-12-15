import { useCallback, useState } from 'react'
import { Platform, View, type LayoutChangeEvent } from 'react-native'
import Content from './Content'
import BottomTabs from './BottomTabs'
import PlayerBar from '@/components/player/PlayerBar'
import commonState from '@/store/common/state'
import { useTheme } from '@/store/theme/hook'

export default ({ componentId }: { componentId: string }) => {
  const theme = useTheme()
  const [tabBarHeight, setTabBarHeight] = useState(0)
  const handleTabBarLayout = useCallback((event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.height)
    setTabBarHeight(height => height === next ? height : next)
  }, [])
  // 淡色只盖列表。播放条留在外面，才能透到背景图。
  const contentWash = Platform.OS === 'android' && theme['bg-image'] ? theme['c-main-background'] : undefined
  return (
    <>
      <View style={{ flex: 1, marginHorizontal: -6, paddingHorizontal: 6, backgroundColor: contentWash }}>
        <Content />
      </View>
      <PlayerBar
        componentId={commonState.componentIds[commonState.componentIds.length - 1]?.id!}
        isHome
        extraBottomOffset={Platform.OS === 'ios' ? tabBarHeight : 0}
      />
      {Platform.OS === 'android' ? null : (
        <View onLayout={handleTabBarLayout}>
          <BottomTabs />
        </View>
      )}
    </>
  )
}
