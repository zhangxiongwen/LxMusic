import { Dimensions } from 'react-native'
import { type Options } from 'react-native-navigation'

const DURATION = 280

const easeOut = { type: 'decelerate' as const, factor: 1.2 }

// 只滑新页面。底下那一页如果跟着挪，两张全屏背景图会一起重绘，
// 模拟器一忙就会卡一下，新页面还没画完时再闪一帧。
export const iosLikeStackAnimations = (): NonNullable<Options['animations']> => {
  const width = Dimensions.get('window').width
  const slide = { duration: DURATION, interpolation: easeOut }

  return {
    push: {
      waitForRender: true,
      content: {
        enter: { translationX: { from: width, to: 0, ...slide } },
      },
    },
    pop: {
      content: {
        exit: { translationX: { from: 0, to: width, ...slide } },
      },
    },
  }
}
