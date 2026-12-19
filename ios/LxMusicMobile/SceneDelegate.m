#import "SceneDelegate.h"

#import "AppDelegate.h"

@implementation SceneDelegate

- (void)scene:(UIScene *)scene
    willConnectToSession:(UISceneSession *)session
                 options:(UISceneConnectionOptions *)connectionOptions {
  if (![scene isKindOfClass:[UIWindowScene class]]) {
    return;
  }

  UIWindowScene *windowScene = (UIWindowScene *)scene;
  AppDelegate *appDelegate = (AppDelegate *)UIApplication.sharedApplication.delegate;
  // React Native Navigation retains the window created during a CarPlay-first launch.
  self.window = appDelegate.window;
  if (self.window == nil) {
    self.window = [[UIWindow alloc] initWithWindowScene:windowScene];
    appDelegate.window = self.window;
  } else if (self.window.windowScene != windowScene) {
    self.window.windowScene = windowScene;
    self.window.frame = windowScene.coordinateSpace.bounds;
  }
  [appDelegate bootstrapReactNativeNavigationIfNeeded];
  [self.window makeKeyAndVisible];
}

@end
