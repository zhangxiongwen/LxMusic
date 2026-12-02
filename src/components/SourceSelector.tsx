import { forwardRef, type Ref, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { View } from 'react-native'

import DorpDownMenu, {
  type DorpDownMenuProps as _DorpDownMenuProps,
} from '@/components/common/DorpDownMenu'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'

import { useSettingValue } from '@/store/setting/hook'
import { createStyle } from '@/utils/tools'
import { scaleSizeW } from '@/utils/pixelRatio'

type Sources = Readonly<Array<LX.OnlineSource | 'all'>>

export interface SourceSelectorProps<S extends Sources> {
  fontSize?: number
  center?: _DorpDownMenuProps<any>['center']
  showArrow?: boolean
  onSourceChange: (source: S[number]) => void
}

export interface SourceSelectorType<S extends Sources> {
  setSourceList: (list: S, activeSource: S[number]) => void
}

export const useSourceListI18n = (list: Sources) => {
  const sourceNameType = useSettingValue('common.sourceNameType')
  const t = useI18n()
  return useMemo(() => {
    return list.map((s) => ({ label: t(`source_${sourceNameType}_${s}` as any), action: s }))
  }, [list, sourceNameType, t])
}

const Component = <S extends Sources>(
  { fontSize = 15, center, showArrow, onSourceChange }: SourceSelectorProps<S>,
  ref: Ref<SourceSelectorType<S>>
) => {
  const theme = useTheme()
  const sourceNameType = useSettingValue('common.sourceNameType')
  const [list, setList] = useState([] as unknown as S)
  const [source, setSource] = useState<S[number]>('kw')
  const t = useI18n()

  useImperativeHandle(
    ref,
    () => ({
      setSourceList(list, activeSource) {
        setList(list)
        setSource(activeSource)
      },
    }),
    []
  )

  const sourceList_t = useSourceListI18n(list)
  const measuredWidthRef = useRef<Record<string, number>>({})
  const [menuWidth, setMenuWidth] = useState(0)
  const rememberTextWidth = (action: string, width: number) => {
    if (!width) return
    measuredWidthRef.current[action] = width
    const max = Math.max(0, ...Object.values(measuredWidthRef.current))
    const next = Math.ceil(max + scaleSizeW(36))
    setMenuWidth((current) => (current === next ? current : next))
  }

  type DorpDownMenuProps = _DorpDownMenuProps<typeof sourceList_t>

  const handleChangeSource: DorpDownMenuProps['onPress'] = ({ action }) => {
    onSourceChange(action)
    setSource(action)
  }

  return (
    <>
    {showArrow ? sourceList_t.map((item) => (
      <Text
        key={item.action}
        size={fontSize}
        pointerEvents="none"
        style={styles.measure}
        onTextLayout={(event) => { rememberTextWidth(item.action, event.nativeEvent.lines[0]?.width ?? 0) }}
      >
        {item.label}
      </Text>
    )) : null}
    <DorpDownMenu
      menus={sourceList_t}
      center={center}
      onPress={handleChangeSource}
      fontSize={fontSize}
      activeId={source}
      menuWidth={menuWidth > 0 ? menuWidth : undefined}
    >
      <View style={styles.sourceMenu}>
        <Text style={{ textAlign: center ? 'center' : 'left' }} numberOfLines={1} size={fontSize}>
          {t(`source_${sourceNameType}_${source}` as any)}
        </Text>
        {showArrow ? (
          <Icon name="chevron-right" size={12} color={theme['c-font']} style={styles.arrow} />
        ) : null}
      </View>
    </DorpDownMenu>
    </>
  )
}

export default forwardRef(Component) as <S extends Sources>(
  p: SourceSelectorProps<S> & { ref?: Ref<SourceSelectorType<S>> }
) => JSX.Element | null

const styles = createStyle({
  sourceMenu: {
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 12,
    paddingRight: 4,
  },
  arrow: {
    marginLeft: 8,
    transform: [{ rotate: '90deg' }],
  },
  measure: {
    position: 'absolute',
    opacity: 0,
    width: 400,
  },
})
