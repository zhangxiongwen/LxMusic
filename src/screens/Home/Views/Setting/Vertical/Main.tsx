import { Image, Pressable, ScrollView, View } from 'react-native'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { createStyle } from '@/utils/tools'
import { scaleSizeW } from '@/utils/pixelRatio'
import { navigations } from '@/navigation'
import commonState from '@/store/common/state'
import { COMPONENT_IDS } from '@/config/constant'
import { SETTING_SCREENS, type SettingScreenIds } from '../Main'

export default () => {
  const theme = useTheme()
  const t = useI18n()

  const openDetail = (id: SettingScreenIds) => {
    const componentId = commonState.componentIds[commonState.componentIds.length - 1]?.id
      ?? commonState.componentIds.find(item => item.name === COMPONENT_IDS.home)?.id
    if (!componentId) return
    navigations.pushSettingDetailScreen(componentId, id, t(`setting_${id}`))
  }

  const logoSize = scaleSizeW(76)

  return (
    <ScrollView style={styles.page} keyboardShouldPersistTaps="always">
      <View style={styles.brand}>
        <Image
          source={require('@/resources/images/app-logo.png')}
          style={{ width: logoSize, height: logoSize, borderRadius: Math.round(logoSize * 0.22) }}
        />
        <Text size={15} style={styles.slogan}>自由聆听，音乐无界！</Text>
      </View>
      {SETTING_SCREENS.map((id, index) => (
        <Pressable
          key={id}
          style={[
            styles.row,
            index > 0 ? { borderTopColor: theme['c-border-background'], borderTopWidth: 0.5 } : null,
          ]}
          onPress={() => { openDetail(id) }}
        >
          <Text size={16}>{t(`setting_${id}`)}</Text>
          <Icon name="chevron-right" size={16} color={theme['c-font-label']} />
        </Pressable>
      ))}
    </ScrollView>
  )
}

const styles = createStyle({
  page: {
    flex: 1,
  },
  brand: {
    alignItems: 'center',
    paddingTop: 28,
    paddingBottom: 18,
  },
  slogan: {
    marginTop: 12,
  },
  row: {
    minHeight: 52,
    paddingLeft: 16,
    paddingRight: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
})
