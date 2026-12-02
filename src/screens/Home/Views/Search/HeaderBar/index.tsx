import { useRef, forwardRef, useImperativeHandle } from 'react'
import { View } from 'react-native'

// import music from '@/utils/musicSdk'
// import InsetShadow from 'react-native-inset-shadow'
import SourceSelector, {
  type SourceSelectorType as _SourceSelectorType,
  type SourceSelectorProps as _SourceSelectorProps,
} from '@/components/SourceSelector'
import SearchInput, { type SearchInputType, type SearchInputProps } from './SearchInput'
import SearchTypeSelector from '../SearchTypeSelector'
import { createStyle } from '@/utils/tools'
import { useHorizontalMode } from '@/utils/hooks'
import { useTheme } from '@/store/theme/hook'
import { type Source as MusicSource } from '@/store/search/music/state'
import { type Source as SonglistSource } from '@/store/search/songlist/state'

type Sources = Readonly<Array<MusicSource | SonglistSource>>
type SourceSelectorProps = _SourceSelectorProps<Sources>
type SourceSelectorType = _SourceSelectorType<Sources>

export interface HeaderBarProps {
  onSourceChange: SourceSelectorProps['onSourceChange']
  onTipSearch: SearchInputProps['onChangeText']
  onSearch: SearchInputProps['onSubmit']
  onHideTipList: SearchInputProps['onBlur']
  onShowTipList: SearchInputProps['onTouchStart']
}

export interface HeaderBarType {
  setSourceList: SourceSelectorType['setSourceList']
  setText: SearchInputType['setText']
  focus: SearchInputType['focus']
  blur: SearchInputType['blur']
}

export default forwardRef<HeaderBarType, HeaderBarProps>(
  ({ onSourceChange, onTipSearch, onSearch, onHideTipList, onShowTipList }, ref) => {
    const sourceSelectorRef = useRef<SourceSelectorType>(null)
    const searchInputRef = useRef<SearchInputType>(null)
    const theme = useTheme()
    const isHorizontal = useHorizontalMode()

    useImperativeHandle(
      ref,
      () => ({
        setSourceList(list, source) {
          sourceSelectorRef.current?.setSourceList(list, source)
        },
        setText(text) {
          searchInputRef.current?.setText(text)
        },
        focus() {
          searchInputRef.current?.focus()
        },
        blur() {
          searchInputRef.current?.blur()
        },
      }),
      []
    )

    return (
      <View style={styles.bar}>
        <View style={styles.searchBar}>
          <View style={styles.selector}>
            <SourceSelector ref={sourceSelectorRef} onSourceChange={onSourceChange} showArrow />
          </View>
          <View style={[styles.inputBox, { borderColor: theme.isDark ? '#636366' : '#C7C7CC' }]}>
            <SearchInput
              ref={searchInputRef}
              onChangeText={onTipSearch}
              onSubmit={onSearch}
              onBlur={onHideTipList}
              onTouchStart={onShowTipList}
            />
          </View>
        </View>
        {isHorizontal ? null : (
          <View style={styles.types}>
            <SearchTypeSelector />
          </View>
        )}
      </View>
    )
  }
)

const styles = createStyle({
  bar: {
    backgroundColor: 'transparent',
  },
  types: {
    height: 44,
  },
  searchBar: {
    flexDirection: 'row',
    height: 48,
    zIndex: 2,
    alignItems: 'center',
    paddingLeft: 4,
    paddingRight: 12,
  },
  selector: {
    height: 36,
    flexGrow: 0,
    flexShrink: 0,
    marginRight: 12,
  },
  inputBox: {
    flexGrow: 1,
    flexShrink: 1,
    height: 34,
    borderWidth: 1,
    borderRadius: 999,
    justifyContent: 'center',
    paddingRight: 8,
    paddingLeft: 12,
    overflow: 'hidden',
  },
})
