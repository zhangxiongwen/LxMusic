import { useEffect, useRef } from 'react'
import { Animated, Easing, TouchableOpacity, View } from 'react-native'
import Svg, { Circle, Path, Rect } from 'react-native-svg'
import { useIsPlay, useProgress } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import { playNext, playPrev, togglePlay } from '@/core/player/player'
import { useHorizontalMode } from '@/utils/hooks'
import { scaleSizeH, scaleSizeW } from '@/utils/pixelRatio'

const ICON = scaleSizeW(22)
const PLAY_ICON = scaleSizeW(20)
const RING = scaleSizeW(32)
const STROKE = scaleSizeW(2.1)
const SIDE_PAD = scaleSizeW(7)
const NEXT_INK = ICON * (18.9 - 5.2) / 24
const LIST_INK = ICON * (20 - 4) / 24
const RADIUS = (RING - STROKE) / 2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

const AnimatedCircle = Animated.createAnimatedComponent(Circle)

const PlayIcon = ({ color }: { color: string }) => (
  <Svg width={PLAY_ICON} height={PLAY_ICON} viewBox="0 0 24 24">
    <Path d="M7.33 4.2v15.6L21.33 12 7.33 4.2z" fill={color} />
  </Svg>
)

const PauseIcon = ({ color }: { color: string }) => (
  <Svg width={PLAY_ICON} height={PLAY_ICON} viewBox="0 0 24 24">
    <Rect x="6" y="4.5" width="4" height="15" rx="1.2" fill={color} />
    <Rect x="14" y="4.5" width="4" height="15" rx="1.2" fill={color} />
  </Svg>
)

const NextIcon = ({ color }: { color: string }) => (
  <Svg width={ICON} height={ICON} viewBox="0 0 24 24">
    <Path d="M5.2 5.4v13.2L15.4 12 5.2 5.4z" fill={color} />
    <Rect x="16.6" y="5.4" width="2.3" height="13.2" rx="1" fill={color} />
  </Svg>
)

const PrevIcon = ({ color }: { color: string }) => (
  <Svg width={ICON} height={ICON} viewBox="0 0 24 24">
    <Path d="M18.8 5.4v13.2L8.6 12 18.8 5.4z" fill={color} />
    <Rect x="5.1" y="5.4" width="2.3" height="13.2" rx="1" fill={color} />
  </Svg>
)

export const PlaylistIcon = ({ color, size = ICON }: { color: string, size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Rect x="4" y="5.2" width="16" height="2" rx="1" fill={color} />
    <Rect x="4" y="11" width="16" height="2" rx="1" fill={color} />
    <Rect x="4" y="16.8" width="10" height="2" rx="1" fill={color} />
  </Svg>
)

const handlePlayPrev = () => {
  void playPrev()
}
const handlePlayNext = () => {
  void playNext()
}

const PlayPrevBtn = () => {
  const theme = useTheme()
  return (
    <TouchableOpacity style={styles.nextBtn} activeOpacity={0.5} onPress={handlePlayPrev}>
      <PrevIcon color={String(theme['c-button-font'])} />
    </TouchableOpacity>
  )
}

const PlayNextBtn = () => {
  const theme = useTheme()
  return (
    <TouchableOpacity style={styles.nextBtn} activeOpacity={0.5} onPress={handlePlayNext}>
      <NextIcon color={String(theme['c-button-font'])} />
    </TouchableOpacity>
  )
}

const TogglePlayBtn = () => {
  const isPlay = useIsPlay()
  const theme = useTheme()
  const { progress } = useProgress()
  const progressAnim = useRef(new Animated.Value(progress)).current

  useEffect(() => {
    const current = (progressAnim as unknown as { _value: number })._value ?? 0
    const isJump = Math.abs(progress - current) > 0.05
    Animated.timing(progressAnim, {
      toValue: progress,
      duration: isJump ? 180 : 900,
      easing: Easing.linear,
      useNativeDriver: false,
    }).start()
  }, [progress, progressAnim])

  const dashOffset = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [CIRCUMFERENCE, 0],
  })
  const iconColor = String(theme['c-button-font'])

  return (
    <TouchableOpacity style={styles.playBtn} activeOpacity={0.6} onPress={togglePlay}>
      <View style={styles.ring}>
        <View style={styles.ringRotate}>
          <Svg width={RING} height={RING}>
            <Circle
              cx={RING / 2}
              cy={RING / 2}
              r={RADIUS}
              stroke={theme.isDark ? '#3A3A3C' : '#E4E4E6'}
              strokeWidth={STROKE}
              fill="none"
            />
            <AnimatedCircle
              cx={RING / 2}
              cy={RING / 2}
              r={RADIUS}
              stroke={String(theme['c-primary-font'])}
              strokeWidth={STROKE}
              fill="none"
              strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
              strokeDashoffset={dashOffset}
              strokeLinecap="round"
            />
          </Svg>
        </View>
        <View style={styles.playIcon}>
          {isPlay ? <PauseIcon color={iconColor} /> : <PlayIcon color={iconColor} />}
        </View>
      </View>
    </TouchableOpacity>
  )
}

export default ({ onShowPlaylist }: { onShowPlaylist?: () => void }) => {
  const isHorizontalMode = useHorizontalMode()
  const theme = useTheme()
  return (
    <>
      {isHorizontalMode ? <PlayPrevBtn /> : null}
      <TogglePlayBtn />
      <PlayNextBtn />
      {onShowPlaylist ? (
        <TouchableOpacity style={styles.listBtn} activeOpacity={0.5} onPress={onShowPlaylist}>
          <PlaylistIcon color={String(theme['c-button-font'])} />
        </TouchableOpacity>
      ) : null}
    </>
  )
}

const styles = {
  playBtn: {
    width: RING + SIDE_PAD * 2,
    height: scaleSizeH(40),
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
  },
  nextBtn: {
    width: NEXT_INK + SIDE_PAD * 2,
    height: scaleSizeH(40),
    marginLeft: scaleSizeW(3),
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
  },
  listBtn: {
    width: LIST_INK + SIDE_PAD * 2,
    height: scaleSizeH(40),
    marginLeft: scaleSizeW(3),
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
  },
  ring: {
    width: RING,
    height: RING,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringRotate: {
    transform: [{ rotate: '-90deg' }],
  },
  playIcon: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
}
