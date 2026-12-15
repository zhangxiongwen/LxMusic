import { Platform, ScrollView, TouchableOpacity, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { useNavActiveId, useStatusbarHeight } from '@/store/common/hook'
import { useI18n } from '@/lang'
import { createStyle } from '@/utils/tools'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import StatusBar from '@/components/common/StatusBar'
import { scaleSizeH } from '@/utils/pixelRatio'
import { COMPONENT_IDS, HEADER_HEIGHT, type NAV_ID_Type } from '@/config/constant'
import { navigations } from '@/navigation'
import commonState from '@/store/common/state'
import { goBackFromChild, isRootTab } from './navBack'

const SONG_LINKS: NAV_ID_Type[] = ['nav_tx_playlist', 'nav_kg_playlist', 'nav_my_playlist']

const TITLES: Partial<Record<NAV_ID_Type, string>> = {
  nav_recommend: '推荐',
  nav_songlist: '歌单',
  nav_love: '我的',
  nav_setting: '设置',
}

const openLocalDownload = () => {
  navigations.openLibraryPage('nav_local_download')
}

const Header = () => {
  const theme = useTheme()
  const id = useNavActiveId()
  const t = useI18n()
  const statusBarHeight = useStatusbarHeight()
  const barHeight = scaleSizeH(HEADER_HEIGHT)

  if (id === 'nav_search' || id === 'nav_recommend' || id === 'nav_setting') {
    return (
      <>
        <StatusBar />
        <View style={{ height: statusBarHeight, backgroundColor: 'transparent' }} />
      </>
    )
  }

  const child = !isRootTab(id)
  const title = TITLES[id] ?? t(id)
  const backColor = theme.isDark ? '#FFFFFF' : '#000000'
  const clearBar = id === 'nav_love'

  return (
    <View style={{ backgroundColor: Platform.OS === 'android' || clearBar ? 'transparent' : theme['c-content-background'], borderBottomColor: theme['c-border-background'], borderBottomWidth: Platform.OS === 'android' || clearBar ? 0 : 0.5 }}>
      <StatusBar />
      <View style={[styles.bar, { height: barHeight, marginTop: statusBarHeight }]}>
        {child ? (
          <TouchableOpacity style={styles.side} onPress={() => { goBackFromChild(id) }}>
            <Icon name="chevron-left" size={22} color={backColor} />
              <Text size={16} color={backColor}>返回</Text>
            </TouchableOpacity>
          ) : <View style={styles.side} />}
          <Text size={17} numberOfLines={1} style={styles.title}>{title}</Text>
          {id === 'nav_love' ? (
            <TouchableOpacity style={styles.sideRight} onPress={openLocalDownload}>
              <Icon name="download-2" size={16} color={theme['c-primary-font']} />
            </TouchableOpacity>
          ) : <View style={styles.side} />}
      </View>
      {id === 'nav_songlist' ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.links}>
          {SONG_LINKS.map((link) => (
            <TouchableOpacity key={link} style={[styles.link, { backgroundColor: theme['c-button-background'] }]} onPress={() => {
              const componentId = commonState.componentIds.find(item => item.name === COMPONENT_IDS.home)?.id
                ?? commonState.componentIds[commonState.componentIds.length - 1]?.id
              if (componentId) navigations.pushLibraryScreen(componentId, link, t(link))
            }}>
              <Text size={13}>{t(link)}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      ) : null}
    </View>
  )
}

const styles = createStyle({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  side: {
    width: 96,
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 8,
  },
  sideRight: {
    width: 96,
    height: '100%',
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingRight: 12,
  },
  title: {
    flex: 1,
    textAlign: 'center',
  },
  links: {
    paddingHorizontal: 12,
    paddingBottom: 8,
    gap: 8,
  },
  link: {
    height: 30,
    paddingHorizontal: 12,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
})

export default Header
