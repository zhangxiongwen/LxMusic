<!-- Fork: zhangxiongwen/LxMusic — 基于 [LX-Y-Music-IOS](https://github.com/1970905901/LX-Y-Music-IOS) + CarPlay（com.lxmusicmobile.dev） -->
<p align="center"><a href="https://github.com/zhangxiongwen/LxMusic"><img width="200" src="doc/images/icon.png" alt="lx-music logo"></a></p>

<h1 align="center">LX Music 移动版</h1>

<p align="center">基于 React Native 开发的音乐播放器，支持 iOS、Android 和 Apple CarPlay</p>

本项目基于 LX Music，适配 iOS 和 Android，iOS 版也已支持 **Apple CarPlay**。将 iPhone 连接到支持 CarPlay 的车机后，即可在车载屏幕上浏览推荐歌单和排行榜、播放收藏歌曲或查看播放历史。

技术上，项目已升级到 React Native 0.81 和 React 19，并启用新架构。Android 端完成了 16KB 内存页对齐适配，可在 Android 15 及以上的 16KB 页大小设备上正常安装和运行。

## iOS 适配界面

<p align="center">
  <img src="doc/images/000-recommend.png" width="32%" alt="推荐" />
  <img src="doc/images/111-search.png" width="32%" alt="搜索" />
  <img src="doc/images/222-mine.png" width="32%" alt="我的" />
</p>
<p align="center">推荐 · 搜索 · 我的</p>

<p align="center">
  <img src="doc/images/333-settings.png" width="32%" alt="设置" />
  <img src="doc/images/444-songlist.png" width="32%" alt="歌单" />
</p>
<p align="center">设置 · 歌单</p>

## CarPlay 适配界面

在「推荐」页浏览排行榜和歌单，或从「收藏」页直接点播喜欢的歌曲。播放页支持切歌、暂停，以及快进或快退 15 秒。

<p align="center">
  <img src="doc/images/carplay-recommend.png" width="49%" alt="CarPlay 推荐首页，包含每日推荐和排行榜入口" />
  <img src="doc/images/carplay-favorites.png" width="49%" alt="CarPlay 我的收藏歌曲列表" />
</p>
<p align="center">推荐首页 · 我的收藏</p>

<p align="center">
  <img src="doc/images/carplay-now-playing.png" width="49%" alt="CarPlay 正在播放，显示专辑封面、进度和播放控制按钮" />
  <img src="doc/images/carplay-chart.png" width="49%" alt="CarPlay 流行指数榜歌曲列表" />
</p>
<p align="center">正在播放 · 排行榜列表</p>

以上截图来自连接 iPhone 的 CarPlay Simulator。

### CarPlay 打包注意事项

**自行打包并保留 CarPlay 功能时，签名所用的 Apple 开发者团队需要先获得 Apple 批准的 CarPlay 音频应用权限。** 安装已正确签名的版本时，用户无需自行申请。

1. **申请权限。** 使用签名团队的开发者账号填写 [Apple CarPlay 权限申请表](https://developer.apple.com/contact/carplay/)，应用类型选择音频（Audio）。[组织账号由账户持有人（Account Holder）提交申请](https://developer.apple.com/help/account/capabilities/capability-requests/)。
2. **配置 App ID。** 获批后，在 [Apple Developer](https://developer.apple.com/account/) 的 **Certificates, Identifiers & Profiles → Identifiers** 中，选择与应用 Bundle ID 对应的 App ID，启用 **CarPlay Audio App** 并保存。使用自己的团队打包时，请将项目的 Bundle ID 改为该团队注册的标识符。
3. **更新签名。** 为该 App ID 重新生成所需的开发或分发描述文件（Provisioning Profile）。用 Xcode 打开 `ios/LxMusicMobile.xcworkspace`，选择 **LxMusicMobile → Signing & Capabilities**。项目默认使用自动签名，按 [Apple 的 CarPlay 配置指南](https://developer.apple.com/documentation/carplay/preparing-your-ios-app-for-carplay-development) 关闭 **Automatically manage signing**，为需要打包的配置选择对应团队和描述文件。

项目已在 [LxMusicMobile.entitlements](ios/LxMusicMobile/LxMusicMobile.entitlements) 中声明 `com.apple.developer.carplay-audio`。如果签名报错或车机上看不到应用，请检查描述文件是否包含同一权限。仅在项目中添加这个键无法获得授权。

## 项目说明

本软件（LX Music）完全免费，代码已开源。开源地址：<https://github.com/zhangxiongwen/LxMusic>

由于软件开发的初衷仅是为了对新技术的学习与研究，因此软件直至停止维护都将会一直保持纯净。

目前本项目的原始发布地址**只有 GitHub**，其他渠道均为第三方转载发布，可信度请自行鉴别。

### 致谢

本软件基于以下上游项目构建，在此致以诚挚的感谢：

- [https://github.com/Q-1515/lx-music-mobile/tree/ios-adaptation](https://github.com/Q-1515/lx-music-mobile/tree/ios-adaptation)
- [https://github.com/WalnutBai/lx-lxwalnut-music-mobile/tree/main-debug](https://github.com/WalnutBai/lx-lxwalnut-music-mobile/tree/main-debug)
- [https://github.com/1970905901/LX-Y-Music-IOS](https://github.com/1970905901/LX-Y-Music-IOS)

### 赞赏支持

若你觉得本软件不错，欢迎赞赏支持开发者：

<p align="center"><img src="doc/images/reward-qrcode.jpg" width="240" alt="赞赏码"></p>

## 项目协议

本项目基于 [Apache License 2.0](https://github.com/lyswhut/lx-music-mobile/blob/master/LICENSE) 许可证发行，以下协议是对于 Apache License 2.0 的补充，如有冲突，以以下协议为准。

---

*词语约定：本协议中的“本项目”指 LX Music（洛雪音乐）移动版项目；“使用者”指签署本协议的使用者；“官方音乐平台”指对本项目内置的包括酷我、酷狗、咪咕等音乐源的官方平台统称；“版权数据”指包括但不限于图像、音频、名字等在内的他人拥有所属版权的数据。*

### 一、数据来源

1.1 本项目的各官方平台在线数据来源原理是从其公开服务器中拉取数据（与未登录状态在官方平台 APP 获取的数据相同），经过对数据简单地筛选与合并后进行展示，因此本项目不对数据的合法性、准确性负责。

1.2 本项目本身没有获取某个音频数据的能力，本项目使用的在线音频数据来源来自软件设置内“自定义源”设置所选择的“源”返回的在线链接。例如播放某首歌，本项目所做的只是将希望播放的歌曲名、艺术家等信息传递给“源”，若“源”返回了一个链接，则本项目将认为这就是该歌曲的音频数据而进行使用，至于这是不是正确的音频数据本项目无法校验其准确性，所以使用本项目的过程中可能会出现希望播放的音频与实际播放的音频不对应或者无法播放的问题。

1.3 本项目的非官方平台数据（例如“我的列表”内列表）来自使用者本地系统或者使用者连接的同步服务，本项目不对这些数据的合法性、准确性负责。

### 二、版权数据

2.1 使用本项目的过程中可能会产生版权数据。对于这些版权数据，本项目不拥有它们的所有权。为了避免侵权，使用者务必在 **24 小时内** 清除使用本项目的过程中所产生的版权数据。

### 三、音乐平台别名

3.1 本项目内的官方音乐平台别名为本项目内对官方音乐平台的一个称呼，不包含恶意。如果官方音乐平台觉得不妥，可联系本项目更改或移除。

### 四、资源使用

4.1 本项目内使用的部分包括但不限于字体、图片等资源来源于互联网。如果出现侵权可联系本项目移除。

### 五、免责声明

5.1 由于使用本项目产生的包括由于本协议或由于使用或无法使用本项目而引起的任何性质的任何直接、间接、特殊、偶然或结果性损害（包括但不限于因商誉损失、停工、计算机故障或故障引起的损害赔偿，或任何及所有其他商业损害或损失）由使用者负责。

### 六、使用限制

6.1 本项目完全免费，且开源发布于 GitHub 面向全世界人用作对技术的学习交流。本项目不对项目内的技术可能存在违反当地法律法规的行为作保证。

6.2 **禁止在违反当地法律法规的情况下使用本项目。** 对于使用者在明知或不知当地法律法规不允许的情况下使用本项目所造成的任何违法违规行为由使用者承担，本项目不承担由此造成的任何直接、间接、特殊、偶然或结果性责任。

### 七、版权保护

7.1 音乐平台不易，请尊重版权，支持正版。

### 八、非商业性质

8.1 本项目仅用于对技术可行性的探索及研究，不接受任何商业（包括但不限于广告等）合作及捐赠。

### 九、接受协议

9.1 若你使用了本项目，即代表你接受本协议。
