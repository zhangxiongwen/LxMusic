// Patch dependency sources after install when upstream packages need local integration fixes.

const fs = require('node:fs')
const path = require('node:path')

const rootPath = __dirname
const equalizerAudioMixSwiftSource = fs.readFileSync(path.join(rootPath, 'patches/ios/LXEqualizerAudioMix.swift'), 'utf8')
const backgroundTimerNativeSource = fs.readFileSync(path.join(rootPath, 'patches/ios/RNBackgroundTimer.m'), 'utf8')
const sharedIRKernelSource = fs.readFileSync(path.join(rootPath, 'ios/LxMusicMobile/LXSharedIRConvolutionKernel.hpp'), 'utf8')
const sharedIRBridgeHeaderSource = fs.readFileSync(path.join(rootPath, 'patches/ios/LXSharedIRConvolutionBridge.h'), 'utf8')
const sharedIRBridgeSource = fs.readFileSync(path.join(rootPath, 'patches/ios/LXSharedIRConvolutionBridge.mm'), 'utf8')
const trackPlayerHeadlessTaskServiceSource = fs.readFileSync(path.join(rootPath, 'patches/android/HeadlessJsTaskService.java'), 'utf8')

/**
 * @typedef {{ from: string, to: string }} PatchChange
 * @typedef {{ filePath: string, changes: PatchChange[] }} PatchTarget
 */

/** @type {PatchTarget[]} */
const patchTargets = [
  {
    filePath: 'node_modules/react-native-navigation/ios/RNNBridgeManager.mm',
    changes: [
      {
        from: `#import "RNNBridgeEventEmitter.h"`,
        to: `#import "RNNBridgeEventEmitter.h"
#import "RNNTurboEventEmitter.h"`,
      },
      {
        from: `	[[_bridge moduleForClass:[RNNBridgeEventEmitter class]] sendOnAppLaunched];`,
        to: `	// RNNBridgeEventEmitter 不再实现 RCTBridgeModule。Debug 下 moduleForClass: 会断言并在 JS 下载完成后闪退。
	// 新架构的启动事件由 RNNTurboEventEmitter 发出；监听还没挂上时它会自己延后发送。
	RNNTurboEventEmitter *turboEmitter = [_bridge moduleForClass:[RNNTurboEventEmitter class]];
	[turboEmitter send:AppLaunched body:nil];`,
      },
    ],
  },
  {
    filePath: 'node_modules/react-native-navigation/ios/RNNEventEmitter.mm',
    changes: [
      {
        from: `#import "RNNTurboEventEmitter.h"
#import <React-RuntimeApple/ReactCommon/RCTHost.h>`,
        to: `#import "RNNTurboEventEmitter.h"
#import "ReactNativeNavigation.h"
#import <React-RuntimeApple/ReactCommon/RCTHost.h>`,
      },
      {
        from: `- (void)send:(NSString *)eventName body:(id)body {
  if (_host == nil) {
    return;
  }
  
  RNNTurboEventEmitter *_eventEmitter = [[_host moduleRegistry] moduleForName:"RNNTurboEventEmitter"];
  if (_eventEmitter == nil) {
    return;
  }
  
  [_eventEmitter send:eventName body:body];
}`,
        to: `- (void)send:(NSString *)eventName body:(id)body {
  RNNTurboEventEmitter *eventEmitter = nil;
  if (_host != nil) {
    eventEmitter = [[_host moduleRegistry] moduleForName:"RNNTurboEventEmitter"];
  }
  // 旧 Bridge 没有 RCTHost。事件仍要送到脚本正在监听的 RNNTurboEventEmitter。
  if (eventEmitter == nil) {
    RCTBridge *bridge = [ReactNativeNavigation getBridge];
    if (bridge != nil) {
      eventEmitter = [bridge moduleForClass:[RNNTurboEventEmitter class]];
    }
  }
  if (eventEmitter == nil) {
    return;
  }
  [eventEmitter send:eventName body:body];
}`,
      },
    ],
  },
  {
    filePath: 'node_modules/react-native-pager-view/ios/Fabric/RNCPagerViewComponentView.mm',
    changes: [
      {
        from: `- (void)setPageWithoutAnimation:(NSInteger)index {
    [self goTo:index animated:NO];
}`,
        to: `- (void)setPageWithoutAnimation:(NSInteger)index {
    [self goTo:index animated:NO];
}

- (void)setScrollEnabledImperatively:(BOOL)scrollEnabled {
    scrollView.scrollEnabled = scrollEnabled;
}`,
      },
    ],
  },
  {
    filePath: 'node_modules/react-native-navigation/ios/RNNReactView.mm',
    changes: [
      {
        from: `- (void)surface:(__unused RCTSurface *)surface didChangeStage:(RCTSurfaceStage)stage {
    RCTExecuteOnMainQueue(^{
      [super surface:surface didChangeStage:stage];
      [[NSNotificationCenter defaultCenter] addObserver:self
                                               selector:@selector(contentDidAppear:)
                                                   name:RCTContentDidAppearNotification
                                                 object:nil];
    });
}`,
        to: `- (void)surface:(__unused RCTSurface *)surface didChangeStage:(RCTSurfaceStage)stage {
    RCTExecuteOnMainQueue(^{
      [super surface:surface didChangeStage:stage];
      // 首帧渲染完成后就撤掉闪屏。只等通知的话，通知可能在监听挂上之前就已经发出。
      if ((stage & RCTSurfaceStageSurfaceDidInitialRendering) != 0) {
        [self reactViewReady];
      }
      [[NSNotificationCenter defaultCenter] addObserver:self
                                               selector:@selector(contentDidAppear:)
                                                   name:RCTContentDidAppearNotification
                                                 object:nil];
    });
}`,
      },
    ],
  },
  {
    filePath: 'node_modules/react-native-navigation/src/adapters/NativeRNNTurboModule.ts',
    changes: [
      {
        from: `import { TurboModule, TurboModuleRegistry } from 'react-native';`,
        to: `import { NativeModules, TurboModule, TurboModuleRegistry } from 'react-native';`,
      },
      {
        from: `const commands = TurboModuleRegistry.get<Spec>('RNNTurboModule')!;

export default commands;`,
        to: `const turboCommands = TurboModuleRegistry.get<Spec>('RNNTurboModule');

// 旧 Bridge 启动时，RNNTurboModule 只是一个没有导出方法的模块对象。
// 命令实际挂在 RNNBridgeModule 上。不要用 Proxy：Reflect.get 换 receiver 后方法会变成 undefined。
function legacyCommandsModule(): Spec | null {
  const legacy = NativeModules.RNNBridgeModule;
  if (legacy == null || typeof legacy.setDefaultOptions !== 'function') {
    return null;
  }
  const wrapped: Spec = {
    getConstants: () => legacy.getNavigationConstantsSync(),
    setRoot: (commandId, layout) => legacy.setRoot(commandId, layout),
    setDefaultOptions: options => legacy.setDefaultOptions(options),
    mergeOptions: (componentId, options) => legacy.mergeOptions(componentId, options),
    push: (commandId, componentId, layout) => legacy.push(commandId, componentId, layout),
    pop: (commandId, componentId, options) => legacy.pop(commandId, componentId, options),
    popTo: (commandId, componentId, options) => legacy.popTo(commandId, componentId, options),
    popToRoot: (commandId, componentId, options) => legacy.popToRoot(commandId, componentId, options),
    setStackRoot: (commandId, componentId, layout) => legacy.setStackRoot(commandId, componentId, layout),
    showModal: (commandId, layout) => legacy.showModal(commandId, layout),
    dismissModal: (commandId, componentId, options) => legacy.dismissModal(commandId, componentId, options),
    dismissAllModals: (commandId, options) => legacy.dismissAllModals(commandId, options),
    showOverlay: (commandId, layout) => legacy.showOverlay(commandId, layout),
    dismissOverlay: (commandId, componentId) => legacy.dismissOverlay(commandId, componentId),
    dismissAllOverlays: commandId => legacy.dismissAllOverlays(commandId),
    getLaunchArgs: commandId => legacy.getLaunchArgs(commandId),
  };
  return wrapped;
}

const commands: Spec =
  turboCommands != null && typeof turboCommands.setDefaultOptions === 'function'
    ? turboCommands
    : (legacyCommandsModule() ?? turboCommands!);

export default commands;`,
      },
    ],
  },
  {
    filePath: 'node_modules/react-native-navigation/lib/module/adapters/NativeRNNTurboModule.js',
    changes: [
      {
        from: `import { TurboModuleRegistry } from 'react-native';
const commands = TurboModuleRegistry.get('RNNTurboModule');
export default commands;`,
        to: `import { NativeModules, TurboModuleRegistry } from 'react-native';
const turboCommands = TurboModuleRegistry.get('RNNTurboModule');

// 不要用 Proxy 包原生模块。Reflect.get 换了 receiver 之后，方法会变成 undefined。
function legacyCommandsModule() {
  const legacy = NativeModules.RNNBridgeModule;
  if (legacy == null || typeof legacy.setDefaultOptions !== 'function') {
    return null;
  }
  return {
    getConstants: () => legacy.getNavigationConstantsSync(),
    setRoot: (commandId, layout) => legacy.setRoot(commandId, layout),
    setDefaultOptions: options => legacy.setDefaultOptions(options),
    mergeOptions: (componentId, options) => legacy.mergeOptions(componentId, options),
    push: (commandId, componentId, layout) => legacy.push(commandId, componentId, layout),
    pop: (commandId, componentId, options) => legacy.pop(commandId, componentId, options),
    popTo: (commandId, componentId, options) => legacy.popTo(commandId, componentId, options),
    popToRoot: (commandId, componentId, options) => legacy.popToRoot(commandId, componentId, options),
    setStackRoot: (commandId, componentId, layout) => legacy.setStackRoot(commandId, componentId, layout),
    showModal: (commandId, layout) => legacy.showModal(commandId, layout),
    dismissModal: (commandId, componentId, options) => legacy.dismissModal(commandId, componentId, options),
    dismissAllModals: (commandId, options) => legacy.dismissAllModals(commandId, options),
    showOverlay: (commandId, layout) => legacy.showOverlay(commandId, layout),
    dismissOverlay: (commandId, componentId) => legacy.dismissOverlay(commandId, componentId),
    dismissAllOverlays: commandId => legacy.dismissAllOverlays(commandId),
    getLaunchArgs: commandId => legacy.getLaunchArgs(commandId),
  };
}

const commands = turboCommands != null && typeof turboCommands.setDefaultOptions === 'function' ? turboCommands : legacyCommandsModule() ?? turboCommands;
export default commands;`,
      },
    ],
  },
  {
    filePath: 'node_modules/react-native/Libraries/BatchedBridge/MessageQueue.js',
    changes: [
      {
        from: `    this._queue[MODULE_IDS].push(moduleID);
    this._queue[METHOD_IDS].push(methodID);

    if (__DEV__) {`,
        to: `    this._queue[MODULE_IDS].push(moduleID);
    this._queue[METHOD_IDS].push(methodID);
    // Params must be queued before DEV checks. Those checks can re-enter
    // (console/LogBox -> setTimeout -> createTimer) and flush a queue whose
    // module/method/param arrays no longer have the same length.
    this._queue[PARAMS].push(params);

    if (__DEV__) {`,
      },
      {
        from: `      deepFreezeAndThrowOnMutationInDev(params);
    }
    this._queue[PARAMS].push(params);

    const now = Date.now();`,
        to: `      deepFreezeAndThrowOnMutationInDev(params);
    }

    const now = Date.now();`,
      },
    ],
  },
  {
    filePath: 'node_modules/react-native-track-player/android/src/main/AndroidManifest.xml',
    changes: [
      {
        from: `    <uses-permission android:name="android.permission.WAKE_LOCK" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />`,
        to: `    <uses-permission android:name="android.permission.WAKE_LOCK" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" />`,
      },
      {
        from: `        <service android:name=".service.MusicService" android:enabled="true" android:exported="true">`,
        to: `        <service android:name=".service.MusicService" android:enabled="true" android:exported="true" android:foregroundServiceType="mediaPlayback">`,
      },
    ],
  },
  {
    filePath: 'node_modules/react-native-track-player/android/src/main/java/com/guichaguri/trackplayer/service/MusicService.java',
    changes: [
      {
        from: `import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;`,
        to: `import android.app.Notification;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;`,
      },
      {
        from: `    public void destroy() {`,
        to: `    public void startForegroundCompat(Notification notification) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(1, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        } else {
            startForeground(1, notification);
        }
    }

    public void destroy() {`,
      },
      {
        from: `                startForeground(1, new NotificationCompat.Builder(this, channel).build());`,
        to: `                startForegroundCompat(new NotificationCompat.Builder(this, channel).build());`,
      },
      {
        from: `        startForeground(1, new NotificationCompat.Builder(this, channel).build());`,
        to: `        startForegroundCompat(new NotificationCompat.Builder(this, channel).build());`,
      },
    ],
  },
  {
    filePath: 'node_modules/react-native-track-player/android/src/main/java/com/guichaguri/trackplayer/service/metadata/MetadataManager.java',
    changes: [
      {
        from: `            service.startForeground(1, builder.build());`,
        to: `            service.startForegroundCompat(builder.build());`,
      },
      {
        from: `        builder.setContentIntent(PendingIntent.getActivity(context, 0, openApp, PendingIntent.FLAG_CANCEL_CURRENT));`,
        to: `        int openAppFlags = PendingIntent.FLAG_CANCEL_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            openAppFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        builder.setContentIntent(PendingIntent.getActivity(context, 0, openApp, openAppFlags));`,
      },
    ],
  },
  {
    filePath: 'node_modules/react-native-track-player/ios/RNTrackPlayer/RNTrackPlayer.swift',
    changes: [
      {
        from: `import Foundation
import MediaPlayer
import SwiftAudioEx

@objc(RNTrackPlayer)
public class RNTrackPlayer: RCTEventEmitter {
`,
        to: `import Foundation
import MediaPlayer
import SwiftAudioEx

private let lxTrackPlayerLifecycleNotification = Notification.Name("LXTrackPlayerLifecycle")

@objc(RNTrackPlayer)
public class RNTrackPlayer: RCTEventEmitter {
`,
      },
      {
        from: `    private var hasInitialized = false
    private let player = QueuedAudioPlayer()

    // MARK: - Lifecycle Methods
`,
        to: `    private var hasInitialized = false
    private let player = QueuedAudioPlayer()

    private func lifecycleStateName(_ state: AVPlayerWrapperState) -> String {
        switch state {
        case .idle: return "idle"
        case .ready: return "ready"
        case .playing: return "playing"
        case .paused: return "paused"
        case .loading: return "loading"
        default: return "unknown"
        }
    }

    private func postLifecycleEvent(_ event: String, state: AVPlayerWrapperState? = nil, position: Double? = nil, rate: Float? = nil, extra: [String: Any] = [:]) {
        var userInfo = extra
        let lifecycleState = state ?? player.playerState
        userInfo["event"] = event
        userInfo["state"] = lifecycleStateName(lifecycleState)
        userInfo["position"] = position ?? player.currentTime
        userInfo["rate"] = rate ?? player.rate
        userInfo["track"] = player.currentIndex

        NotificationCenter.default.post(name: lxTrackPlayerLifecycleNotification, object: self, userInfo: userInfo)
    }

    // MARK: - Lifecycle Methods
`,
      },
      {
        from: `    @objc(destroy)
    public func destroy() {
        print("Destroying player")
        self.player.stop()
        self.player.nowPlayingInfoController.clear()
        try? AVAudioSession.sharedInstance().setActive(false)
        hasInitialized = false
    }
`,
        to: `    @objc(destroy)
    public func destroy() {
        print("Destroying player")
        self.player.stop()
        self.player.nowPlayingInfoController.clear()
        postLifecycleEvent("destroy", state: .idle, position: 0, rate: 0)
        try? AVAudioSession.sharedInstance().setActive(false)
        hasInitialized = false
    }
`,
      },
      {
        from: `    @objc(reset:rejecter:)
    public func reset(resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) {
        print("Resetting player.")
        player.stop()
        resolve(NSNull())
        DispatchQueue.main.async {
            UIApplication.shared.endReceivingRemoteControlEvents();
        }
    }
`,
        to: `    @objc(reset:rejecter:)
    public func reset(resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) {
        print("Resetting player.")
        player.stop()
        postLifecycleEvent("reset", state: .idle, position: 0, rate: 0)
        resolve(NSNull())
        DispatchQueue.main.async {
            UIApplication.shared.endReceivingRemoteControlEvents();
        }
    }
`,
      },
      {
        from: `    @objc(seekTo:resolver:rejecter:)
    public func seek(to time: Double, resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) {
        print("Seeking to \\(time) seconds")
        player.seek(to: time)
        resolve(NSNull())
    }
`,
        to: `    @objc(seekTo:resolver:rejecter:)
    public func seek(to time: Double, resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) {
        print("Seeking to \\(time) seconds")
        player.seek(to: time)
        postLifecycleEvent("seek", position: time)
        resolve(NSNull())
    }
`,
      },
      {
        from: `    @objc(stop:rejecter:)
    public func stop(resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) {
        print("Stopping playback")
        player.stop()
        resolve(NSNull())
    }
`,
        to: `    @objc(stop:rejecter:)
    public func stop(resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) {
        print("Stopping playback")
        player.stop()
        postLifecycleEvent("stop", state: .idle, position: 0, rate: 0)
        resolve(NSNull())
    }
`,
      },
      {
        from: `    func handleAudioPlayerStateChange(state: AVPlayerWrapperState) {
        sendEvent(withName: "playback-state", body: ["state": state.rawValue])
    }
`,
        to: `    func handleAudioPlayerStateChange(state: AVPlayerWrapperState) {
        sendEvent(withName: "playback-state", body: ["state": state.rawValue])
        postLifecycleEvent("state", state: state)
    }
`,
      },
      {
        from: `    func handleAudioPlayerFailed(error: Error?) {
        sendEvent(withName: "playback-error", body: ["error": error?.localizedDescription])
    }
`,
        to: `    func handleAudioPlayerFailed(error: Error?) {
        sendEvent(withName: "playback-error", body: ["error": error?.localizedDescription])
        postLifecycleEvent("error", extra: ["error": error?.localizedDescription ?? ""])
    }
`,
      },
      {
        from: `        var capabilitiesStr = options["capabilities"] as? [String] ?? []
        if (capabilitiesStr.contains("play") && capabilitiesStr.contains("pause")) {
            capabilitiesStr.append("togglePlayPause");
        }
        let capabilities = capabilitiesStr.compactMap { Capability(rawValue: $0) }
`,
        to: `        let capabilitiesStr = options["capabilities"] as? [String] ?? []
        let capabilities = capabilitiesStr.compactMap { Capability(rawValue: $0) }
`,
      },
    ],
  },
  {
    filePath: 'node_modules/react-native-track-player/ios/RNTrackPlayer/RNTrackPlayer.swift',
    changes: [
      {
        from: `import Foundation
import MediaPlayer
import SwiftAudioEx

private let lxTrackPlayerLifecycleNotification = Notification.Name("LXTrackPlayerLifecycle")
`,
        to: `import Foundation
import AVFoundation
import MediaPlayer
import SwiftAudioEx

private let lxTrackPlayerLifecycleNotification = Notification.Name("LXTrackPlayerLifecycle")
`,
      },
      {
        from: `    private var hasInitialized = false
    private let player = QueuedAudioPlayer()

    private func lifecycleStateName(_ state: AVPlayerWrapperState) -> String {
`,
        to: `    private var hasInitialized = false
    private let player = QueuedAudioPlayer()
    private var equalizerEnabled = false
    private var equalizerGains = LXEqualizerAudioMixController.normalizeGains([])
    private var equalizerTapProcessor: LXEqualizerAudioMixController?
    private weak var equalizedPlayerItem: AVPlayerItem?

    private func lifecycleStateName(_ state: AVPlayerWrapperState) -> String {
`,
      },
      {
        from: `    deinit {
        reset(resolve: { _ in }, reject: { _, _, _  in })
    }
`,
        to: `    deinit {
        NotificationCenter.default.removeObserver(self, name: lxSoundEffectConfigNotification, object: nil)
        reset(resolve: { _ in }, reject: { _, _, _  in })
    }
`,
      },
      {
        from: `        setupInterruptionHandling();

        // configure if player waits to play
`,
        to: `        setupInterruptionHandling();
        NotificationCenter.default.addObserver(self,
                                               selector: #selector(handleSoundEffectConfigChanged),
                                               name: lxSoundEffectConfigNotification,
                                               object: nil)

        // configure if player waits to play
`,
      },
      {
        from: `    @objc(destroy)
    public func destroy() {
        print("Destroying player")
        self.player.stop()
        self.player.nowPlayingInfoController.clear()
        postLifecycleEvent("destroy", state: .idle, position: 0, rate: 0)
        try? AVAudioSession.sharedInstance().setActive(false)
        hasInitialized = false
    }
`,
        to: `    @objc(destroy)
    public func destroy() {
        print("Destroying player")
        self.player.stop()
        equalizedPlayerItem = nil
        equalizerTapProcessor = nil
        self.player.nowPlayingInfoController.clear()
        postLifecycleEvent("destroy", state: .idle, position: 0, rate: 0)
        try? AVAudioSession.sharedInstance().setActive(false)
        hasInitialized = false
    }
`,
      },
      {
        from: `    @objc(reset:rejecter:)
    public func reset(resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) {
        print("Resetting player.")
        player.stop()
        postLifecycleEvent("reset", state: .idle, position: 0, rate: 0)
        resolve(NSNull())
        DispatchQueue.main.async {
            UIApplication.shared.endReceivingRemoteControlEvents();
        }
    }
`,
        to: `    @objc(reset:rejecter:)
    public func reset(resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) {
        print("Resetting player.")
        player.stop()
        equalizedPlayerItem = nil
        equalizerTapProcessor = nil
        postLifecycleEvent("reset", state: .idle, position: 0, rate: 0)
        resolve(NSNull())
        DispatchQueue.main.async {
            UIApplication.shared.endReceivingRemoteControlEvents();
        }
    }
`,
      },
      {
        from: `    @objc(updateNowPlayingMetadata:resolver:rejecter:)
    public func updateNowPlayingMetadata(metadata: [String: Any], resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) {
        Metadata.update(for: player, with: metadata)
    }

    // MARK: - QueuedAudioPlayer Event Handlers
`,
        to: `    @objc(updateNowPlayingMetadata:resolver:rejecter:)
    public func updateNowPlayingMetadata(metadata: [String: Any], resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) {
        Metadata.update(for: player, with: metadata)
    }

    @objc private func handleSoundEffectConfigChanged(_ notification: Notification) {
        applySoundEffectConfig(notification.userInfo)
        refreshEqualizerAudioMix()
    }

    private func applySoundEffectConfig(_ userInfo: [AnyHashable: Any]?) {
        equalizerEnabled = userInfo?["enabled"] as? Bool ?? false
        let inputGains = userInfo?["gains"] as? [NSNumber] ?? []
        equalizerGains = LXEqualizerAudioMixController.normalizeGains(inputGains.map { $0.floatValue })
        equalizerTapProcessor?.updateConfig(enabled: equalizerEnabled, gains: equalizerGains)
    }

    private func refreshEqualizerAudioMix() {
        guard let currentItem = player.currentPlayerItem else {
            equalizedPlayerItem = nil
            equalizerTapProcessor = nil
            return
        }

        if equalizedPlayerItem === currentItem, let processor = equalizerTapProcessor {
            processor.updateConfig(enabled: equalizerEnabled, gains: equalizerGains)
            return
        }

        guard equalizerEnabled else {
            equalizedPlayerItem = nil
            equalizerTapProcessor = nil
            return
        }

        let processor = LXEqualizerAudioMixController(enabled: equalizerEnabled, gains: equalizerGains)
        guard let audioMix = processor.makeAudioMix(for: currentItem.asset) else {
            equalizedPlayerItem = nil
            equalizerTapProcessor = nil
            return
        }

        currentItem.audioMix = audioMix
        equalizedPlayerItem = currentItem
        equalizerTapProcessor = processor
    }

    // MARK: - QueuedAudioPlayer Event Handlers
`,
      },
      {
        from: `    func handleAudioPlayerStateChange(state: AVPlayerWrapperState) {
        sendEvent(withName: "playback-state", body: ["state": state.rawValue])
        postLifecycleEvent("state", state: state)
    }
`,
        to: `    func handleAudioPlayerStateChange(state: AVPlayerWrapperState) {
        refreshEqualizerAudioMix()
        sendEvent(withName: "playback-state", body: ["state": state.rawValue])
        postLifecycleEvent("state", state: state)
    }
`,
      },
      {
        from: `    func handleAudioPlayerQueueIndexChange(previousIndex: Int?, nextIndex: Int?) {
        var dictionary: [String: Any] = [ "position": player.currentTime ]
`,
        to: `    func handleAudioPlayerQueueIndexChange(previousIndex: Int?, nextIndex: Int?) {
        refreshEqualizerAudioMix()
        var dictionary: [String: Any] = [ "position": player.currentTime ]
`,
      },
    ],
  },
  {
    filePath: 'node_modules/react-native-track-player/ios/RNTrackPlayer/RNTrackPlayer.swift',
    changes: [
      {
        from: `    private var hasInitialized = false
    private let player = QueuedAudioPlayer()
    private var equalizerEnabled = false
    private var equalizerGains = LXEqualizerAudioMixController.normalizeGains([])
    private var equalizerTapProcessor: LXEqualizerAudioMixController?
    private weak var equalizedPlayerItem: AVPlayerItem?
`,
        to: `    private var hasInitialized = false
    private let player = QueuedAudioPlayer()
    private var soundEffectConfig = LXSoundEffectConfiguration()
    private var soundEffectTapProcessor: LXEqualizerAudioMixController?
    private weak var soundEffectPlayerItem: AVPlayerItem?
`,
      },
      {
        from: `        self.player.stop()
        equalizedPlayerItem = nil
        equalizerTapProcessor = nil
        self.player.nowPlayingInfoController.clear()
`,
        to: `        self.player.stop()
        soundEffectPlayerItem?.audioMix = nil
        soundEffectPlayerItem = nil
        soundEffectTapProcessor = nil
        self.player.nowPlayingInfoController.clear()
`,
      },
      {
        from: `        player.stop()
        equalizedPlayerItem = nil
        equalizerTapProcessor = nil
        postLifecycleEvent("reset", state: .idle, position: 0, rate: 0)
`,
        to: `        player.stop()
        soundEffectPlayerItem?.audioMix = nil
        soundEffectPlayerItem = nil
        soundEffectTapProcessor = nil
        postLifecycleEvent("reset", state: .idle, position: 0, rate: 0)
`,
      },
      {
        from: `    @objc private func handleSoundEffectConfigChanged(_ notification: Notification) {
        applySoundEffectConfig(notification.userInfo)
        refreshEqualizerAudioMix()
    }

    private func applySoundEffectConfig(_ userInfo: [AnyHashable: Any]?) {
        equalizerEnabled = userInfo?["enabled"] as? Bool ?? false
        let inputGains = userInfo?["gains"] as? [NSNumber] ?? []
        equalizerGains = LXEqualizerAudioMixController.normalizeGains(inputGains.map { $0.floatValue })
        equalizerTapProcessor?.updateConfig(enabled: equalizerEnabled, gains: equalizerGains)
    }

    private func refreshEqualizerAudioMix() {
        guard let currentItem = player.currentPlayerItem else {
            equalizedPlayerItem = nil
            equalizerTapProcessor = nil
            return
        }

        if equalizedPlayerItem === currentItem, let processor = equalizerTapProcessor {
            processor.updateConfig(enabled: equalizerEnabled, gains: equalizerGains)
            return
        }

        guard equalizerEnabled else {
            equalizedPlayerItem = nil
            equalizerTapProcessor = nil
            return
        }

        let processor = LXEqualizerAudioMixController(enabled: equalizerEnabled, gains: equalizerGains)
        guard let audioMix = processor.makeAudioMix(for: currentItem.asset) else {
            equalizedPlayerItem = nil
            equalizerTapProcessor = nil
            return
        }

        currentItem.audioMix = audioMix
        equalizedPlayerItem = currentItem
        equalizerTapProcessor = processor
    }
`,
        to: `    @objc private func handleSoundEffectConfigChanged(_ notification: Notification) {
        let nextConfig = LXSoundEffectConfiguration.fromUserInfo(notification.userInfo)
        if Thread.isMainThread {
            soundEffectConfig = nextConfig
            refreshSoundEffectAudioMix()
            return
        }
        DispatchQueue.main.async { [weak self] in
            self?.soundEffectConfig = nextConfig
            self?.refreshSoundEffectAudioMix()
        }
    }

    private func refreshSoundEffectAudioMixOnMainThread() {
        if Thread.isMainThread {
            refreshSoundEffectAudioMix()
            return
        }
        DispatchQueue.main.async { [weak self] in
            self?.refreshSoundEffectAudioMix()
        }
    }

    private func refreshSoundEffectAudioMix() {
        guard let currentItem = player.currentPlayerItem else {
            soundEffectPlayerItem = nil
            soundEffectTapProcessor = nil
            return
        }

        if soundEffectPlayerItem !== currentItem {
            soundEffectPlayerItem?.audioMix = nil
        }

        if let processor = soundEffectTapProcessor, soundEffectPlayerItem === currentItem {
            processor.updateConfig(soundEffectConfig)
            if soundEffectConfig.isActive {
                if currentItem.audioMix == nil, let audioMix = processor.makeAudioMix(for: currentItem.asset) {
                    currentItem.audioMix = audioMix
                }
            } else {
                currentItem.audioMix = nil
                soundEffectTapProcessor = nil
                soundEffectPlayerItem = nil
            }
            return
        }

        guard soundEffectConfig.isActive else {
            currentItem.audioMix = nil
            soundEffectPlayerItem = nil
            soundEffectTapProcessor = nil
            return
        }

        let processor = LXEqualizerAudioMixController(config: soundEffectConfig)
        guard let audioMix = processor.makeAudioMix(for: currentItem.asset) else {
            currentItem.audioMix = nil
            soundEffectPlayerItem = nil
            soundEffectTapProcessor = nil
            return
        }

        currentItem.audioMix = audioMix
        soundEffectPlayerItem = currentItem
        soundEffectTapProcessor = processor
    }
`,
      },
      {
        from: `    @objc private func handleSoundEffectConfigChanged(_ notification: Notification) {
        soundEffectConfig = LXSoundEffectConfiguration.fromUserInfo(notification.userInfo)
        soundEffectTapProcessor?.updateConfig(soundEffectConfig)
        refreshSoundEffectAudioMix()
    }

    private func refreshSoundEffectAudioMix() {
        guard let currentItem = player.currentPlayerItem else {
            soundEffectPlayerItem = nil
            soundEffectTapProcessor = nil
            return
        }

        if soundEffectPlayerItem !== currentItem {
            soundEffectPlayerItem?.audioMix = nil
        }

        if let processor = soundEffectTapProcessor, soundEffectPlayerItem === currentItem {
            processor.updateConfig(soundEffectConfig)
            if soundEffectConfig.isActive {
                if currentItem.audioMix == nil, let audioMix = processor.makeAudioMix(for: currentItem.asset) {
                    currentItem.audioMix = audioMix
                }
            } else {
                currentItem.audioMix = nil
                soundEffectTapProcessor = nil
                soundEffectPlayerItem = nil
            }
            return
        }

        guard soundEffectConfig.isActive else {
            currentItem.audioMix = nil
            soundEffectPlayerItem = nil
            soundEffectTapProcessor = nil
            return
        }

        let processor = LXEqualizerAudioMixController(config: soundEffectConfig)
        guard let audioMix = processor.makeAudioMix(for: currentItem.asset) else {
            currentItem.audioMix = nil
            soundEffectPlayerItem = nil
            soundEffectTapProcessor = nil
            return
        }

        currentItem.audioMix = audioMix
        soundEffectPlayerItem = currentItem
        soundEffectTapProcessor = processor
    }
`,
        to: `    @objc private func handleSoundEffectConfigChanged(_ notification: Notification) {
        soundEffectConfig = LXSoundEffectConfiguration.fromUserInfo(notification.userInfo)
        refreshSoundEffectAudioMix()
    }

    private func refreshSoundEffectAudioMix() {
        guard let currentItem = player.currentPlayerItem else {
            soundEffectPlayerItem = nil
            soundEffectTapProcessor = nil
            return
        }

        if soundEffectPlayerItem !== currentItem {
            soundEffectPlayerItem?.audioMix = nil
        }

        if let processor = soundEffectTapProcessor, soundEffectPlayerItem === currentItem {
            processor.updateConfig(soundEffectConfig)
            if soundEffectConfig.isActive {
                if currentItem.audioMix == nil, let audioMix = processor.makeAudioMix(for: currentItem.asset) {
                    currentItem.audioMix = audioMix
                }
            } else {
                currentItem.audioMix = nil
                soundEffectTapProcessor = nil
                soundEffectPlayerItem = nil
            }
            return
        }

        guard soundEffectConfig.isActive else {
            currentItem.audioMix = nil
            soundEffectPlayerItem = nil
            soundEffectTapProcessor = nil
            return
        }

        let processor = LXEqualizerAudioMixController(config: soundEffectConfig)
        guard let audioMix = processor.makeAudioMix(for: currentItem.asset) else {
            currentItem.audioMix = nil
            soundEffectPlayerItem = nil
            soundEffectTapProcessor = nil
            return
        }

        currentItem.audioMix = audioMix
        soundEffectPlayerItem = currentItem
        soundEffectTapProcessor = processor
    }
`,
      },
      {
        from: `    @objc private func handleSoundEffectConfigChanged(_ notification: Notification) {
        soundEffectConfig = LXSoundEffectConfiguration.fromUserInfo(notification.userInfo)
        refreshSoundEffectAudioMix()
    }

    private func refreshSoundEffectAudioMix() {
        guard let currentItem = player.currentPlayerItem else {
            soundEffectPlayerItem = nil
            soundEffectTapProcessor = nil
            return
        }

        if soundEffectPlayerItem !== currentItem {
            soundEffectPlayerItem?.audioMix = nil
        }

        if let processor = soundEffectTapProcessor, soundEffectPlayerItem === currentItem {
            processor.updateConfig(soundEffectConfig)
            if soundEffectConfig.isActive {
                if currentItem.audioMix == nil, let audioMix = processor.makeAudioMix(for: currentItem.asset) {
                    currentItem.audioMix = audioMix
                }
            } else {
                currentItem.audioMix = nil
                soundEffectTapProcessor = nil
                soundEffectPlayerItem = nil
            }
            return
        }

        guard soundEffectConfig.isActive else {
            currentItem.audioMix = nil
            soundEffectPlayerItem = nil
            soundEffectTapProcessor = nil
            return
        }

        let processor = LXEqualizerAudioMixController(config: soundEffectConfig)
        guard let audioMix = processor.makeAudioMix(for: currentItem.asset) else {
            currentItem.audioMix = nil
            soundEffectPlayerItem = nil
            soundEffectTapProcessor = nil
            return
        }

        currentItem.audioMix = audioMix
        soundEffectPlayerItem = currentItem
        soundEffectTapProcessor = processor
    }
`,
        to: `    @objc private func handleSoundEffectConfigChanged(_ notification: Notification) {
        let nextConfig = LXSoundEffectConfiguration.fromUserInfo(notification.userInfo)
        if Thread.isMainThread {
            soundEffectConfig = nextConfig
            refreshSoundEffectAudioMix()
            return
        }
        DispatchQueue.main.async { [weak self] in
            self?.soundEffectConfig = nextConfig
            self?.refreshSoundEffectAudioMix()
        }
    }

    private func refreshSoundEffectAudioMixOnMainThread() {
        if Thread.isMainThread {
            refreshSoundEffectAudioMix()
            return
        }
        DispatchQueue.main.async { [weak self] in
            self?.refreshSoundEffectAudioMix()
        }
    }

    private func refreshSoundEffectAudioMix() {
        guard let currentItem = player.currentPlayerItem else {
            soundEffectPlayerItem = nil
            soundEffectTapProcessor = nil
            return
        }

        if soundEffectPlayerItem !== currentItem {
            soundEffectPlayerItem?.audioMix = nil
        }

        if let processor = soundEffectTapProcessor, soundEffectPlayerItem === currentItem {
            processor.updateConfig(soundEffectConfig)
            if soundEffectConfig.isActive {
                if currentItem.audioMix == nil, let audioMix = processor.makeAudioMix(for: currentItem.asset) {
                    currentItem.audioMix = audioMix
                }
            } else {
                currentItem.audioMix = nil
                soundEffectTapProcessor = nil
                soundEffectPlayerItem = nil
            }
            return
        }

        guard soundEffectConfig.isActive else {
            currentItem.audioMix = nil
            soundEffectPlayerItem = nil
            soundEffectTapProcessor = nil
            return
        }

        let processor = LXEqualizerAudioMixController(config: soundEffectConfig)
        guard let audioMix = processor.makeAudioMix(for: currentItem.asset) else {
            currentItem.audioMix = nil
            soundEffectPlayerItem = nil
            soundEffectTapProcessor = nil
            return
        }

        currentItem.audioMix = audioMix
        soundEffectPlayerItem = currentItem
        soundEffectTapProcessor = processor
    }
`,
      },
      {
        from: `    func handleAudioPlayerStateChange(state: AVPlayerWrapperState) {
        refreshEqualizerAudioMix()
        sendEvent(withName: "playback-state", body: ["state": state.rawValue])
        postLifecycleEvent("state", state: state)
    }
`,
        to: `    func handleAudioPlayerStateChange(state: AVPlayerWrapperState) {
        refreshSoundEffectAudioMixOnMainThread()
        sendEvent(withName: "playback-state", body: ["state": state.rawValue])
        postLifecycleEvent("state", state: state)
    }
`,
      },
      {
        from: `    func handleAudioPlayerQueueIndexChange(previousIndex: Int?, nextIndex: Int?) {
        refreshEqualizerAudioMix()
        var dictionary: [String: Any] = [ "position": player.currentTime ]
`,
        to: `    func handleAudioPlayerQueueIndexChange(previousIndex: Int?, nextIndex: Int?) {
        refreshSoundEffectAudioMixOnMainThread()
        var dictionary: [String: Any] = [ "position": player.currentTime ]
`,
      },
      {
        from: `    func handleAudioPlayerStateChange(state: AVPlayerWrapperState) {
        refreshSoundEffectAudioMix()
        sendEvent(withName: "playback-state", body: ["state": state.rawValue])
        postLifecycleEvent("state", state: state)
    }
`,
        to: `    func handleAudioPlayerStateChange(state: AVPlayerWrapperState) {
        refreshSoundEffectAudioMixOnMainThread()
        sendEvent(withName: "playback-state", body: ["state": state.rawValue])
        postLifecycleEvent("state", state: state)
    }
`,
      },
      {
        from: `    func handleAudioPlayerQueueIndexChange(previousIndex: Int?, nextIndex: Int?) {
        refreshSoundEffectAudioMix()
        var dictionary: [String: Any] = [ "position": player.currentTime ]
`,
        to: `    func handleAudioPlayerQueueIndexChange(previousIndex: Int?, nextIndex: Int?) {
        refreshSoundEffectAudioMixOnMainThread()
        var dictionary: [String: Any] = [ "position": player.currentTime ]
`,
      },
    ],
  },
  {
    filePath: 'node_modules/react-native-track-player/ios/RNTrackPlayer/Models/Track.swift',
    changes: [
      {
        from: `    let headers: [String: Any]?
    let pitchAlgorithm: String?`,
        to: `    let headers: [String: String]?
    let userAgent: String?
    let contentType: String?
    let pitchAlgorithm: String?`,
      },
      {
        from: `        self.duration = dictionary["duration"] as? Double
        self.headers = dictionary["headers"] as? [String: Any]
        self.artworkURL = MediaURL(object: dictionary["artwork"])`,
        to: `        self.duration = (dictionary["duration"] as? NSNumber)?.doubleValue ?? dictionary["duration"] as? Double
        self.headers = Track.stringDictionary(dictionary["headers"])
        self.userAgent = dictionary["userAgent"] as? String
        self.contentType = dictionary["contentType"] as? String
        self.artworkURL = MediaURL(object: dictionary["artwork"])`,
      },
      {
        from: `    func getAssetOptions() -> [String: Any] {
        if let headers = headers {
            return ["AVURLAssetHTTPHeaderFieldsKey": headers]
        }
        
        return [:]
    }`,
        to: `    func getAssetOptions() -> [String: Any] {
        var httpHeaders = headers ?? [:]
        if let userAgent = userAgent?.trimmingCharacters(in: .whitespacesAndNewlines), !userAgent.isEmpty {
            let hasUserAgent = httpHeaders.keys.contains {
                $0.caseInsensitiveCompare("User-Agent") == .orderedSame
            }
            if !hasUserAgent {
                httpHeaders["User-Agent"] = userAgent
            }
        }

        var options: [String: Any] = [:]
        if !httpHeaders.isEmpty {
            options["AVURLAssetHTTPHeaderFieldsKey"] = httpHeaders
        }
        if let mimeType = resolvedMimeType() {
            options["AVURLAssetOutOfBandMIMETypeKey"] = mimeType
        }
        return options
    }

    private static func stringDictionary(_ value: Any?) -> [String: String]? {
        let pairs: [(Any, Any)]
        if let dictionary = value as? [String: Any] {
            pairs = dictionary.map { ($0.key, $0.value) }
        } else if let dictionary = value as? NSDictionary {
            pairs = dictionary.map { ($0.key, $0.value) }
        } else {
            return nil
        }

        var result: [String: String] = [:]
        for (key, item) in pairs {
            guard let name = key as? String else { continue }
            if let text = item as? String {
                result[name] = text
            }
        }
        return result.isEmpty ? nil : result
    }

    private func resolvedMimeType() -> String? {
        if let contentType = contentType, contentType.contains("/") {
            return contentType
        }
        switch url.value.pathExtension.lowercased() {
        case "mp3":
            return "audio/mpeg"
        case "flac":
            return "audio/flac"
        case "m4a", "mp4", "aac":
            return "audio/mp4"
        case "wav":
            return "audio/wav"
        case "ogg":
            return "audio/ogg"
        case "opus":
            return "audio/opus"
        default:
            return nil
        }
    }`,
      },
    ],
  },
  {
    filePath: 'node_modules/react-native-track-player/ios/RNTrackPlayer/RNTrackPlayer.swift',
    changes: [
      {
        from: `        // Progressively opt into AVAudioSession policies for background audio
        // and AirPlay 2.
        if #available(iOS 13.0, *) {
            try? AVAudioSession.sharedInstance().setCategory(sessionCategory, mode: sessionCategoryMode, policy: sessionCategory == .ambient ? .default : .longFormAudio, options: sessionCategoryOptions)
        } else if #available(iOS 11.0, *) {
            try? AVAudioSession.sharedInstance().setCategory(sessionCategory, mode: sessionCategoryMode, policy: sessionCategory == .ambient ? .default : .longForm, options: sessionCategoryOptions)
        } else {
            try? AVAudioSession.sharedInstance().setCategory(sessionCategory, mode: sessionCategoryMode, options: sessionCategoryOptions)
        }`,
        to: `        // Progressively opt into AVAudioSession policies for background audio
        // and AirPlay 2. 失败时退回普通 playback，避免会话停留在会被静音键掐掉的默认分类。
        let audioSession = AVAudioSession.sharedInstance()
        do {
            if #available(iOS 13.0, *) {
                try audioSession.setCategory(sessionCategory, mode: sessionCategoryMode, policy: sessionCategory == .ambient ? .default : .longFormAudio, options: sessionCategoryOptions)
            } else if #available(iOS 11.0, *) {
                try audioSession.setCategory(sessionCategory, mode: sessionCategoryMode, policy: sessionCategory == .ambient ? .default : .longForm, options: sessionCategoryOptions)
            } else {
                try audioSession.setCategory(sessionCategory, mode: sessionCategoryMode, options: sessionCategoryOptions)
            }
        } catch {
            print("AVAudioSession setCategory failed: \\(error.localizedDescription)")
            try? audioSession.setCategory(sessionCategory, mode: sessionCategoryMode, options: sessionCategoryOptions)
        }`,
      },
      {
        from: `    @objc(play:rejecter:)
    public func play(resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) {
        print("Starting/Resuming playback")
        try? AVAudioSession.sharedInstance().setActive(true)
        player.play()
        resolve(NSNull())
    }`,
        to: `    @objc(play:rejecter:)
    public func play(resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) {
        let startPlayback = {
            print("Starting/Resuming playback")
            do {
                try AVAudioSession.sharedInstance().setActive(true)
            } catch {
                print("AVAudioSession setActive failed: \\(error.localizedDescription)")
            }
            self.player.play()
        }
        if Thread.isMainThread {
            startPlayback()
        } else {
            DispatchQueue.main.async(execute: startPlayback)
        }
        resolve(NSNull())
    }`,
      },
      {
        from: `    @objc(add:before:resolver:rejecter:)
    public func add(trackDicts: [[String: Any]], before trackIndex: NSNumber, resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) {
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
            UIApplication.shared.beginReceivingRemoteControlEvents();
        }

        var tracks = [Track]()
        for trackDict in trackDicts {
            guard let track = Track(dictionary: trackDict) else {
                reject("invalid_track_object", "Track is missing a required key", nil)
                return
            }

            tracks.append(track)
        }

        var index: Int = 0
        if (trackIndex.intValue > player.items.count) {
            reject("index_out_of_bounds", "The track index is out of bounds", nil)
        } else if trackIndex.intValue == -1 { // -1 means no index was passed and therefore should be inserted at the end.
            index = player.items.count
            try? player.add(items: tracks, playWhenReady: false)
        } else {
            index = trackIndex.intValue
            try? player.add(items: tracks, at: trackIndex.intValue)
        }
        resolve(index)
    }`,
        to: `    private func trackDictionaries(from objects: NSArray) -> [[String: Any]] {
        var result: [[String: Any]] = []
        for item in objects {
            if let dict = item as? [String: Any] {
                result.append(dict)
                continue
            }
            guard let dict = item as? NSDictionary else { continue }
            var converted: [String: Any] = [:]
            for (key, value) in dict {
                guard let name = key as? String else { continue }
                converted[name] = value
            }
            result.append(converted)
        }
        return result
    }

    // 新架构下 JS 传入的 -1（追加到末尾）有时会变成 0。空队列上 add(at: 0) 会被 SwiftAudio 拒绝，
    // 原来用 try? 把错误吞掉并仍 resolve，后面的 skip 就会越界，界面只剩「音频加载失败」。
    @objc(add:before:resolver:rejecter:)
    public func add(trackObjects: NSArray, before trackIndex: NSNumber, resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) {
        print("Add entered count=\\(trackObjects.count) before=\\(trackIndex)")
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
            UIApplication.shared.beginReceivingRemoteControlEvents();
        }

        let trackDicts = trackDictionaries(from: trackObjects)
        if trackDicts.isEmpty {
            print("Add failed: could not read \\(trackObjects.count) track objects")
            reject("invalid_track_object", "Track objects could not be read", nil)
            return
        }

        var tracks = [Track]()
        for trackDict in trackDicts {
            guard let track = Track(dictionary: trackDict) else {
                print("Invalid track keys: \\(trackDict.keys)")
                reject("invalid_track_object", "Track is missing a required key", nil)
                return
            }
            tracks.append(track)
        }

        let requested = trackIndex.intValue
        let insertTracks = { () throws -> Int in
            let count = self.player.items.count
            if requested < 0 || requested >= count {
                let index = count
                try self.player.add(items: tracks, playWhenReady: false)
                print("Added \\(tracks.count) tracks at end, index \\(index), requested \\(requested)")
                return index
            }
            try self.player.add(items: tracks, at: requested)
            print("Added \\(tracks.count) tracks at \\(requested)")
            return requested
        }

        do {
            let index: Int
            if Thread.isMainThread {
                index = try insertTracks()
            } else {
                var inserted = 0
                var thrown: Error?
                DispatchQueue.main.sync {
                    do {
                        inserted = try insertTracks()
                    } catch {
                        thrown = error
                    }
                }
                if let thrown { throw thrown }
                index = inserted
            }
            resolve(index)
        } catch {
            print("Add tracks failed: \\(error)")
            reject("add_failed", "\\(error)", error)
        }
    }`,
      },
      {
        from: `    public func skip(to trackIndex: NSNumber, resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) {
        if (trackIndex.intValue < 0 || trackIndex.intValue >= player.items.count) {
            reject("index_out_of_bounds", "The track index is out of bounds", nil)
            return
        }`,
        to: `    public func skip(to trackIndex: NSNumber, resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) {
        if (trackIndex.intValue < 0 || trackIndex.intValue >= player.items.count) {
            print("Skip rejected index \\(trackIndex.intValue) count \\(player.items.count)")
            reject("index_out_of_bounds", "The track index is out of bounds", nil)
            return
        }`,
      },
      {
        from: `    func handleAudioPlayerFailed(error: Error?) {
        sendEvent(withName: "playback-error", body: ["error": error?.localizedDescription])
        postLifecycleEvent("error", extra: ["error": error?.localizedDescription ?? ""])
    }`,
        to: `    func handleAudioPlayerFailed(error: Error?) {
        print("Audio player failed: \\(error?.localizedDescription ?? "unknown")")
        sendEvent(withName: "playback-error", body: ["error": error?.localizedDescription])
        postLifecycleEvent("error", extra: ["error": error?.localizedDescription ?? ""])
    }`,
      },
    ],
  },
  {
    filePath: 'node_modules/react-native-track-player/react-native-track-player.podspec',
    changes: [
      {
        from: '  s.source_files = "ios/**/*.{h,m,swift}"',
        to: '  s.source_files = "ios/**/*.{h,m,mm,swift}"',
      },
    ],
  },
  {
    filePath: 'node_modules/react-native-track-player/lib/trackPlayer.js',
    changes: [
      {
        from: `function resolveImportedPath(path) {
    if (!path)
        return undefined;
    return resolveAssetSource(path) || path;
}`,
        to: `function resolveImportedPath(path) {
    if (!path)
        return undefined;
    // RN 0.81 里这个 require 返回的是模块对象，不再是函数。
    // 远程播放地址不需要解析成本地资源，直接用原路径。
    var resolver = resolveAssetSource;
    if (resolver && typeof resolver !== "function")
        resolver = resolver.default;
    if (typeof resolver !== "function")
        return path;
    return resolver(path) || path;
}`,
      },
    ],
  },
  {
    filePath: 'node_modules/react-native-track-player/ios/RNTrackPlayer/Support/RNTrackPlayer-Bridging-Header.h',
    changes: [
      {
        from: `#import <React/RCTConvert.h>
`,
        to: `#import <React/RCTConvert.h>
#import "LXSharedIRConvolutionBridge.h"
`,
      },
    ],
  },
]

const patchFile = async({ filePath, changes }) => {
  const resolvedPath = path.join(rootPath, filePath)
  console.log(`Patching ${filePath}`)

  const file = await fs.promises.readFile(resolvedPath, 'utf8')
  const eol = file.includes('\r\n') ? '\r\n' : '\n'
  let normalizedFile = file.replace(/\r\n/g, '\n')
  const originalFile = normalizedFile

  for (const { from, to } of changes) {
    if (normalizedFile.includes(to)) continue
    if (!normalizedFile.includes(from)) continue
    normalizedFile = normalizedFile.replace(from, to)
  }

  if (normalizedFile != originalFile) await fs.promises.writeFile(resolvedPath, normalizedFile.replace(/\n/g, eol))
}

const walkFiles = async(dirPath, visitor) => {
  const entries = await fs.promises.readdir(dirPath, { withFileTypes: true })
  for (const entry of entries) {
    const entryPath = path.join(dirPath, entry.name)
    if (entry.isDirectory()) await walkFiles(entryPath, visitor)
    else await visitor(entryPath)
  }
}

const findFile = async(dirPath, fileName) => {
  let matchedPath = null
  await walkFiles(dirPath, async(filePath) => {
    if (matchedPath || path.basename(filePath) != fileName) return
    matchedPath = filePath
  })
  return matchedPath
}

const patchFileByRegex = async({ filePath, pattern, replacement }) => {
  const resolvedPath = path.join(rootPath, filePath)
  console.log(`Patching ${filePath}`)

  const file = await fs.promises.readFile(resolvedPath, 'utf8')
  const eol = file.includes('\r\n') ? '\r\n' : '\n'
  const normalizedFile = file.replace(/\r\n/g, '\n')
  if (normalizedFile.includes(replacement.trim())) return
  const nextFile = normalizedFile.replace(pattern, replacement)

  if (nextFile == normalizedFile) throw new Error('Patch pattern not found')
  if (nextFile != normalizedFile) await fs.promises.writeFile(resolvedPath, nextFile.replace(/\n/g, eol))
}

const ensureFileContent = async({ filePath, content }) => {
  const resolvedPath = path.join(rootPath, filePath)
  console.log(`Ensuring ${filePath}`)

  await fs.promises.mkdir(path.dirname(resolvedPath), { recursive: true })
  const file = await fs.promises.readFile(resolvedPath, 'utf8').catch(() => '')
  const eol = file.includes('\r\n') ? '\r\n' : '\n'
  const normalizedFile = file.replace(/\r\n/g, '\n')
  const normalizedContent = content.replace(/\r\n/g, '\n')

  if (normalizedFile == normalizedContent) return
  await fs.promises.writeFile(resolvedPath, normalizedContent.replace(/\n/g, eol))
}

const patchSwiftAudioSeek = async() => {
  const baseDir = path.join(rootPath, 'node_modules/react-native-track-player/ios/RNTrackPlayer')
  if (!fs.existsSync(baseDir)) {
    console.log('Skip SwiftAudio seek patch: react-native-track-player source not found')
    return
  }
  const wrapperPath = await findFile(baseDir, 'AVPlayerWrapper.swift')
  if (!wrapperPath) {
    console.log('Skip SwiftAudio seek patch: AVPlayerWrapper.swift not found')
    return
  }

  const relativePath = path.relative(rootPath, wrapperPath)
  await patchFileByRegex({
    filePath: relativePath,
    pattern: /func seek\(to seconds: TimeInterval\) \{[\s\S]*?func seek\(by seconds: TimeInterval\) \{/,
    replacement: `func seek(to seconds: TimeInterval) {
        // if the player is loading then we need to defer seeking until it's ready.
        if (avPlayer.currentItem == nil) {
            timeToSeekToAfterLoading = seconds
        } else {
            let time = CMTimeMakeWithSeconds(seconds, preferredTimescale: CMTimeScale(NSEC_PER_SEC))
            let performSeek = { [weak self] (completion: @escaping (Bool) -> Void) in
                guard let self = self else {
                    completion(false)
                    return
                }
                self.currentItem?.cancelPendingSeeks()
                self.avPlayer.seek(to: time, toleranceBefore: CMTime.zero, toleranceAfter: CMTime.zero, completionHandler: completion)
            }

            performSeek { [weak self] finished in
                guard let self = self else { return }
                let currentTime = self.avPlayer.currentTime().seconds
                if finished && !currentTime.isNaN && abs(currentTime - seconds) > 0.2 {
                    performSeek { [weak self] retryFinished in
                        guard let self = self else { return }
                        self.delegate?.AVWrapper(seekTo: Double(seconds), didFinish: retryFinished)
                    }
                    return
                }
                self.delegate?.AVWrapper(seekTo: Double(seconds), didFinish: finished)
            }
        }
    }
    func seek(by seconds: TimeInterval) {`,
  })
}

const patchTrackPlayerSoundEffectRefresh = async() => {
  const filePath = 'node_modules/react-native-track-player/ios/RNTrackPlayer/RNTrackPlayer.swift'

  await patchFileByRegex({
    filePath,
    pattern: /@objc private func handleSoundEffectConfigChanged\(_ notification: Notification\) \{[\s\S]*?\n\s{4}\/\/ MARK: - QueuedAudioPlayer Event Handlers/,
    replacement: `@objc private func handleSoundEffectConfigChanged(_ notification: Notification) {
        let nextConfig = LXSoundEffectConfiguration.fromUserInfo(notification.userInfo)
        if Thread.isMainThread {
            soundEffectConfig = nextConfig
            refreshSoundEffectAudioMix()
            return
        }
        DispatchQueue.main.async { [weak self] in
            self?.soundEffectConfig = nextConfig
            self?.refreshSoundEffectAudioMix()
        }
    }

    private func refreshSoundEffectAudioMixOnMainThread() {
        if Thread.isMainThread {
            refreshSoundEffectAudioMix()
            return
        }
        DispatchQueue.main.async { [weak self] in
            self?.refreshSoundEffectAudioMix()
        }
    }

    private func refreshSoundEffectAudioMix() {
        guard let currentItem = player.currentPlayerItem else {
            soundEffectPlayerItem = nil
            soundEffectTapProcessor = nil
            return
        }

        if soundEffectPlayerItem !== currentItem {
            soundEffectPlayerItem?.audioMix = nil
        }

        if let processor = soundEffectTapProcessor, soundEffectPlayerItem === currentItem {
            processor.updateConfig(soundEffectConfig)
            if soundEffectConfig.isActive {
                if currentItem.audioMix == nil, let audioMix = processor.makeAudioMix(for: currentItem.asset) {
                    currentItem.audioMix = audioMix
                }
            } else {
                currentItem.audioMix = nil
                soundEffectTapProcessor = nil
                soundEffectPlayerItem = nil
            }
            return
        }

        guard soundEffectConfig.isActive else {
            currentItem.audioMix = nil
            soundEffectPlayerItem = nil
            soundEffectTapProcessor = nil
            return
        }

        let processor = LXEqualizerAudioMixController(config: soundEffectConfig)
        guard let audioMix = processor.makeAudioMix(for: currentItem.asset) else {
            currentItem.audioMix = nil
            soundEffectPlayerItem = nil
            soundEffectTapProcessor = nil
            return
        }

        currentItem.audioMix = audioMix
        soundEffectPlayerItem = currentItem
        soundEffectTapProcessor = processor
    }

    // A rejected stream can fail the item while AVPlayer itself remains ready.
    private var itemStatusObservation: NSKeyValueObservation?
    private weak var observedPlaybackItem: AVPlayerItem?

    private func observePlaybackFailure() {
        let current = player.currentPlayerItem
        guard observedPlaybackItem !== current else { return }
        itemStatusObservation?.invalidate()
        observedPlaybackItem = current
        itemStatusObservation = current?.observe(\\.status, options: [.initial, .new]) { [weak self] item, _ in
            guard item.status == .failed else { return }
            DispatchQueue.main.async { [weak self, weak item] in
                guard let self = self, let item = item, self.player.currentPlayerItem === item,
                      self.itemStatusObservation != nil else { return }
                self.itemStatusObservation?.invalidate()
                self.itemStatusObservation = nil
                self.handleAudioPlayerFailed(error: item.error)
            }
        }
    }

    // MARK: - QueuedAudioPlayer Event Handlers`,
  })

  await patchFileByRegex({
    filePath,
    pattern: /func handleAudioPlayerStateChange\(state: AVPlayerWrapperState\) \{[\s\S]*?\n\s{4}\}/,
    replacement: `func handleAudioPlayerStateChange(state: AVPlayerWrapperState) {
        DispatchQueue.main.async { [weak self] in self?.observePlaybackFailure() }
        refreshSoundEffectAudioMixOnMainThread()
        sendEvent(withName: "playback-state", body: ["state": state.rawValue])
        postLifecycleEvent("state", state: state)
    }`,
  })

  await patchFileByRegex({
    filePath,
    pattern: /func handleAudioPlayerQueueIndexChange\(previousIndex: Int\?, nextIndex: Int\?\) \{[\s\S]*?\n\s{8}var dictionary: \[String: Any\] = \[ "position": player.currentTime \]/,
    replacement: `func handleAudioPlayerQueueIndexChange(previousIndex: Int?, nextIndex: Int?) {
        refreshSoundEffectAudioMixOnMainThread()
        var dictionary: [String: Any] = [ "position": player.currentTime ]`,
  })
}

;(async() => {
  for (const target of patchTargets) {
    try {
      await patchFile(target)
    } catch (err) {
      console.error(`Patch ${target.filePath} failed: ${err.message}`)
    }
  }
  try {
    await patchSwiftAudioSeek()
  } catch (err) {
    console.error(`Patch SwiftAudio seek failed: ${err.message}`)
  }
  try {
    await patchTrackPlayerSoundEffectRefresh()
  } catch (err) {
    console.error(`Patch TrackPlayer sound effect refresh failed: ${err.message}`)
  }
  try {
    await ensureFileContent({
      filePath: 'node_modules/react-native-track-player/ios/RNTrackPlayer/LXEqualizerAudioMix.swift',
      content: equalizerAudioMixSwiftSource,
    })
  } catch (err) {
    console.error(`Ensure LXEqualizerAudioMix.swift failed: ${err.message}`)
  }
  try {
    await ensureFileContent({
      filePath: 'node_modules/react-native-background-timer/ios/RNBackgroundTimer.m',
      content: backgroundTimerNativeSource,
    })
  } catch (err) {
    console.error(`Ensure RNBackgroundTimer.m failed: ${err.message}`)
  }
  try {
    await ensureFileContent({
      filePath: 'node_modules/react-native-track-player/ios/RNTrackPlayer/LXSharedIRConvolutionKernel.hpp',
      content: sharedIRKernelSource,
    })
    await ensureFileContent({
      filePath: 'node_modules/react-native-track-player/ios/RNTrackPlayer/LXSharedIRConvolutionBridge.h',
      content: sharedIRBridgeHeaderSource,
    })
    await ensureFileContent({
      filePath: 'node_modules/react-native-track-player/ios/RNTrackPlayer/LXSharedIRConvolutionBridge.mm',
      content: sharedIRBridgeSource,
    })
  } catch (err) {
    console.error(`Ensure shared IR bridge failed: ${err.message}`)
  }
  try {
    // 新架构下让 TrackPlayer 的 headless 任务跑在当前 ReactHost 里，不再另起旧架构 JS 运行时
    await ensureFileContent({
      filePath: 'node_modules/react-native-track-player/android/src/main/java/com/guichaguri/trackplayer/service/HeadlessJsTaskService.java',
      content: trackPlayerHeadlessTaskServiceSource,
    })
  } catch (err) {
    console.error(`Ensure TrackPlayer HeadlessJsTaskService failed: ${err.message}`)
  }
  console.log('\nDependencies patch finished.\n')
})()
