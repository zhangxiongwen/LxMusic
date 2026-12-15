import { useEffect, useRef } from 'react'
import { Animated, Easing, StyleSheet, TouchableOpacity } from 'react-native'
import { navigations } from '@/navigation'
import { useIsProgressing, usePlayerMusicInfo } from '@/store/player/hook'
import { scaleSizeH } from '@/utils/pixelRatio'
import commonState from '@/store/common/state'
import playerState from '@/store/player/state'
import { LIST_IDS } from '@/config/constant'
import Image from '@/components/common/Image'
import { useCallback } from 'react'
import { setLoadErrorPicUrl, setMusicInfo } from '@/core/player/playInfo'

const PIC_HEIGHT = scaleSizeH(38)

const styles = StyleSheet.create({
  image: {
    width: PIC_HEIGHT,
    height: PIC_HEIGHT,
    borderRadius: PIC_HEIGHT / 2,
    backgroundColor: '#E8E8EA',
  },
})

const TURN_MS = 16000
const spin = new Animated.Value(0)
let coverSpinning = false
let coverSongId = ''
let resettingCover = false
let wantCoverSpin = false
let spinToken = 0

const setCoverSpinning = (next: boolean) => {
  if (next) {
    if (resettingCover || coverSpinning) return
    coverSpinning = true
    const token = spinToken
    const turn = () => {
      if (!coverSpinning || token !== spinToken) return
      const current = ((spin as unknown as { _value: number })._value ?? 0) % 360
      spin.setValue(current)
      Animated.timing(spin, {
        toValue: current + 360,
        duration: TURN_MS,
        easing: Easing.linear,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished && coverSpinning && token === spinToken) turn()
      })
    }
    turn()
    return
  }
  if (!coverSpinning) return
  coverSpinning = false
  spin.stopAnimation()
}

const resetCoverSpin = (songId: string) => {
  if (!songId || songId === coverSongId) return
  coverSongId = songId
  const token = ++spinToken
  coverSpinning = false
  resettingCover = true
  spin.stopAnimation(() => {
    if (token !== spinToken) return
    spin.setValue(0)
    resettingCover = false
    setCoverSpinning(wantCoverSpin)
  })
}

export default ({ isHome }: { isHome: boolean }) => {
  const musicInfo = usePlayerMusicInfo()
  const isProgressing = useIsProgressing()
  const longPressedRef = useRef(false)

  useEffect(() => {
    wantCoverSpin = isProgressing
    if (musicInfo.id) resetCoverSpin(musicInfo.id)
    if (!resettingCover) setCoverSpinning(isProgressing)
  }, [isProgressing, musicInfo.id])

  const rotate = spin.interpolate({
    inputRange: [0, 360],
    outputRange: ['0deg', '360deg'],
  })

  const handlePress = () => {
    if (longPressedRef.current) {
      longPressedRef.current = false
      return
    }
    if (!musicInfo.id) return
    navigations.pushPlayDetailScreen(commonState.componentIds[commonState.componentIds.length - 1]?.id!)
  }

  const handleLongPress = () => {
    longPressedRef.current = true
    if (!isHome) return
    const listId = playerState.playMusicInfo.listId
    if (!listId || listId == LIST_IDS.DOWNLOAD) return
    global.app_event.jumpListPosition()
  }

  const handleError = useCallback((url: string | number) => {
    setLoadErrorPicUrl(url as string)
    setMusicInfo({
      pic: null,
    })
  }, [])

  return (
    <TouchableOpacity onLongPress={handleLongPress} onPress={handlePress} activeOpacity={0.7}>
      <Animated.View style={{ transform: [{ rotate }] }}>
        <Image
          url={musicInfo.pic}
          style={styles.image}
          onError={handleError}
        />
      </Animated.View>
    </TouchableOpacity>
  )
}

// const styles = StyleSheet.create({
//   playInfoImg: {

//   },
// })
