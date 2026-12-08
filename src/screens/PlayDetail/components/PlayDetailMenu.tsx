import React, { useMemo, useRef, useImperativeHandle, forwardRef, useState } from 'react'
import { useI18n } from '@/lang'
import Menu, { type MenuType, type Position, type Menus } from '@/components/common/Menu'
import {useSettingValue} from "@/store/setting/hook.ts";

export interface SelectInfo {
  musicInfo: LX.Music.MusicInfo
}

const initSelectInfo = {}

export interface PlayDetailMenuProps {
  onAdd: (selectInfo: SelectInfo) => void
  onDownload: (selectInfo: SelectInfo) => void
  onDislikeMusic: (selectInfo: SelectInfo) => void
  onArtistDetail: (selectInfo: SelectInfo) => void
  onAlbumDetail: (selectInfo: SelectInfo) => void
  onSimilarSongs: (selectInfo: SelectInfo) => void
  onPlayMv: (selectInfo: SelectInfo) => void
  onClearCache: (selectInfo: SelectInfo) => void
}

export interface PlayDetailMenuType {
  show: (selectInfo: SelectInfo, position: Position) => void;
}

export type { Position }

export default forwardRef<PlayDetailMenuType, PlayDetailMenuProps>((props, ref) => {
  const t = useI18n();
  const [visible, setVisible] = useState(false);
  const menuRef = useRef<MenuType>(null);
  const selectInfoRef = useRef<SelectInfo>(initSelectInfo as SelectInfo);

  const menuSetting = {
    playMV: useSettingValue('menu.playMV'),
  }

  useImperativeHandle(ref, () => ({
    show(selectInfo, position) {
      selectInfoRef.current = selectInfo;
      if (visible) {
        menuRef.current?.show(position);
      } else {
        setVisible(true);
        requestAnimationFrame(() => {
          menuRef.current?.show(position);
        });
      }
    },
  }));

  const menus = useMemo((): Menus => {
    const musicInfo = selectInfoRef.current.musicInfo;
    const menuItems: Menus[number][] = [];
    menuItems.push({ action: 'download', label: t('download') });

    if (musicInfo?.source === 'wy') {
      menuItems.push({ action: 'artistDetail', label: t('artist_detail') });
      menuItems.push({ action: 'albumDetail', label: t('album_detail') });
      menuItems.push({ action: 'similarSongs', label: '相似歌曲' });

      if (musicInfo.meta.mv && menuSetting.playMV) {
        menuItems.push({ action: 'playMv', label: '播放MV' })
      }
    }

    if (musicInfo?.source === 'tx') {
      menuItems.push({ action: 'artistDetail', label: t('artist_detail') });
      menuItems.push({ action: 'albumDetail', label: t('album_detail') });
      menuItems.push({ action: 'similarSongs', label: '相似歌曲' });
      if (musicInfo.meta.vid && menuSetting.playMV) {
        menuItems.push({ action: 'playMv', label: '播放MV' })
      }
    }

    if (musicInfo?.source === 'kg') {
      menuItems.push({ action: 'artistDetail', label: t('artist_detail') });
      menuItems.push({ action: 'albumDetail', label: t('album_detail') });
      if (menuSetting.playMV) {
        menuItems.push({ action: 'playMv', label: '播放MV' })
      }
    }

    menuItems.push({ action: 'clearCache', label: t('clear_music_cache') });

    return menuItems;
  }, [t, selectInfoRef.current.musicInfo, menuSetting]);

  const handleMenuPress = ({ action }: (typeof menus)[number]) => {
    const selectInfo = selectInfoRef.current;
    switch (action) {
      case 'download':
        props.onDownload(selectInfo);
        break;
      case 'playMv':
        props.onPlayMv(selectInfo);
        break;
      case 'artistDetail':
        props.onArtistDetail(selectInfo);
        break;
      case 'albumDetail':
        props.onAlbumDetail(selectInfo);
        break;
      case 'similarSongs':
        props.onSimilarSongs(selectInfo);
        break;
      case 'clearCache':
        props.onClearCache(selectInfo);
        break;
      default:
        break;
    }
  };

  return visible ? <Menu ref={menuRef} menus={menus} onPress={handleMenuPress} /> : null;
});
