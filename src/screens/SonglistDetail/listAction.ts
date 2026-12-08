import { createList, setTempList } from '@/core/list'
import { playList } from '@/core/player/player'
import { getListDetail, getListDetailAll } from '@/core/songlist'
import { LIST_IDS } from '@/config/constant'
import listState from '@/store/list/state'
import syncSourceList from '@/core/syncSourceList'
import { confirmDialog, toMD5, toast } from '@/utils/tools'
import { type Source } from '@/store/songlist/state'

const getListId = (id: string, source: LX.OnlineSource) => `${source}__${id}`

export const handlePlay = async (
  id: string,
  source: Source,
  list?: LX.Music.MusicInfoOnline[],
  index = 0
) => {
  const listId = getListId(id, source)
  let isPlayingList = false
  // console.log(list)
  if (!list?.length) {
    try {
      list = (await getListDetail(id, source, 1)).list
    } catch (err) {
      console.error('[handlePlay] 获取歌单详情失败:', err)
      toast('获取歌单失败，请稍后重试')
      return
    }
  }
  if (list?.length) {
    await setTempList(listId, [...list])
    void playList(LIST_IDS.TEMP, index)
    isPlayingList = true
  }
  try {
    const fullList = await getListDetailAll(source, id)
    if (!fullList.length) return
    if (isPlayingList) {
      if (listState.tempListMeta.id == listId) {
        await setTempList(listId, [...fullList])
      }
    } else {
      await setTempList(listId, [...fullList])
      void playList(LIST_IDS.TEMP, index)
    }
  } catch (err) {
    console.error('[handlePlay] 获取完整歌单失败:', err)
    if (!isPlayingList) {
      toast('获取歌单失败，请稍后重试')
    }
  }
}

export const handleCollect = async (id: string, source: Source, name: string) => {
  const listId = getListId(id, source)
  const localId = `${source}_${toMD5(listId)}`
  const targetList = listState.userList.find((l) => l.id === localId || (l.source === source && (l.sourceListId === id || l.sourceListId === listId)))
  if (targetList) {
    const confirm = await confirmDialog({
      message: global.i18n.t('duplicate_list_tip', { name: targetList.name }),
      cancelButtonText: global.i18n.t('list_import_part_button_cancel'),
      confirmButtonText: global.i18n.t('confirm_button_text'),
    })
    if (!confirm) return
    try {
      await syncSourceList(targetList)
      toast('歌单已更新')
    } catch (err: any) {
      toast(err?.message || '更新失败')
    }
    return
  }

  toast('正在收藏歌单…')
  try {
    const list = await getListDetailAll(source, id)
    if (!list.length) {
      toast('歌单是空的，收藏失败')
      return
    }
    await createList({
      name,
      id: localId,
      list,
      source,
      sourceListId: id,
    })
    toast(global.i18n.t('collect_success'))
  } catch (err: any) {
    toast(err?.message || '收藏失败')
  }
}
