// import { useEffect, useState } from 'react'
import { View, Dimensions, Platform } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import ImageBackground from '@/components/common/ImageBackground'
import { useWindowSize } from '@/utils/hooks'
import { useMemo } from 'react'
import { scaleSizeAbsHR } from '@/utils/pixelRatio'
import { defaultHeaders } from './common/Image'
import SizeView from './SizeView'
import { useBgPic } from '@/store/common/hook'

import { useSettingValue } from '@/store/setting/hook'
interface Props {
  children: React.ReactNode
  // 铺在背景图之上、不受内容左右内边距影响。导航栏放这里，背景图才能透出来。
  header?: React.ReactNode
  footer?: React.ReactNode
  // 首页把播放条留在蒙层外面，蒙层就不要铺满整列。
  washContent?: boolean
}

// const BLUR_RADIUS = Math.max(scaleSizeAbsHR(18), 10)

export default ({ children, header, footer, washContent = true }: Props) => {
  const theme = useTheme();
  const windowSize = useWindowSize();
  const dynamicPic = useBgPic();
  const customBgPicPath = useSettingValue('theme.customBgPicPath');
  // 图片主题在 Android 上用主题自带的背景图。动态封面是网络图，会先闪白，
  // 再盖一层近白，把选中的图片主题色盖掉。
  const themeHasImage = Platform.OS === 'android' && !!theme['bg-image']
  const pic = customBgPicPath || (themeHasImage ? null : dynamicPic);
  // 主题图不虚化。底色变淡是主题自己的半透明蒙层 c-main-background（例如白色 80%）。
  const washThemeImage = themeHasImage && !pic
  const picOpacity = useSettingValue('theme.picOpacity');
  const blur = useSettingValue('theme.blur');
  // const BLUR_RADIUS = Math.max(scaleSizeAbsHR(blur), 10)
  const BLUR_RADIUS = blur

  const contentComponent = useMemo(() => {
    // Use screen dimensions for background to cover cutout/notch area in edge-to-edge mode
    const screenSize = Dimensions.get('screen');
    const windowDims = Dimensions.get('window');
    const bgWidth = Math.max(screenSize.width, windowSize.width);
    const bgHeight = Math.max(screenSize.height, windowSize.height);

    const wash = (washThemeImage && washContent) || (!pic && !washThemeImage)
      ? theme['c-main-background']
      : undefined

    return (
      <View style={{ flex: 1 }}>
        <ImageBackground
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            height: bgHeight,
            width: bgWidth,
          }}
          source={pic ? { uri: pic, headers: defaultHeaders } : theme['bg-image']}
          resizeMode="cover"
          fadeDuration={0}
          blurRadius={pic ? BLUR_RADIUS : undefined}
        >
          {pic ? (
            <View
              style={{
                flex: 1,
                flexDirection: 'column',
                backgroundColor: theme['c-content-background'],
                opacity: picOpacity / 100,
              }}
            ></View>
          ) : null}
        </ImageBackground>
        <View style={{ flex: 1, backgroundColor: wash }}>
          {header}
          <View
            style={{
              flex: 1,
              flexDirection: 'column',
              // 全局左右内收：所有屏幕内容稍离屏幕边缘（背景图仍全屏不受影响）
              paddingHorizontal: 6,
            }}
          >
            {children}
          </View>
        </View>
        {footer}
      </View>
    );
  }, [washContent, washThemeImage, children, footer, header, pic, theme, windowSize.height, windowSize.width, BLUR_RADIUS, picOpacity]);

  return (
    <>
      <SizeView />
      {contentComponent}
    </>
  );
}
