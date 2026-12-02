import { NativeModules, Platform, type NativeModule } from 'react-native'

export type CarPlayListItem = {
  id: string
  name: string
  singer: string
}

export const CARPLAY_LIST_KEYS = {
  love: 'love',
  default: 'default',
  history: 'history',
} as const

type CarPlayModuleType = NativeModule & {
  updateLoveList: (items: CarPlayListItem[]) => void
  updateDefaultList: (items: CarPlayListItem[]) => void
  updateHistoryList: (items: CarPlayListItem[]) => void
  refreshCarPlayUI: () => void
  showNowPlayingTab: () => void
  isCarPlayConnected: () => Promise<boolean>
}

export const CarPlayModule: CarPlayModuleType | null =
  Platform.OS === 'ios' ? (NativeModules.CarPlayModule as CarPlayModuleType) : null