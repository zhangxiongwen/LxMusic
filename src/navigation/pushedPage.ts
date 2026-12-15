import { useEffect, useRef } from 'react'
import { Platform } from 'react-native'
import { Navigation } from 'react-native-navigation'
import themeState from '@/store/theme/state'
import { useTheme } from '@/store/theme/hook'
import { getStatusBarStyle } from './utils'
import { pop } from './utils'

export const PUSHED_BACK_BUTTON_ID = 'pushedBack'

const screenOrientation = (): ('landscape' | 'portrait')[] => ['portrait']

export type PushedNavBarProps = {
  componentId?: string
  title: string
  right?: { id: string, text: string, onPress: () => void }
  titleComponent?: string
  onBack?: () => void
}

export const pushedPageOptions = (title: string, isDark = themeState.theme.isDark, rightText?: { id: string, text: string }, titleComponent?: string) => {
  const titleColor = isDark ? '#FFFFFF' : '#111111'
  const backColor = isDark ? '#FFFFFF' : '#000000'
  const barColor = isDark ? '#1C1C1E' : '#F2F2F7'
  const nativeTopBar = {
    visible: true,
    noBorder: false,
    drawBehind: false,
    title: titleComponent
      ? {
          component: {
            name: titleComponent,
            alignment: 'fill' as const,
          },
        }
      : {
          text: title,
          color: titleColor,
        },
    backButton: {
      visible: false,
    },
    leftButtons: [
      {
        id: PUSHED_BACK_BUTTON_ID,
        text: '返回',
        sfSymbol: 'chevron.backward',
        color: backColor,
      },
    ],
    rightButtons: rightText ? [
      {
        id: rightText.id,
        text: rightText.text,
        color: backColor,
      },
    ] : [],
    background: {
      color: barColor,
    },
  }
  return {
    topBar: Platform.OS === 'android'
      ? { visible: false, height: 0, drawBehind: false, animate: false }
      : nativeTopBar,
    statusBar: {
      drawBehind: Platform.OS === 'android',
      visible: true,
      style: getStatusBarStyle(isDark) as 'light' | 'dark',
      backgroundColor: Platform.OS === 'android' ? 'transparent' : barColor,
    },
    popGesture: true,
    ...(Platform.OS === 'android' ? {
      navigationBar: {
        visible: true,
        backgroundColor: 'transparent',
        drawBehind: true,
      },
    } : {}),
    layout: {
      orientation: screenOrientation(),
      componentBackgroundColor: Platform.OS === 'android' ? 'transparent' : themeState.theme['c-content-background'],
      safeAreaInsets: {
        top: 'never',
        // Android 画到系统导航条后面，否则那一条是黑的。
        bottom: Platform.OS === 'android' ? 'never' : 'always',
      },
    },
  }
}

export const usePushedNavBar = (componentId: string | undefined, title: string, right?: { id: string, text: string, onPress: () => void }, titleComponent?: string) => {
  const theme = useTheme()
  const onRightPress = useRef(right?.onPress)
  const didApplyOptions = useRef(false)
  onRightPress.current = right?.onPress
  useEffect(() => {
    if (!componentId) return
    // push 时已经带上这些选项。进场过程中再 merge 会重排状态栏和导航条，把动画打断。
    if (!(Platform.OS === 'android' && !didApplyOptions.current)) {
      Navigation.mergeOptions(componentId, pushedPageOptions(title, theme.isDark, right ? { id: right.id, text: right.text } : undefined, titleComponent))
    }
    didApplyOptions.current = true
    const subscription = Navigation.events().registerNavigationButtonPressedListener((event) => {
      if (event.componentId !== componentId) return
      if (event.buttonId === PUSHED_BACK_BUTTON_ID) void pop(componentId)
      if (right && event.buttonId === right.id) onRightPress.current?.()
    })
    return () => {
      subscription.remove()
    }
  }, [componentId, title, theme.isDark, right?.id, right?.text, titleComponent])
}
