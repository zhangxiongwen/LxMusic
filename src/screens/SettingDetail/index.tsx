import { useEffect, useState } from 'react'
import { ScrollView } from 'react-native'
import PageContent from '@/components/PageContent'
import { setComponentId } from '@/core/common'
import { COMPONENT_IDS } from '@/config/constant'
import { usePushedNavBar } from '@/navigation/pushedPage'
import { subscribeScrollLock } from '@/utils/scrollLock'
import { createStyle } from '@/utils/tools'
import type { SettingScreenIds } from '@/screens/Home/Views/Setting/Main'

import Basic from '@/screens/Home/Views/Setting/settings/Basic'
import Player from '@/screens/Home/Views/Setting/settings/Player'
import Search from '@/screens/Home/Views/Setting/settings/Search'
import List from '@/screens/Home/Views/Setting/settings/List'
import Download from '@/screens/Home/Views/Setting/settings/Download'
import Backup from '@/screens/Home/Views/Setting/settings/Backup'
import Other from '@/screens/Home/Views/Setting/settings/Other'
import About from '@/screens/Home/Views/Setting/settings/About'
import ThemeScreen from '@/screens/Home/Views/Setting/settings/ThemeScreen'
import PlatformScreen from '@/screens/Home/Views/Setting/settings/PlatformScreen'

const Screen = ({ id }: { id: SettingScreenIds }) => {
  switch (id) {
    case 'theme':
      return <ThemeScreen />
    case 'platform':
      return <PlatformScreen />
    case 'player':
      return <Player />
    case 'search':
      return <Search />
    case 'list':
      return <List />
    case 'download':
      return <Download />
    case 'backup':
      return <Backup />
    case 'other':
      return <Other />
    case 'about':
      return <About />
    case 'basic':
      return <Basic />
  }
}

export default ({ componentId, screenId, title }: { componentId: string, screenId: SettingScreenIds, title: string }) => {
  const [scrollLocked, setScrollLocked] = useState(false)
  usePushedNavBar(componentId, title)

  useEffect(() => {
    setComponentId(COMPONENT_IDS.settingDetail, componentId)
  }, [componentId])

  useEffect(() => subscribeScrollLock(setScrollLocked), [])

  return (
    <PageContent>
      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="always"
        scrollEnabled={!scrollLocked}
      >
        <Screen id={screenId} />
      </ScrollView>
    </PageContent>
  )
}

const styles = createStyle({
  page: {
    flex: 1,
  },
  content: {
    paddingBottom: 24,
  },
})
