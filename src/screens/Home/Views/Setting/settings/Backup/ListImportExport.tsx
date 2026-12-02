import ChoosePath, { type ChoosePathType } from '@/components/common/ChoosePath'
import Text from '@/components/common/Text'
import { LXM_FILE_EXT_RXP } from '@/config/constant'
import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import { ActivityIndicator, Modal, Platform, StyleSheet, View } from 'react-native'
import { selectFile, shareFile, temporaryDirectoryPath } from '@/utils/fs'
import { handleExportList, handleExportListToFile, handleImportList } from './actions'
import { toast } from '@/utils/tools'
import { log } from '@/utils/log'

export interface SelectInfo {
  // listInfo: LX.List.MyListInfo
  // selectedList: LX.Music.MusicInfo[]
  // index: number
  // listId: string
  // single: boolean
  action: 'import' | 'export'
}
const initSelectInfo = {}

// export interface ListImportExportProps {
//   // onRename: (listInfo: LX.List.UserListInfo) => void
//   // onImport: (index: number) => void
//   // onExport: (listInfo: LX.List.MyListInfo) => void
//   // onSync: (listInfo: LX.List.UserListInfo) => void
//   // onRemove: (listInfo: LX.List.MyListInfo) => void
// }
export interface ListImportExportType {
  import: () => void
  export: () => void
}

export default forwardRef<ListImportExportType, {}>((props, ref) => {
  const [visible, setVisible] = useState(false)
  const [exporting, setExporting] = useState(false)
  const exportingRef = useRef(false)
  const choosePathRef = useRef<ChoosePathType>(null)
  const selectInfoRef = useRef<SelectInfo>(initSelectInfo as SelectInfo)

  useImperativeHandle(ref, () => ({
    import() {
      selectInfoRef.current.action = 'import'
      // iOS：导入备份文件使用系统原生文档选择器（UIDocumentPicker）
      if (Platform.OS === 'ios') {
        void selectFile({ extTypes: LXM_FILE_EXT_RXP })
          .then((res) => {
            if (res?.data) handleImportList(res.data)
          })
          .catch((err: any) => {
            if (err?.code === 'picker_cancelled') return
            // 原生选择器不可用或失败时回退到内置目录浏览器
            if (visible) {
              choosePathRef.current?.show({
                title: global.i18n.t('setting_backup_all_import_desc'),
                dirOnly: false,
                filter: LXM_FILE_EXT_RXP,
              })
            } else {
              setVisible(true)
              requestAnimationFrame(() => {
                choosePathRef.current?.show({
                  title: global.i18n.t('setting_backup_all_import_desc'),
                  dirOnly: false,
                  filter: LXM_FILE_EXT_RXP,
                })
              })
            }
          })
        return
      }
      if (visible) {
        choosePathRef.current?.show({
          title: global.i18n.t('setting_backup_all_import_desc'),
          dirOnly: false,
          filter: LXM_FILE_EXT_RXP,
        })
      } else {
        setVisible(true)
        requestAnimationFrame(() => {
          choosePathRef.current?.show({
            title: global.i18n.t('setting_backup_all_import_desc'),
            dirOnly: false,
            filter: LXM_FILE_EXT_RXP,
          })
        })
      }
    },
    export() {
      selectInfoRef.current.action = 'export'
      // iOS：先画出加载层，再在下一帧打包，避免大歌单把界面卡住
      if (Platform.OS === 'ios') {
        if (exportingRef.current) return
        exportingRef.current = true
        setExporting(true)
        const tempFile = `${temporaryDirectoryPath}/lx_backup.lxmc`
        const finish = () => {
          exportingRef.current = false
          setExporting(false)
        }
        void handleExportListToFile(tempFile)
          .then(async () => {
            finish()
            await new Promise((resolve) => { setTimeout(resolve, 80) })
            return shareFile(tempFile)
          })
          .then(() => toast(global.i18n.t('setting_backup_part_export_list_tip_success')))
          .catch((err: any) => {
            finish()
            if (err?.code === 'file_not_found') {
              toast(global.i18n.t('setting_backup_part_export_list_tip_failed'))
              return
            }
            log.error(err)
            toast(
              global.i18n.t('setting_backup_part_export_list_tip_failed') + ': ' + (err?.message ?? '')
            )
          })
        return
      }
      if (visible) {
        choosePathRef.current?.show({
          title: global.i18n.t('setting_backup_all_export_desc'),
          dirOnly: true,
          filter: LXM_FILE_EXT_RXP,
        })
      } else {
        setVisible(true)
        requestAnimationFrame(() => {
          choosePathRef.current?.show({
            title: global.i18n.t('setting_backup_all_export_desc'),
            dirOnly: true,
            filter: LXM_FILE_EXT_RXP,
          })
        })
      }
    },
  }))

  const onConfirmPath = (path: string) => {
    switch (selectInfoRef.current.action) {
      case 'import':
        handleImportList(path)
        break
      case 'export':
        handleExportList(path)
        break
    }
  }

  return (
    <>
      {visible ? <ChoosePath ref={choosePathRef} onConfirm={onConfirmPath} /> : null}
      <Modal visible={exporting} transparent animationType="fade" statusBarTranslucent>
        <View style={styles.mask}>
          <View style={styles.card}>
            <ActivityIndicator size="large" color="#111111" />
            <Text style={styles.tip} size={14}>{global.i18n.t('setting_backup_part_export_list_tip_zip')}</Text>
          </View>
        </View>
      </Modal>
    </>
  )
})

const styles = StyleSheet.create({
  mask: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  card: {
    width: 220,
    borderRadius: 12,
    paddingVertical: 22,
    paddingHorizontal: 16,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  tip: {
    marginTop: 12,
    textAlign: 'center',
  },
})
