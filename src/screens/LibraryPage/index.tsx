import { useEffect } from 'react'
import { View } from 'react-native'
import PageContent from '@/components/PageContent'
import { setComponentId } from '@/core/common'
import { COMPONENT_IDS } from '@/config/constant'
import PushedNavBar from '@/navigation/PushedNavBar'
import SettingList from '@/screens/Home/Views/Setting/Vertical'
import Mylist from '@/screens/Home/Views/Mylist'
import PlayHistory from '@/screens/Home/Views/PlayHistory'
import LocalDownload from '@/screens/Home/Views/LocalDownload'
import WebDAV from '@/screens/Home/Views/WebDAV'
import FollowedArtists from '@/screens/Home/Views/FollowedArtists'
import SubscribedAlbums from '@/screens/Home/Views/SubscribedAlbums'
import TxPlaylist from '@/screens/Home/Views/TxPlaylist'
import KgPlaylist from '@/screens/Home/Views/KgPlaylist'
import MyPlaylist from '@/screens/Home/Views/MyPlaylist'
import DailyRec from '@/screens/Home/Views/DailyRec'
import TXDailyRec from '@/screens/Home/Views/DailyRec/TXDailyRec'
import KgDailyRec from '@/screens/Home/Views/KgDailyRec'
import Leaderboard from '@/screens/Home/Views/Leaderboard'
import { noteLibraryPage } from './state'
import { navigations } from '@/navigation'
import MusicList from '@/screens/Home/Views/Mylist/MusicList'
import PlayerBar from '@/components/player/PlayerBar'

export type LibraryPageId =
  | 'nav_setting'
  | 'lists'
  | 'nav_play_history'
  | 'nav_local_download'
  | 'nav_webdav'
  | 'nav_followed_artists'
  | 'nav_subscribed_albums'
  | 'nav_tx_playlist'
  | 'nav_kg_playlist'
  | 'nav_my_playlist'
  | 'nav_daily_rec'
  | 'nav_tx_daily_rec'
  | 'nav_kg_daily_rec'
  | 'nav_top'
  | 'user_list'

const PLAYER_PAGES = new Set<LibraryPageId>([
  'user_list',
  'lists',
  'nav_play_history',
  'nav_local_download',
  'nav_daily_rec',
  'nav_tx_daily_rec',
  'nav_kg_daily_rec',
  'nav_top',
])

const Body = ({ pageId, listId }: { pageId: LibraryPageId, listId?: string }) => {
  switch (pageId) {
    case 'nav_setting':
      return <SettingList />
    case 'lists':
      return <Mylist />
    case 'nav_play_history':
      return <PlayHistory />
    case 'nav_local_download':
      return <LocalDownload />
    case 'nav_webdav':
      return <WebDAV />
    case 'nav_followed_artists':
      return <FollowedArtists />
    case 'nav_subscribed_albums':
      return <SubscribedAlbums />
    case 'nav_tx_playlist':
      return <TxPlaylist />
    case 'nav_kg_playlist':
      return <KgPlaylist />
    case 'nav_my_playlist':
      return <MyPlaylist />
    case 'nav_daily_rec':
      return <DailyRec />
    case 'nav_tx_daily_rec':
      return <TXDailyRec />
    case 'nav_kg_daily_rec':
      return <KgDailyRec />
    case 'nav_top':
      return <Leaderboard />
    case 'user_list':
      return listId ? <MusicList listId={listId} hideHeader /> : null
  }
}

export default ({ componentId, pageId, title, listId }: { componentId: string, pageId: LibraryPageId, title: string, listId?: string }) => {
  const right = pageId === 'nav_local_download'
    ? { id: 'openDownloadManager', text: '下载管理', onPress: () => { navigations.pushDownloadManagerScreen(componentId) } }
    : undefined

  useEffect(() => {
    setComponentId(COMPONENT_IDS.libraryPage, componentId)
    noteLibraryPage(pageId)
    return () => {
      noteLibraryPage(null)
    }
  }, [componentId, pageId])

  return (
    <PageContent header={<PushedNavBar componentId={componentId} title={title} right={right} />}>
      <View style={{ flex: 1 }}>
        <Body pageId={pageId} listId={listId} />
      </View>
      {PLAYER_PAGES.has(pageId) ? <PlayerBar /> : null}
    </PageContent>
  )
}
