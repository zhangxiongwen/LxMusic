import { useEffect, useRef } from 'react'
import { Navigation } from 'react-native-navigation'
import themeState from '@/store/theme/state'
import { useTheme } from '@/store/theme/hook'
import { getStatusBarStyle } from './utils'
import { pop } from './utils'

export const PUSHED_BACK_BUTTON_ID = 'pushedBack'

const screenOrientation = (): ('landscape' | 'portrait')[] => ['portrait']

export const pushedPageOptions = (title: string, isDark = themeState.theme.isDark, rightText?: { id: string, text: string }, titleComponent?: string) => {
  const titleColor = isDark ? '#FFFFFF' : '#111111'
  const backColor = isDark ? '#FFFFFF' : '#000000'
  const barColor = isDark ? '#1C1C1E' : '#F2F2F7'
  return {
    topBar: {
      visible: true,
      noBorder: false,
      drawBehind: false,
      title: titleComponent
        ? {
            component: {
              name: titleComponent,
              alignment: 'fill',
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
    },
    statusBar: {
      drawBehind: false,
      visible: true,
      style: getStatusBarStyle(isDark) as 'light' | 'dark',
      backgroundColor: barColor,
    },
    popGesture: true,
    layout: {
      orientation: screenOrientation(),
      componentBackgroundColor: themeState.theme['c-content-background'],
      safeAreaInsets: {
        top: 'never',
        bottom: 'always',
      },
    },
  }
}

export const usePushedNavBar = (componentId: string | undefined, title: string, right?: { id: string, text: string, onPress: () => void }, titleComponent?: string) => {
  const theme = useTheme()
  const onRightPress = useRef(right?.onPress)
  onRightPress.current = right?.onPress
  useEffect(() => {
    if (!componentId) return
    Navigation.mergeOptions(componentId, pushedPageOptions(title, theme.isDark, right ? { id: right.id, text: right.text } : undefined, titleComponent))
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
