import { forwardRef, useImperativeHandle, useState } from 'react'
import { ScrollView, TouchableOpacity } from 'react-native'

import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import Text from '@/components/common/Text'
import leaderboardState, { type Source } from '@/store/leaderboard/state'
import { useSourceListI18n } from '@/components/SourceSelector'

export interface HeaderBarProps {
  onShowBound: () => void
  onSourceChange: (source: LX.OnlineSource) => void
}

export interface HeaderBarType {
  setBound: (source: LX.OnlineSource, id: string, name: string) => void
}

export default forwardRef<HeaderBarType, HeaderBarProps>(({ onSourceChange }, ref) => {
  const theme = useTheme()
  const [source, setSource] = useState<Source>(leaderboardState.sources[0] ?? 'kw')
  const tabs = useSourceListI18n(leaderboardState.sources)

  useImperativeHandle(ref, () => ({
    setBound(nextSource) {
      setSource(nextSource)
    },
  }), [])

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={[styles.bar, { borderBottomColor: theme['c-border-background'] }]}
      contentContainerStyle={styles.content}
    >
      {tabs.map((item) => {
        const selected = item.action === source
        return (
          <TouchableOpacity
            key={item.action}
            activeOpacity={0.7}
            style={[styles.tab, { backgroundColor: selected ? theme['c-primary-font'] : theme['c-button-background'] }]}
            onPress={() => {
              if (item.action === source) return
              setSource(item.action)
              onSourceChange(item.action)
            }}
          >
            <Text size={13} color={selected ? '#FFFFFF' : theme['c-font']}>{item.label}</Text>
          </TouchableOpacity>
        )
      })}
    </ScrollView>
  )
})

const styles = createStyle({
  bar: {
    flexGrow: 0,
    borderBottomWidth: 0.5,
  },
  content: {
    alignItems: 'center',
    paddingLeft: 10,
    paddingRight: 10,
    height: 44,
  },
  tab: {
    height: 28,
    paddingLeft: 12,
    paddingRight: 12,
    marginRight: 8,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
