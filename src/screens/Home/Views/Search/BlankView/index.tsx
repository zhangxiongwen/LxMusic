import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'
import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import { ScrollView, View } from 'react-native'
import HistorySearch, { type HistorySearchType } from './HistorySearch'
import HotSearch, { type HotSearchType } from './HotSearch'

interface BlankViewProps {
  onSearch: (keyword: string) => void
}
type Source = LX.OnlineSource | 'all'

export interface BlankViewType {
  show: (source: Source) => void
}

export default forwardRef<BlankViewType, BlankViewProps>(({ onSearch }, ref) => {
  // const [listType, setListType] = useState<SearchState['searchType']>('music')
  const [visible, setVisible] = useState(false)
  const hotSearchRef = useRef<HotSearchType>(null)
  const historySearchRef = useRef<HistorySearchType>(null)
  const isShowHotSearch = useSettingValue('search.isShowHotSearch')
  const isShowHistorySearch = useSettingValue('search.isShowHistorySearch')
  const t = useI18n()
  const theme = useTheme()
  // 热搜/历史开着但都没有内容时（比如刚安装），也显示占位文字，避免整页空白
  const [hotEmpty, setHotEmpty] = useState(true)
  const [historyEmpty, setHistoryEmpty] = useState(true)
  const hasContent = (isShowHotSearch && !hotEmpty) || (isShowHistorySearch && !historyEmpty)

  const handleShow = (source: Source) => {
    hotSearchRef.current?.show(source)
    historySearchRef.current?.show()
  }

  useImperativeHandle(
    ref,
    () => ({
      show(source) {
        if (visible) handleShow(source)
        else {
          setVisible(true)
          requestAnimationFrame(() => {
            handleShow(source)
          })
        }
      },
    }),
    [visible]
  )

  return visible ? (
    <View style={styles.container}>
      {isShowHotSearch || isShowHistorySearch ? (
        <ScrollView style={hasContent ? styles.container : styles.hidden}>
          <View style={styles.content}>
            {isShowHotSearch ? <HotSearch ref={hotSearchRef} onSearch={onSearch} onEmptyChange={setHotEmpty} /> : null}
            {isShowHistorySearch ? (
              <HistorySearch ref={historySearchRef} onSearch={onSearch} onEmptyChange={setHistoryEmpty} />
            ) : null}
          </View>
        </ScrollView>
      ) : null}
      {hasContent ? null : (
        <View style={styles.welcome}>
          <Text size={22} color={theme['c-font-label']}>
            {t('search__welcome')}
          </Text>
        </View>
      )}
    </View>
  ) : null
})

const styles = createStyle({
  container: {
    flex: 1,
  },
  hidden: {
    position: 'absolute',
    width: 0,
    height: 0,
    opacity: 0,
  },
  content: {
    // paddingTop: 15,
    paddingBottom: 15,
    paddingLeft: 15,
    paddingRight: 15,
  },
  welcome: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
