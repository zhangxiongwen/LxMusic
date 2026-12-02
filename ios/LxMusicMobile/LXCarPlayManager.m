#import "LXCarPlayManager.h"

#import <CarPlay/CarPlay.h>
#import <UIKit/UIKit.h>

NSNotificationName const LXCarPlayDidConnectNotification = @"LXCarPlayDidConnectNotification";
NSNotificationName const LXCarPlayDidDisconnectNotification = @"LXCarPlayDidDisconnectNotification";

NSString * const LXCarPlayListKeyLove = @"love";
NSString * const LXCarPlayListKeyDefault = @"default";
NSString * const LXCarPlayListKeyHistory = @"history";

typedef struct {
  NSString *title;
  NSString *tabTitle;
  NSString *systemImage;
  NSString *emptyTitle;
  NSString *emptyDetail;
} LXCarPlayListMeta;

static LXCarPlayListMeta LXCarPlayMetaForKey(NSString *listKey) {
  if ([listKey isEqualToString:LXCarPlayListKeyDefault]) {
    return (LXCarPlayListMeta){
      .title = @"默认列表",
      .tabTitle = @"默认",
      .systemImage = @"music.note.list",
      .emptyTitle = @"默认列表为空",
      .emptyDetail = @"请在手机端添加歌曲",
    };
  }
  if ([listKey isEqualToString:LXCarPlayListKeyHistory]) {
    return (LXCarPlayListMeta){
      .title = @"播放历史",
      .tabTitle = @"历史",
      .systemImage = @"clock.fill",
      .emptyTitle = @"暂无播放历史",
      .emptyDetail = @"播放过的歌曲会出现在这里",
    };
  }
  return (LXCarPlayListMeta){
    .title = @"我的收藏",
    .tabTitle = @"收藏",
    .systemImage = @"heart.fill",
    .emptyTitle = @"暂无收藏歌曲",
    .emptyDetail = @"请在手机端添加收藏后自动同步",
  };
}

@interface LXCarPlayManager ()
@property (nonatomic, weak) CPInterfaceController *interfaceController API_AVAILABLE(ios(14.0));
@property (nonatomic, strong) NSMutableDictionary<NSString *, NSArray<NSDictionary *> *> *listItems;
@property (nonatomic, strong) NSMutableDictionary<NSString *, CPListTemplate *> *listTemplates API_AVAILABLE(ios(14.0));
@property (nonatomic, strong) CPTabBarTemplate *tabBarTemplate API_AVAILABLE(ios(14.0));
@property (nonatomic, strong) CPNowPlayingTemplate *nowPlayingTemplate API_AVAILABLE(ios(14.0));
@end

@implementation LXCarPlayManager

+ (instancetype)sharedManager {
  static LXCarPlayManager *manager;
  static dispatch_once_t onceToken;
  dispatch_once(&onceToken, ^{
    manager = [[LXCarPlayManager alloc] init];
    manager.listItems = [NSMutableDictionary dictionary];
    manager.listTemplates = [NSMutableDictionary dictionary];
    manager.listItems[LXCarPlayListKeyLove] = @[];
    manager.listItems[LXCarPlayListKeyDefault] = @[];
    manager.listItems[LXCarPlayListKeyHistory] = @[];
  });
  return manager;
}

- (BOOL)isCarPlayConnected API_AVAILABLE(ios(14.0)) {
  return self.interfaceController != nil;
}

- (void)setLoveListItems:(NSArray<NSDictionary *> *)items {
  [self setListItems:items forListKey:LXCarPlayListKeyLove];
}

- (void)setListItems:(NSArray<NSDictionary *> *)items forListKey:(NSString *)listKey {
  if (listKey.length == 0) {
    return;
  }
  self.listItems[listKey] = items != nil ? [items copy] : @[];
  if (@available(iOS 14.0, *)) {
    [self applyListUIUpdateForKey:listKey];
  }
}

- (void)attachInterfaceController:(CPInterfaceController *)interfaceController API_AVAILABLE(ios(14.0)) {
  self.interfaceController = interfaceController;
  [self reloadCarPlayUI];
  [[NSNotificationCenter defaultCenter] postNotificationName:LXCarPlayDidConnectNotification object:nil];
}

- (void)detachInterfaceController API_AVAILABLE(ios(14.0)) {
  self.interfaceController = nil;
  self.tabBarTemplate = nil;
  [self.listTemplates removeAllObjects];
  self.nowPlayingTemplate = nil;
  [[NSNotificationCenter defaultCenter] postNotificationName:LXCarPlayDidDisconnectNotification object:nil];
}

- (NSArray<NSDictionary *> *)itemsForListKey:(NSString *)listKey {
  NSArray<NSDictionary *> *items = self.listItems[listKey];
  return items != nil ? items : @[];
}

- (NSArray<CPListItem *> *)buildListItemsForKey:(NSString *)listKey API_AVAILABLE(ios(14.0)) {
  NSArray<NSDictionary *> *source = [self itemsForListKey:listKey];
  LXCarPlayListMeta meta = LXCarPlayMetaForKey(listKey);
  NSMutableArray<CPListItem *> *items = [NSMutableArray array];
  NSUInteger maxCount = MIN(source.count, 200);

  if (maxCount == 0) {
    CPListItem *emptyItem = [[CPListItem alloc] initWithText:meta.emptyTitle detailText:meta.emptyDetail];
    emptyItem.userInfo = @{ @"empty": @YES, @"listKey": listKey };
    [items addObject:emptyItem];
    return items;
  }

  for (NSUInteger index = 0; index < maxCount; index++) {
    NSDictionary *entry = source[index];
    NSString *musicId = [entry[@"id"] isKindOfClass:[NSString class]] ? entry[@"id"] : @"";
    NSString *title = [entry[@"name"] isKindOfClass:[NSString class]] ? entry[@"name"] : @"未知歌曲";
    NSString *singer = [entry[@"singer"] isKindOfClass:[NSString class]] ? entry[@"singer"] : @"";

    CPListItem *listItem = [[CPListItem alloc] initWithText:title detailText:singer];
    listItem.userInfo = @{ @"listKey": listKey, @"index": @(index), @"id": musicId };
    __weak typeof(self) weakSelf = self;
    NSString *capturedKey = [listKey copy];
    NSInteger capturedIndex = (NSInteger)index;
    NSString *capturedId = [musicId copy];
    listItem.handler = ^(id<CPSelectableListItem> _Nonnull item, dispatch_block_t _Nonnull completionBlock) {
      __strong typeof(weakSelf) strongSelf = weakSelf;
      if (strongSelf.playHandler != nil) {
        strongSelf.playHandler(capturedKey, capturedIndex, capturedId);
      }
      [strongSelf showNowPlayingTab];
      completionBlock();
    };
    [items addObject:listItem];
  }

  if (source.count > maxCount) {
    CPListItem *moreItem = [[CPListItem alloc] initWithText:@"更多歌曲…"
                                                 detailText:[NSString stringWithFormat:@"共 %lu 首，请在手机查看全部", (unsigned long)source.count]];
    [items addObject:moreItem];
  }

  return items;
}

- (CPListSection *)buildListSectionForKey:(NSString *)listKey API_AVAILABLE(ios(14.0)) {
  LXCarPlayListMeta meta = LXCarPlayMetaForKey(listKey);
  return [[CPListSection alloc] initWithItems:[self buildListItemsForKey:listKey]
                                       header:meta.title
                            sectionIndexTitle:nil];
}

- (CPListTemplate *)buildListTemplateForKey:(NSString *)listKey API_AVAILABLE(ios(14.0)) {
  LXCarPlayListMeta meta = LXCarPlayMetaForKey(listKey);
  CPListTemplate *listTemplate = [[CPListTemplate alloc] initWithTitle:meta.title
                                                               sections:@[ [self buildListSectionForKey:listKey] ]];
  listTemplate.tabTitle = meta.tabTitle;
  listTemplate.tabImage = [UIImage systemImageNamed:meta.systemImage];
  return listTemplate;
}

- (void)applyListUIUpdateForKey:(NSString *)listKey API_AVAILABLE(ios(14.0)) {
  if (self.interfaceController == nil) {
    return;
  }

  CPListTemplate *existing = self.listTemplates[listKey];
  if (existing != nil) {
    [existing updateSections:@[ [self buildListSectionForKey:listKey] ]];
    NSLog(@"[LXCarPlay] List %@ updated, count: %lu", listKey, (unsigned long)[self itemsForListKey:listKey].count);
    return;
  }

  [self reloadCarPlayUI];
}

- (void)reloadCarPlayUI API_AVAILABLE(ios(14.0)) {
  if (self.interfaceController == nil) {
    return;
  }

  NSArray<NSString *> *orderedKeys = @[ LXCarPlayListKeyLove, LXCarPlayListKeyDefault, LXCarPlayListKeyHistory ];
  NSMutableArray<CPTemplate *> *templates = [NSMutableArray arrayWithCapacity:4];

  for (NSString *listKey in orderedKeys) {
    CPListTemplate *listTemplate = [self buildListTemplateForKey:listKey];
    self.listTemplates[listKey] = listTemplate;
    [templates addObject:listTemplate];
  }

  self.nowPlayingTemplate = [CPNowPlayingTemplate sharedTemplate];
  self.nowPlayingTemplate.tabTitle = @"正在播放";
  self.nowPlayingTemplate.tabImage = [UIImage systemImageNamed:@"play.circle.fill"];
  [templates addObject:self.nowPlayingTemplate];

  self.tabBarTemplate = [[CPTabBarTemplate alloc] initWithTemplates:templates];
  [self.interfaceController setRootTemplate:self.tabBarTemplate animated:YES completion:nil];

  NSLog(@"[LXCarPlay] UI reloaded — love: %lu default: %lu history: %lu",
        (unsigned long)[self itemsForListKey:LXCarPlayListKeyLove].count,
        (unsigned long)[self itemsForListKey:LXCarPlayListKeyDefault].count,
        (unsigned long)[self itemsForListKey:LXCarPlayListKeyHistory].count);
}

- (void)showNowPlayingTab API_AVAILABLE(ios(14.0)) {
  if (self.tabBarTemplate == nil || self.nowPlayingTemplate == nil) {
    return;
  }

  if (@available(iOS 17.0, *)) {
    [self.tabBarTemplate selectTemplate:self.nowPlayingTemplate];
  }
}

@end