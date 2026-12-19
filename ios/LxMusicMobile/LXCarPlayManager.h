#import <Foundation/Foundation.h>

@class CPInterfaceController;

NS_ASSUME_NONNULL_BEGIN

extern NSNotificationName const LXCarPlayDidConnectNotification;
extern NSNotificationName const LXCarPlayDidDisconnectNotification;

extern NSString * const LXCarPlayListKeyLove;
extern NSString * const LXCarPlayListKeyDefault;
extern NSString * const LXCarPlayListKeyHistory;

typedef void (^LXCarPlayPlayHandler)(NSString *listKey, NSInteger index, NSString *musicId);

@interface LXCarPlayManager : NSObject

+ (instancetype)sharedManager;

@property (nonatomic, copy, nullable) LXCarPlayPlayHandler playHandler;
@property (nonatomic, copy, nullable) void (^seekHandler)(NSInteger seconds);
@property (nonatomic, copy, nullable) void (^browseHandler)(NSDictionary *event);

- (void)updateRecommendationPage:(NSString *)pageId sections:(NSArray<NSDictionary *> *)sections API_AVAILABLE(ios(14.0));

- (void)setListItems:(NSArray<NSDictionary *> *)items forListKey:(NSString *)listKey;
- (void)attachInterfaceController:(CPInterfaceController *)interfaceController API_AVAILABLE(ios(14.0));
- (void)detachInterfaceController API_AVAILABLE(ios(14.0));
- (void)reloadCarPlayUI API_AVAILABLE(ios(14.0));
- (void)showNowPlaying API_AVAILABLE(ios(14.0));
- (void)playbackDidStart API_AVAILABLE(ios(14.0));
- (BOOL)isCarPlayConnected API_AVAILABLE(ios(14.0));

/** @deprecated 请使用 setListItems:forListKey: */
- (void)setLoveListItems:(NSArray<NSDictionary *> *)items;

@end

NS_ASSUME_NONNULL_END
