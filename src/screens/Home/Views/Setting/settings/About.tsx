import { memo } from 'react'
import { View, TouchableOpacity, Image } from 'react-native'

import Section from '../components/Section'

import { createStyle, openUrl } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import Text from '@/components/common/Text'

export default memo(() => {
  const theme = useTheme()
  const t = useI18n()
  const openHomePage = () => {
    void openUrl('https://github.com/zhangxiongwen/LxMusic')
  }
  const openUpstreamIos = () => {
    void openUrl('https://github.com/Q-1515/lx-music-mobile/tree/ios-adaptation')
  }
  const openUpstreamDebug = () => {
    void openUrl('https://github.com/WalnutBai/lx-lxwalnut-music-mobile/tree/main-debug')
  }
  const openPrevious = () => {
    void openUrl('https://github.com/1970905901/LX-Y-Music-IOS')
  }

  const textLinkStyle = {
    ...styles.text,
    textDecorationLine: 'underline',
    color: theme['c-primary-font'],
  } as const

  return (
    <Section title={t('setting_about')} sectionId="setting_about">
      <View style={styles.part}>
        <Text style={styles.text}>
          本项目是 LX Music 的 iOS 适配版。在保留原有听歌能力的基础上，对界面和操作做了适配，交互更接近常见音乐播放器的使用习惯。
        </Text>
      </View>
      <View style={styles.part}>
        <Text style={styles.text}>本软件(LX Music)完全免费，代码已开源。开源地址：</Text>
        <TouchableOpacity onPress={openHomePage}>
          <Text style={textLinkStyle}>https://github.com/zhangxiongwen/LxMusic</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.part}>
        <Text style={styles.text}>
          由于软件开发的初衷仅是为了对新技术的学习与研究，因此软件直至停止维护都将会一直保持纯净。
        </Text>
      </View>
      <View style={styles.part}>
        <Text style={styles.text}>
          目前本项目的原始发布地址<Text style={styles.boldText}>只有 GitHub</Text>
          ，其他渠道均为第三方转载发布，可信度请自行鉴别。
        </Text>
      </View>
      <View style={styles.part}>
        <Text style={styles.boldText}>致谢</Text>
        <Text style={styles.text}>
          本软件基于以下上游项目构建，在此致以诚挚的感谢：
        </Text>
        <TouchableOpacity onPress={openUpstreamIos}>
          <Text style={textLinkStyle}>https://github.com/Q-1515/lx-music-mobile/tree/ios-adaptation</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={openUpstreamDebug}>
          <Text style={textLinkStyle}>https://github.com/WalnutBai/lx-lxwalnut-music-mobile/tree/main-debug</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={openPrevious}>
          <Text style={textLinkStyle}>https://github.com/1970905901/LX-Y-Music-IOS</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.part}>
        <Text style={styles.boldText}>赞赏支持</Text>
        <Text style={styles.text}>
          若你觉得本软件不错，欢迎赞赏支持开发者：
        </Text>
        <Image
          source={require('@/resources/images/reward-qrcode.jpg')}
          style={styles.rewardImage}
          resizeMode="contain"
        />
      </View>
    </Section>
  )
})

const styles = createStyle({
  part: {
    marginLeft: 15,
    marginRight: 15,
    marginBottom: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  text: {
    fontSize: 14,
    textAlignVertical: 'bottom',
  },
  boldText: {
    fontSize: 14,
    fontWeight: 'bold',
    textAlignVertical: 'bottom',
  },
  throughText: {
    fontSize: 14,
    textDecorationLine: 'line-through',
    textAlignVertical: 'bottom',
  },
  btn: {
    flexDirection: 'row',
  },
  rewardImage: {
    width: 220,
    height: 220,
    marginTop: 10,
    alignSelf: 'center',
  },
})
