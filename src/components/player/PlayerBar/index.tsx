import {memo, useCallback, useMemo, useRef, useState} from 'react'
import { PanResponder, Platform, View, TouchableOpacity, type LayoutChangeEvent } from 'react-native'
import { useKeyboard } from '@/utils/hooks'
import Pic from './components/Pic'
import Title from './components/Title'
import PlayInfo from './components/PlayInfo'
import ControlBtn from './components/ControlBtn'
import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { navigations } from '@/navigation'
import { PLAY_DETAIL_SCREEN } from '@/navigation/screenNames'
import commonState from '@/store/common/state'
import { usePlayerMusicInfo } from '@/store/player/hook'
import { useStatusbarHeight } from '@/store/common/hook'
import PlayerPlaylist, { PlayerPlaylistType } from '@/components/player/PlayerPlaylist.tsx'
import playerState from '@/store/player/state'
import { LIST_IDS } from '@/config/constant'

export default memo(({ componentId, isHome = false, extraBottomOffset = 0 }: { componentId?: string, isHome?: boolean, extraBottomOffset?: number }) => {
  const { keyboardShown } = useKeyboard()
  const statusBarHeight = useStatusbarHeight()
  const bottomInset = isHome || (statusBarHeight > 0 && statusBarHeight <= 20) ? 0 : 34
  const theme = useTheme()
  const musicInfo = usePlayerMusicInfo()
  const longPressedRef = useRef(false)
  const navigatingRef = useRef(false)
  const playlistRef = useRef<PlayerPlaylistType>(null)
  const [barHeight, setBarHeight] = useState(0)
  // 列表面板只铺到播放条上沿；打开时把播放条这一层换成面板同色，播放条压在白底上，不再透出背景图
  const [playlistVisible, setPlaylistVisible] = useState(false)
  const handleBarLayout = useCallback((event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.height)
    setBarHeight(height => height === next ? height : next)
  }, [])
  const drawerLayoutPosition = useSettingValue('common.drawerLayoutPosition')
  const picOpacity = useSettingValue('theme.picOpacity')
  const isSwipeToShowPlaylist = useSettingValue('player.isSwipeToShowPlaylist')

  const handleLongPress = useCallback(() => {
    longPressedRef.current = true
    const listId = playerState.playMusicInfo.listId
    if (!listId || listId == LIST_IDS.DOWNLOAD) return
    global.app_event.jumpListPosition()
  }, [])

  const handleNavigate = () => {
    if (longPressedRef.current) {
      longPressedRef.current = false
      return
    }
    if (!musicInfo.id) return
    // 防重入：动画进行中忽略连续点击，避免 PlayDetail 被反复压栈导致界面卡死。
    if (navigatingRef.current) return
    const ids = commonState.componentIds
    // 若顶层已是播放详情页，不再重复 push。
    if (ids.length && String(ids[ids.length - 1]?.name) === PLAY_DETAIL_SCREEN) return
    navigatingRef.current = true
    const currentComponentId = ids[ids.length - 1]?.id!
    navigations.pushPlayDetailScreen(currentComponentId)
    setTimeout(() => {
      navigatingRef.current = false
    }, 600)
  }

  const handleShowPlaylist = () => {
    playlistRef.current?.show()
    setPlaylistVisible(true)
  }

  // 注意：不要监听全局 showPlaylist 事件。该事件由播放详情页的控制条发出，
  // 详情页内有自己的 PlayerPlaylist 实例负责响应；若此处也监听，会导致
  // 详情页打开队列面板时，主界面播放条的队列面板同时在底层打开——用户关闭
  // 详情页面板返回主界面后会“又出现一个队列面板”。本组件的 ☰ 按钮与
  // 上滑手势均直接调用本地 handleShowPlaylist，不依赖全局事件。

  const gestureAction = useRef<'drawer' | 'playlist' | null>(null)
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        const { dx, dy } = gestureState
        if (Math.abs(dx) > Math.abs(dy) * 1.5) {
          if (drawerLayoutPosition === 'left' && dx > 10) {
            gestureAction.current = 'drawer'
            return true
          }
          if (drawerLayoutPosition === 'right' && dx < -10) {
            gestureAction.current = 'drawer'
            return true
          }
        } else if (isSwipeToShowPlaylist && Math.abs(dy) > Math.abs(dx) * 1.5) {
          if (dy < -10) {
            gestureAction.current = 'playlist'
            return true
          }
        }
        return false
      },
      onPanResponderRelease: (evt, gestureState) => {
        const { dx, dy } = gestureState
        if (gestureAction.current === 'drawer') {
          if (drawerLayoutPosition === 'left' && dx > 50) {
            global.app_event.changeMenuVisible(true)
          } else if (drawerLayoutPosition === 'right' && dx < -50) {
            global.app_event.changeMenuVisible(true)
          }
        } else if (gestureAction.current === 'playlist' && dy < -50) {
          handleShowPlaylist()
        }
        gestureAction.current = null
      },
      onPanResponderTerminate: (evt, gestureState) => {
        gestureAction.current = null
      },
    }),
  ).current

  const playerComponent = useMemo(
    () => {
      const tabAlpha = 0.94
      const pageWash = String(theme['c-main-background'] ?? '')
      const pageAlpha = Number(pageWash.match(/rgba?\([^)]*?,\s*([\d.]+)\s*\)/)?.[1] ?? 1)
      // 胶囊叠在页面底上，内部白要减掉这一层，看起来才和底栏一样透。
      const innerAlpha = pageAlpha >= tabAlpha ? 0 : Math.round(((tabAlpha - pageAlpha) / (1 - pageAlpha)) * 100) / 100
      const barWash = theme.isDark ? `rgba(28,28,30,${innerAlpha})` : `rgba(255,255,255,${innerAlpha})`
      const tabWash = theme.isDark ? 'rgba(28,28,30,0.94)' : 'rgba(255,255,255,0.94)'
      // 纯色主题的 c-main-background 是不透明白。播放条如果照铺，会变成一块实心白，
      // 盖住后面的主题色。图片主题的这一层本来就是半透明的，圆角外要继续铺上。
      const hasThemeImage = !!theme['bg-image']
      const playlistWash = Platform.OS === 'android' && playlistVisible ? theme['c-content-background'] : undefined
      const capsule = (
        <View
          style={[
            styles.container,
            {
              backgroundColor: Platform.OS === 'android'
                ? (hasThemeImage ? barWash : tabWash)
                : (theme.isDark ? '#2C2C2E' : '#FFFFFF'),
                ...(Platform.OS === 'android' ? { elevation: 0, boxShadow: '0px 0px 8px rgba(0,0,0,0.12)' } : null),
            },
          ]}
          {...panResponder.panHandlers}
        >
          <TouchableOpacity style={styles.left} onPress={handleNavigate} onLongPress={handleLongPress} activeOpacity={0.8}>
            <Pic isHome={isHome} />
            <View style={styles.center}>
              <Title isHome={isHome} />
              <PlayInfo isHome={isHome} />
            </View>
          </TouchableOpacity>
          <View style={styles.right}>
            <ControlBtn onShowPlaylist={handleShowPlaylist} />
          </View>
        </View>
      )
      // 圆角切掉的四角也铺页面底，避免那里透出底图。左右间距保留。
      if (Platform.OS === 'android' && isHome) {
        return (
          <View
            onLayout={handleBarLayout}
            style={[styles.wrapper, {
              marginHorizontal: -6,
              marginBottom: 0,
              paddingHorizontal: 10,
              paddingBottom: bottomInset + 10,
              backgroundColor: playlistWash ?? (hasThemeImage ? theme['c-main-background'] : 'transparent'),
            }]}
          >
            {capsule}
          </View>
        )
      }
      return (
        <View onLayout={handleBarLayout} style={[styles.wrapper, { paddingBottom: bottomInset + 8, backgroundColor: playlistWash ?? 'transparent' }]}>
          {capsule}
        </View>
      )
    },
    [theme, isHome, bottomInset, handleShowPlaylist, handleBarLayout, panResponder.panHandlers, drawerLayoutPosition, playlistVisible],
  )

  return (
    <>
      {keyboardShown ? null : playerComponent}
      <PlayerPlaylist ref={playlistRef} bottomOffset={barHeight + extraBottomOffset} onVisibleChange={setPlaylistVisible} />
    </>
  )
})

const styles = createStyle({
  wrapper: {
    paddingHorizontal: 8,
    paddingBottom: 8,
    paddingTop: 10,
  },
  container: {
    width: '100%',
    height: 52,
    paddingLeft: 8,
    paddingRight: 7,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  left: {
    flexGrow: 1,
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  center: {
    flexDirection: 'column',
    flexGrow: 1,
    flexShrink: 1,
    paddingLeft: 8,
    height: 38,
    justifyContent: 'space-between',
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    flexGrow: 0,
    flexShrink: 0,
  },
  // row: {
  //   flexDirection: 'row',
  //   flexGrow: 0,
  //   flexShrink: 0,
  // },
})
