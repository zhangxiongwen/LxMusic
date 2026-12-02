#import "CarPlaySceneDelegate.h"

#import <CarPlay/CarPlay.h>
#import "LXCarPlayManager.h"

API_AVAILABLE(ios(14.0))
@interface CarPlaySceneDelegate () <CPTemplateApplicationSceneDelegate>
@end

@implementation CarPlaySceneDelegate

- (void)templateApplicationScene:(CPTemplateApplicationScene *)templateApplicationScene
        didConnectInterfaceController:(CPInterfaceController *)interfaceController API_AVAILABLE(ios(14.0)) {
  NSLog(@"[LXCarPlay] CarPlay scene connected");
  [[LXCarPlayManager sharedManager] attachInterfaceController:interfaceController];
}

- (void)templateApplicationScene:(CPTemplateApplicationScene *)templateApplicationScene
 didDisconnectInterfaceController:(CPInterfaceController *)interfaceController API_AVAILABLE(ios(14.0)) {
  NSLog(@"[LXCarPlay] CarPlay scene disconnected");
  if (@available(iOS 14.0, *)) {
    [[LXCarPlayManager sharedManager] detachInterfaceController];
  }
}

@end