import { useEffect, useState } from 'react'
import { View } from 'react-native'
import Input from '@/components/common/Input'
import { Icon } from '@/components/common/Icon'
import { useTheme } from '@/store/theme/hook'

type Listener = (text: string) => void

let listener: Listener | null = null
let currentText = ''
const resets = new Set<() => void>()

export const bindSonglistNavSearch = (fn: Listener) => {
  listener = fn
  return () => {
    if (listener === fn) listener = null
  }
}

export const resetSonglistNavSearch = () => {
  currentText = ''
  resets.forEach(fn => fn())
  listener?.('')
}

export default () => {
  const theme = useTheme()
  const [text, setText] = useState(currentText)

  useEffect(() => {
    const reset = () => setText('')
    resets.add(reset)
    return () => {
      resets.delete(reset)
    }
  }, [])

  const onChangeText = (value: string) => {
    currentText = value
    setText(value)
    listener?.(value)
  }

  const onClearText = () => {
    currentText = ''
    setText('')
    listener?.('')
  }

  return (
    <View style={styles.wrap}>
      <View style={[styles.box, { borderColor: theme.isDark ? '#636366' : '#C7C7CC', backgroundColor: theme.isDark ? '#2C2C2E' : '#FFFFFF' }]}>
        <Icon name="search-2" size={14} color={theme['c-primary-dark-100-alpha-600']} />
        <Input
          placeholder="搜索"
          value={text}
          onChangeText={onChangeText}
          onClearText={onClearText}
          clearBtn
          style={styles.input}
        />
      </View>
    </View>
  )
}

const styles = {
  wrap: {
    flex: 1,
    width: '100%' as const,
    height: 44,
    justifyContent: 'center' as const,
    paddingLeft: 4,
    paddingRight: 12,
  },
  box: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    height: 32,
    borderWidth: 1,
    borderRadius: 999,
    paddingLeft: 10,
    paddingRight: 4,
  },
  input: {
    flex: 1,
    height: 32,
    paddingLeft: 6,
  },
}
