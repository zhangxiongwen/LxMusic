import { memo, useCallback, useEffect } from 'react';
import { View, FlatList } from 'react-native';
import PageContent from '@/components/PageContent';
import ListItem from './ListItem';
import PushedNavBar from '@/navigation/PushedNavBar';
import DownloadPathBar from './DownloadPathBar';
import { useDownloadTasks } from '@/store/download/hook';
import { createStyle } from '@/utils/tools';
import { setComponentId } from '@/core/common';
import { removeTask } from '@/core/download';
import { COMPONENT_IDS } from '@/config/constant';

export default memo(({ componentId, title = '下载管理' }: { componentId: string, title?: string }) => {
  useEffect(() => {
    setComponentId(COMPONENT_IDS.DOWNLOAD_MANAGER, componentId);
  }, [componentId]);

  const tasks = useDownloadTasks();

  const handleRemove = useCallback((id: string) => {
    removeTask(id);
  }, []);

  return (
    <PageContent header={<PushedNavBar componentId={componentId} title={title} />}>
      <View style={styles.container}>
        <DownloadPathBar />
        <FlatList
          data={tasks}
          renderItem={({ item }) => (
            <ListItem
              task={item}
              onRemove={handleRemove}
            />
          )}
          keyExtractor={item => item.id}
        />
      </View>
    </PageContent>
  );
});

const styles = createStyle({
  container: {
    flex: 1,
  },
});
