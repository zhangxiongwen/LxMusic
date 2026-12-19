#import "CarPlayModule.h"

#import "LXCarPlayManager.h"
#import <UIKit/UIKit.h>

@implementation CarPlayModule {
  BOOL _hasListeners;
  NSDictionary *_pendingPlayPayload;
}

RCT_EXPORT_MODULE();

+ (BOOL)requiresMainQueueSetup {
  return YES;
}

- (dispatch_queue_t)methodQueue {
  return dispatch_get_main_queue();
}

- (instancetype)init {
  self = [super init];
  if (self != nil) {
    __weak typeof(self) weakSelf = self;
    [LXCarPlayManager sharedManager].playHandler = ^(NSString *listKey, NSInteger index, NSString *musicId) {
      __strong typeof(weakSelf) strongSelf = weakSelf;
      if (strongSelf == nil) {
        return;
      }
      [strongSelf dispatchPlayAtListKey:listKey index:index musicId:musicId];
    };
    [LXCarPlayManager sharedManager].seekHandler = ^(NSInteger seconds) {
      __strong typeof(weakSelf) strongSelf = weakSelf;
      if (strongSelf && strongSelf->_hasListeners) {
        [strongSelf sendEventWithName:@"onCarPlaySeekBy" body:@(seconds)];
      }
    };
    [LXCarPlayManager sharedManager].browseHandler = ^(NSDictionary *event) {
      __strong typeof(weakSelf) strongSelf = weakSelf;
      if (strongSelf && strongSelf->_hasListeners) {
        [strongSelf sendEventWithName:@"onCarPlayBrowse" body:event];
      }
    };

    [[NSNotificationCenter defaultCenter] addObserver:self
                                             selector:@selector(handleCarPlayDidConnect)
                                                 name:LXCarPlayDidConnectNotification
                                               object:nil];
  }
  return self;
}

- (void)dealloc {
  [[NSNotificationCenter defaultCenter] removeObserver:self];
}

- (NSArray<NSString *> *)supportedEvents {
  return @[ @"onCarPlayPlay", @"onCarPlayPlayLove", @"onCarPlayRefreshList", @"onCarPlayWake", @"onCarPlaySeekBy", @"onCarPlayBrowse" ];
}

- (void)startObserving {
  _hasListeners = YES;
  if (_pendingPlayPayload != nil) {
    [self sendEventWithName:@"onCarPlayPlay" body:_pendingPlayPayload];
    _pendingPlayPayload = nil;
  }
}

- (void)stopObserving {
  _hasListeners = NO;
}

- (void)dispatchPlayAtListKey:(NSString *)listKey index:(NSInteger)index musicId:(NSString *)musicId {
  NSDictionary *body = @{
    @"listKey": listKey ?: LXCarPlayListKeyLove,
    @"index": @(index),
    @"musicId": musicId ?: @"",
  };

  if (_hasListeners) {
    // JS handles all three lists here and requests Now Playing after starting playback.
    [self sendEventWithName:@"onCarPlayPlay" body:body];
  } else {
    _pendingPlayPayload = body;
  }
}

- (void)handleCarPlayDidConnect {
  dispatch_async(dispatch_get_main_queue(), ^{
    UIApplication *application = [UIApplication sharedApplication];
    __block UIBackgroundTaskIdentifier backgroundTask = UIBackgroundTaskInvalid;
    backgroundTask = [application beginBackgroundTaskWithName:@"LXCarPlayWakeJS"
                                          expirationHandler:^{
                                            [application endBackgroundTask:backgroundTask];
                                            backgroundTask = UIBackgroundTaskInvalid;
                                          }];

    // Cold launches sync when JS registers. A running JS host needs only one wake event.
    if (self->_hasListeners) {
      [self sendEventWithName:@"onCarPlayWake" body:nil];
    }

    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(30 * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
      if (backgroundTask != UIBackgroundTaskInvalid) {
        [application endBackgroundTask:backgroundTask];
      }
    });
  });
}

- (void)applyList:(NSArray *)items forKey:(NSString *)listKey {
  dispatch_async(dispatch_get_main_queue(), ^{
    [[LXCarPlayManager sharedManager] setListItems:items forListKey:listKey];
  });
}

RCT_EXPORT_METHOD(updateRecommendationPage:(NSString *)pageId sections:(NSArray *)sections)
{
  if (@available(iOS 14.0, *)) {
    [[LXCarPlayManager sharedManager] updateRecommendationPage:pageId sections:sections];
  }
}

RCT_EXPORT_METHOD(updateLoveList:(NSArray *)items)
{
  [self applyList:items forKey:LXCarPlayListKeyLove];
}

RCT_EXPORT_METHOD(updateDefaultList:(NSArray *)items)
{
  [self applyList:items forKey:LXCarPlayListKeyDefault];
}

RCT_EXPORT_METHOD(updateHistoryList:(NSArray *)items)
{
  [self applyList:items forKey:LXCarPlayListKeyHistory];
}

RCT_EXPORT_METHOD(refreshCarPlayUI)
{
  dispatch_async(dispatch_get_main_queue(), ^{
    if (@available(iOS 14.0, *)) {
      [[LXCarPlayManager sharedManager] reloadCarPlayUI];
    }
  });
}

RCT_EXPORT_METHOD(showNowPlayingTab)
{
  dispatch_async(dispatch_get_main_queue(), ^{
    if (@available(iOS 14.0, *)) {
      [[LXCarPlayManager sharedManager] showNowPlaying];
    }
  });
}

RCT_EXPORT_METHOD(isCarPlayConnected:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
{
  if (@available(iOS 14.0, *)) {
    resolve(@([[LXCarPlayManager sharedManager] isCarPlayConnected]));
  } else {
    resolve(@NO);
  }
}

@end
