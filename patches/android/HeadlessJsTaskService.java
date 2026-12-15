package com.guichaguri.trackplayer.service;

import android.app.Service;
import android.content.Intent;
import android.os.IBinder;
import androidx.annotation.Nullable;
import com.facebook.react.ReactApplication;
import com.facebook.react.ReactHost;
import com.facebook.react.ReactInstanceEventListener;
import com.facebook.react.ReactInstanceManager;
import com.facebook.react.ReactNativeHost;
import com.facebook.react.bridge.ReactContext;
import com.facebook.react.bridge.UiThreadUtil;
import com.facebook.react.internal.featureflags.ReactNativeFeatureFlags;
import com.facebook.react.jstasks.HeadlessJsTaskConfig;
import com.facebook.react.jstasks.HeadlessJsTaskContext;
import com.facebook.react.jstasks.HeadlessJsTaskEventListener;
import java.util.Set;
import java.util.concurrent.CopyOnWriteArraySet;

// 由 dependencies-patch.js 覆盖写入（源文件：patches/android/HeadlessJsTaskService.java）。
// 新架构（bridgeless）下应用跑在 ReactHost 上。原实现走 ReactNativeHost.getReactInstanceManager()，
// 会另起一个旧架构 JS 运行时：TrackPlayer 任务在那边没注册，主运行时也收不到播放事件，
// 界面一直停在「缓冲中」。这里改成在当前 ReactHost 的上下文里启动任务。
public abstract class HeadlessJsTaskService extends Service implements HeadlessJsTaskEventListener {

  private final Set<Integer> mActiveTasks = new CopyOnWriteArraySet<>();

  @Override
  public int onStartCommand(Intent intent, int flags, int startId) {
    HeadlessJsTaskConfig taskConfig = getTaskConfig(intent);
    if (taskConfig != null) {
      startTask(taskConfig);
      return START_REDELIVER_INTENT;
    }
    return START_NOT_STICKY;
  }

  protected @Nullable HeadlessJsTaskConfig getTaskConfig(Intent intent) {
    return null;
  }

  @Override
  public @Nullable IBinder onBind(Intent intent) {
    return null;
  }

  protected void startTask(final HeadlessJsTaskConfig taskConfig) {
    UiThreadUtil.assertOnUiThread();
    final ReactHost reactHost = getReactHost();
    if (reactHost != null) {
      ReactContext reactContext = reactHost.getCurrentReactContext();
      if (reactContext == null) {
        reactHost.addReactInstanceEventListener(
          new ReactInstanceEventListener() {
            @Override
            public void onReactContextInitialized(ReactContext reactContext) {
              invokeStartTask(reactContext, taskConfig);
              reactHost.removeReactInstanceEventListener(this);
            }
          });
        reactHost.start();
      } else {
        invokeStartTask(reactContext, taskConfig);
      }
      return;
    }

    final ReactInstanceManager reactInstanceManager =
      getReactNativeHost().getReactInstanceManager();
    ReactContext reactContext = reactInstanceManager.getCurrentReactContext();
    if (reactContext == null) {
      reactInstanceManager.addReactInstanceEventListener(
        new ReactInstanceEventListener() {
          @Override
          public void onReactContextInitialized(ReactContext reactContext) {
            invokeStartTask(reactContext, taskConfig);
            reactInstanceManager.removeReactInstanceEventListener(this);
          }
        });
      reactInstanceManager.createReactContextInBackground();
    } else {
      invokeStartTask(reactContext, taskConfig);
    }
  }

  private void invokeStartTask(ReactContext reactContext, final HeadlessJsTaskConfig taskConfig) {
    final HeadlessJsTaskContext headlessJsTaskContext =
      HeadlessJsTaskContext.getInstance(reactContext);
    headlessJsTaskContext.addTaskEventListener(this);

    UiThreadUtil.runOnUiThread(() -> {
      int taskId = headlessJsTaskContext.startTask(taskConfig);
      mActiveTasks.add(taskId);
    });
  }

  @Override
  public void onDestroy() {
    super.onDestroy();

    ReactContext reactContext = null;
    ReactHost reactHost = getReactHost();
    if (reactHost != null) {
      reactContext = reactHost.getCurrentReactContext();
    } else if (getReactNativeHost().hasInstance()) {
      reactContext = getReactNativeHost().getReactInstanceManager().getCurrentReactContext();
    }
    if (reactContext != null) {
      HeadlessJsTaskContext.getInstance(reactContext).removeTaskEventListener(this);
    }
  }

  @Override
  public void onHeadlessJsTaskStart(int taskId) {}

  @Override
  public void onHeadlessJsTaskFinish(int taskId) {
    mActiveTasks.remove(taskId);
    if (mActiveTasks.size() == 0) {
      stopSelf();
    }
  }

  protected ReactNativeHost getReactNativeHost() {
    return ((ReactApplication) getApplication()).getReactNativeHost();
  }

  /** 新架构下返回应用的 ReactHost；旧架构返回 null，走 ReactNativeHost。 */
  protected @Nullable ReactHost getReactHost() {
    if (!ReactNativeFeatureFlags.enableBridgelessArchitecture()) return null;
    return ((ReactApplication) getApplication()).getReactHost();
  }
}
