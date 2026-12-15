import { useMemo, type ReactNode } from 'react'
import { TouchableOpacity, View } from 'react-native'
import { Header, HeaderBackButton, SafeAreaProviderCompat } from '@react-navigation/elements'
import { DefaultTheme, NavigationContext, ThemeProvider } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTheme } from '@/store/theme/hook'
import Text from '@/components/common/Text'
import SonglistNavSearch from '@/screens/SonglistDetail/NavSearch'
import { pop } from './utils'
import { usePushedNavBar, type PushedNavBarProps } from './pushedPage'

export default function PushedNavBar({ componentId, title, right, titleComponent, onBack }: PushedNavBarProps) {
  usePushedNavBar(componentId, title, right, titleComponent)
  const theme = useTheme()
  const tint = theme.isDark ? '#FFFFFF' : '#111111'
  // 导航栏不再单独铺底色，否则会叠出比页面更实的一条。
  const barColor = 'transparent'
  const goBack = onBack ?? (() => {
    if (componentId) void pop(componentId)
  })
  const navigation = useMemo(() => ({ goBack }), [goBack])
  const navTheme = useMemo(() => ({
    ...DefaultTheme,
    colors: {
      ...DefaultTheme.colors,
      primary: theme['c-primary'],
      background: barColor,
      card: barColor,
      text: tint,
      border: theme['c-border-background'],
    },
  }), [barColor, theme, tint])

  const backButton = (
    <HeaderBackButton
      onPress={goBack}
      tintColor={tint}
      displayMode="minimal"
      pressColor="transparent"
      pressOpacity={1}
      accessibilityLabel="返回"
      style={{ marginHorizontal: 0, minWidth: 32 }}
    />
  )

  return (
    <SafeAreaProviderCompat style={{ flex: 0, backgroundColor: barColor }}>
      <ThemeProvider value={navTheme}>
        <NavigationContext.Provider value={navigation as never}>
          {titleComponent ? (
            <SearchHeader backButton={backButton} />
          ) : (
            <Header
              title={title}
              headerTitleAlign="center"
              headerTintColor={tint}
              headerPressColor="transparent"
              headerShadowVisible={false}
              headerStyle={{ backgroundColor: barColor }}
              headerLeftContainerStyle={{ paddingLeft: EDGE }}
              headerLeft={() => backButton}
              headerRight={right
                ? () => (
                    <TouchableOpacity onPress={right.onPress} style={{ paddingRight: 16 }}>
                      <Text size={15} color={theme['c-primary']}>{right.text}</Text>
                    </TouchableOpacity>
                  )
                : undefined}
            />
          )}
        </NavigationContext.Provider>
      </ThemeProvider>
    </SafeAreaProviderCompat>
  )
}

const EDGE = 16
const GAP = 16

function SearchHeader({ backButton }: { backButton: ReactNode }) {
  const insets = useSafeAreaInsets()
  return (
    <View>
      <View style={{ height: insets.top }} />
      <View style={{ height: 64, flexDirection: 'row', alignItems: 'center', paddingLeft: EDGE }}>
        {backButton}
        <View style={{ flex: 1, marginLeft: GAP, marginRight: GAP }}>
          <SonglistNavSearch />
        </View>
      </View>
    </View>
  )
}
