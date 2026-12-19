#import "CarPlaySceneDelegate.h"

#import <CarPlay/CarPlay.h>
#import "AppDelegate.h"
#import "LXCarPlayManager.h"

API_AVAILABLE(ios(14.0))
@interface CarPlaySceneDelegate () <CPTemplateApplicationSceneDelegate>
@end

@implementation CarPlaySceneDelegate

- (void)templateApplicationScene:(CPTemplateApplicationScene *)templateApplicationScene
        didConnectInterfaceController:(CPInterfaceController *)interfaceController API_AVAILABLE(ios(14.0)) {
  NSLog(@"[LXCarPlay] CarPlay scene connected");
  [[LXCarPlayManager sharedManager] attachInterfaceController:interfaceController];
  // A CarPlay-only launch has no phone scene to start the JS player and list store.
  AppDelegate *appDelegate = (AppDelegate *)UIApplication.sharedApplication.delegate;
  [appDelegate bootstrapReactNativeNavigationIfNeeded];
}

- (void)templateApplicationScene:(CPTemplateApplicationScene *)templateApplicationScene
 didDisconnectInterfaceController:(CPInterfaceController *)interfaceController API_AVAILABLE(ios(14.0)) {
  NSLog(@"[LXCarPlay] CarPlay scene disconnected");
  if (@available(iOS 14.0, *)) {
    [[LXCarPlayManager sharedManager] detachInterfaceController];
  }
}

@end
