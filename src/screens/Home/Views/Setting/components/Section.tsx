import { View } from 'react-native'
import { createStyle } from '@/utils/tools'

interface Props {
  title: string
  children: React.ReactNode | React.ReactNode[]
  sectionId: keyof LX.AppSetting['common.sectionExpandedStatus']
}

export default ({ children }: Props) => {
  return <View style={styles.container}>{children}</View>
}

const styles = createStyle({
  container: {
    paddingTop: 4,
    paddingBottom: 12,
  },
})
