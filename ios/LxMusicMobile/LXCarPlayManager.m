#import "LXCarPlayManager.h"

#import <CarPlay/CarPlay.h>
#import <UIKit/UIKit.h>

NSNotificationName const LXCarPlayDidConnectNotification = @"LXCarPlayDidConnectNotification";
NSNotificationName const LXCarPlayDidDisconnectNotification = @"LXCarPlayDidDisconnectNotification";

NSString * const LXCarPlayListKeyLove = @"love";
NSString * const LXCarPlayListKeyDefault = @"default";
NSString * const LXCarPlayListKeyHistory = @"history";
static NSString * const LXCarPlayRecommend = @"recommend";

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
@property (nonatomic, assign) BOOL pushingNowPlaying;
@property (nonatomic, assign) BOOL hasStartedPlayback;
@property (nonatomic, weak) CPTemplate *pendingPage API_AVAILABLE(ios(14.0));
@property (nonatomic, copy) dispatch_block_t clearLoadingRow;
@property (nonatomic, weak) CPListTemplate *recommendationDetail API_AVAILABLE(ios(14.0));
@end

@implementation LXCarPlayManager

+ (instancetype)sharedManager {
  static LXCarPlayManager *manager;
  static dispatch_once_t onceToken;
  dispatch_once(&onceToken, ^{
    manager = [[LXCarPlayManager alloc] init];
    manager.listItems = [NSMutableDictionary dictionary];
    manager.listTemplates = [NSMutableDictionary dictionary];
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

- (CPNowPlayingImageButton *)seekButtonWithSymbol:(NSString *)symbol seconds:(NSInteger)seconds API_AVAILABLE(ios(14.0)) {
  __weak typeof(self) weakSelf = self;
  return [[CPNowPlayingImageButton alloc] initWithImage:[UIImage systemImageNamed:symbol]
                                               handler:^(__kindof CPNowPlayingButton *button) {
    void (^seek)(NSInteger) = weakSelf.seekHandler;
    if (seek) seek(seconds);
  }];
}

- (void)attachInterfaceController:(CPInterfaceController *)interfaceController API_AVAILABLE(ios(14.0)) {
  self.interfaceController = interfaceController;
  self.recommendationDetail = nil;
  [CPNowPlayingTemplate.sharedTemplate updateNowPlayingButtons:@[
    [self seekButtonWithSymbol:@"gobackward.15" seconds:-15],
    [self seekButtonWithSymbol:@"goforward.15" seconds:15],
  ]];
  self.pushingNowPlaying = NO;
  [self.listTemplates removeAllObjects];
  [self reloadCarPlayUI];
  [[NSNotificationCenter defaultCenter] postNotificationName:LXCarPlayDidConnectNotification object:nil];
}

- (void)detachInterfaceController API_AVAILABLE(ios(14.0)) {
  [self clearPendingSelection];
  self.interfaceController = nil;
  self.recommendationDetail = nil;
  self.pushingNowPlaying = NO;
  [self.listTemplates removeAllObjects];
  [[NSNotificationCenter defaultCenter] postNotificationName:LXCarPlayDidDisconnectNotification object:nil];
}

- (CPTemplate *)visiblePage API_AVAILABLE(ios(14.0)) {
  CPTemplate *top = self.interfaceController.topTemplate;
  if ([top isKindOfClass:CPTabBarTemplate.class]) return ((CPTabBarTemplate *)top).selectedTemplate;
  return top;
}

- (void)clearPendingSelection API_AVAILABLE(ios(14.0)) {
  if (self.clearLoadingRow) self.clearLoadingRow();
  self.clearLoadingRow = nil;
  self.pendingPage = nil;
}

// 冷启动首次播放前系统模板可能是空白。保留所选行，直到系统有播放会话。
- (void)prepareSelection:(CPListItem *)item API_AVAILABLE(ios(14.0)) {
  if (self.hasStartedPlayback) return;
  [self clearPendingSelection];
  self.pendingPage = self.visiblePage;
  NSString *detail = item.detailText;
  [item setDetailText:detail.length ? [@"正在加载 · " stringByAppendingString:detail] : @"正在加载…"];
  self.clearLoadingRow = ^{ [item setDetailText:detail]; };
  dispatch_block_t selection = self.clearLoadingRow;
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 30 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{
    if (self.clearLoadingRow == selection) [self clearPendingSelection];
  });
}

- (void)playbackDidStart API_AVAILABLE(ios(14.0)) {
  self.hasStartedPlayback = YES;
  BOOL openPlayer = self.pendingPage && self.pendingPage == self.visiblePage;
  [self clearPendingSelection];
  if (openPlayer) [self showNowPlaying];
}

- (void)browseRow:(NSDictionary *)row pageId:(NSString *)pageId API_AVAILABLE(ios(14.0)) {
  CPInterfaceController *controller = self.interfaceController;
  NSString *action = row[@"action"];
  if (!controller || !self.browseHandler || !action) return;
  if ([action isEqualToString:@"open"]) {
    // 先显示加载页，用户可以随时返回。只允许匹配该页的请求更新内容。
    CPListTemplate *detail = [[CPListTemplate alloc] initWithTitle:row[@"name"] sections:@[]];
    pageId = NSUUID.UUID.UUIDString;
    detail.userInfo = pageId;
    detail.emptyViewTitleVariants = @[ @"正在加载…" ];
    self.recommendationDetail = detail;
    [controller pushTemplate:detail animated:YES completion:nil];
  } else if ([action isEqualToString:@"select"]) {
    [controller popTemplateAnimated:YES completion:nil];
  }
  self.browseHandler(@{ @"action": action, @"pageId": pageId, @"id": row[@"id"] ?: @"" });
}

- (void)updateRecommendationPage:(NSString *)pageId sections:(NSArray<NSDictionary *> *)sections API_AVAILABLE(ios(14.0)) {
  CPListTemplate *page = pageId.length ? self.recommendationDetail : self.listTemplates[LXCarPlayRecommend];
  if (!page || (pageId.length && ![page.userInfo isEqual:pageId])) return;
  NSMutableArray<CPListSection *> *groups = [NSMutableArray array];
  for (NSDictionary *section in sections) {
    NSMutableArray<CPListItem *> *items = [NSMutableArray array];
    for (NSDictionary *row in section[@"rows"]) {
      NSString *symbol = row[@"symbol"];
      CPListItem *item = [[CPListItem alloc] initWithText:row[@"name"] detailText:row[@"detail"]
                                                   image:symbol.length ? [UIImage systemImageNamed:symbol] : nil];
      if ([row[@"action"] isEqualToString:@"open"]) item.accessoryType = CPListItemAccessoryTypeDisclosureIndicator;
      if (row[@"action"]) {
        __weak typeof(self) weakSelf = self;
        item.handler = ^(id<CPSelectableListItem> selected, dispatch_block_t done) {
          if ([row[@"action"] isEqualToString:@"play"]) [weakSelf prepareSelection:(CPListItem *)selected];
          [weakSelf browseRow:row pageId:pageId];
          done();
        };
      }
      [items addObject:item];
    }
    if (items.count) [groups addObject:[[CPListSection alloc] initWithItems:items header:section[@"title"] sectionIndexTitle:nil]];
  }
  [page updateSections:groups];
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
    BOOL loading = self.listItems[listKey] == nil;
    CPListItem *emptyItem = [[CPListItem alloc] initWithText:loading ? @"正在加载…" : meta.emptyTitle
                                                 detailText:loading ? nil : meta.emptyDetail];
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
        [strongSelf prepareSelection:(CPListItem *)item];
        strongSelf.playHandler(capturedKey, capturedIndex, capturedId);
      }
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

  NSArray<NSString *> *orderedKeys = @[ LXCarPlayRecommend, LXCarPlayListKeyLove, LXCarPlayListKeyDefault, LXCarPlayListKeyHistory ];
  if (orderedKeys.count > CPTabBarTemplate.maximumTabCount) {
    orderedKeys = [orderedKeys subarrayWithRange:NSMakeRange(0, CPTabBarTemplate.maximumTabCount)];
  }
  // Wake and refresh events can arrive together. Keep the current tab and navigation stack.
  if (self.listTemplates.count == orderedKeys.count) {
    for (NSString *listKey in orderedKeys) {
      if (![listKey isEqualToString:LXCarPlayRecommend]) [self applyListUIUpdateForKey:listKey];
    }
    return;
  }

  // Audio apps support only list or grid templates as tab roots.
  NSMutableArray<CPListTemplate *> *templates = [NSMutableArray arrayWithCapacity:orderedKeys.count];

  for (NSString *listKey in orderedKeys) {
    CPListTemplate *listTemplate;
    if ([listKey isEqualToString:LXCarPlayRecommend]) {
      listTemplate = [[CPListTemplate alloc] initWithTitle:@"推荐" sections:@[]];
      listTemplate.tabTitle = @"推荐";
      listTemplate.tabImage = [UIImage systemImageNamed:@"sparkles"];
      listTemplate.emptyViewTitleVariants = @[ @"正在加载…" ];
    } else {
      listTemplate = [self buildListTemplateForKey:listKey];
    }
    self.listTemplates[listKey] = listTemplate;
    [templates addObject:listTemplate];
  }

  CPTabBarTemplate *tabBar = [[CPTabBarTemplate alloc] initWithTemplates:templates];
  __weak CPInterfaceController *controller = self.interfaceController;
  [controller setRootTemplate:tabBar animated:NO completion:^(BOOL success, NSError *error) {
    if (!success && self.interfaceController == controller) {
      [self.listTemplates removeAllObjects];
      NSLog(@"[LXCarPlay] Failed to set root template: %@", error);
    }
  }];

  NSLog(@"[LXCarPlay] UI reloaded — love: %lu default: %lu history: %lu",
        (unsigned long)[self itemsForListKey:LXCarPlayListKeyLove].count,
        (unsigned long)[self itemsForListKey:LXCarPlayListKeyDefault].count,
        (unsigned long)[self itemsForListKey:LXCarPlayListKeyHistory].count);
}

- (void)showNowPlaying API_AVAILABLE(ios(14.0)) {
  __weak CPInterfaceController *controller = self.interfaceController;
  if (controller == nil || self.pushingNowPlaying || [controller.topTemplate isKindOfClass:CPNowPlayingTemplate.class]) {
    return;
  }

  if (!self.hasStartedPlayback && self.clearLoadingRow) return;
  self.pushingNowPlaying = YES;
  [controller pushTemplate:CPNowPlayingTemplate.sharedTemplate animated:YES completion:^(BOOL success, NSError *error) {
    if (self.interfaceController == controller) {
      self.pushingNowPlaying = NO;
      if (!success) {
        NSLog(@"[LXCarPlay] Failed to show Now Playing: %@", error);
      }
    }
  }];
}

@end
