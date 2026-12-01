# MOTION · 个人训练手记

MOTION 是一款面向力量训练者的个人训练日志，支持 **Android 和 Web**。到健身房，打开今天的训练日，就能看到要练的动作和上次用的重量。组间记下次数、启动休息计时；练完收下一张训练小票。几周后再翻开，同一个动作练了多少、哪次加了重量，都有记录可查。

![MOTION 的今日训练与卧推记录界面](docs/screenshots/cover.webp)

<p>
  <a href="https://github.com/bluebirdflew4288-ui/motion-personal-training/releases/download/v0.2.3/MOTION-0.2.3-android.apk">
    <img src="docs/assets/download-android-apk.svg" alt="下载 Android 版（v0.2.3 APK）" height="44">
  </a>
  &nbsp;
  <a href="https://github.com/bluebirdflew4288-ui/motion-personal-training/releases/tag/v0.2.3">
    <img src="docs/assets/release-notes-link.svg" alt="v0.2.3 发行说明" height="44">
  </a>
</p>

计划、记组、计时和复盘都可以离线使用，训练记录保存在设备上。想一边练一边问，可以打开电子教练小窗，继续在同一页记组。

[看训练过程](#带着计划去训练) · [看训练小票](#把一次训练留成一张小票) · [开始使用](#开始使用)

## 带着计划去训练

第一次打开 MOTION，先给计划起个名字，添加训练日和动作。你可以用「推、拉、腿」轮换，也可以按自己的节奏编排多个计划。首页记住循环练到哪一天。临时想骑动感单车、走坡或休息一天，也能单独记下。

<table>
<tr><td width="50%"><strong>计划里安排一轮怎么练</strong></td><td width="50%"><strong>首页决定今天练什么</strong></td></tr>
<tr><td><a href="docs/screenshots/plans.webp"><img src="docs/screenshots/plans.webp" alt="三日循环计划列出推 A、拉 A、腿 A，可分别编辑动作和调整顺序"></a></td><td><a href="docs/screenshots/today.webp"><img src="docs/screenshots/today.webp" alt="今日训练选中了推 A，可查看动作、切换训练日或开始临时有氧"></a></td></tr>
</table>

## 在两组之间记下真正做了什么

卧推做完第一组，填「50 kg、8 次」，点完成就开始倒数。上次卧推的重量和逐组次数就在旁边；如果这组特别吃力，可以延长休息或调整后面的目标。热身与正式组分开记录，也支持递减组、超级组、杠铃配片速算和器械档位备忘。临时换了动作，结束时还能选择把今天的编排同步回原计划。

**电子教练也能跟着这次训练走。** 组间休息时，可以在小窗里输入「上一组卧推 50 公斤，做了 8 次」，请教练代记。想讨论刚才的引体向上，也可以接着问「掉到 8 个以下，刺激够不够」。开启联网后，回答会区分实际引用和其他检索来源。模型和思考档位都能从输入框旁切换。

<table>
<tr><td width="50%"><strong>卧推第一组已记，休息计时开始</strong></td><td width="50%"><strong>教练接着上一轮讨论引体向上</strong></td></tr>
<tr><td><a href="docs/screenshots/workout.webp"><img src="docs/screenshots/workout.webp" alt="卧推第一组记录为 50 公斤 8 次，顶部显示三分钟组间倒计时"></a></td><td><a href="docs/screenshots/coach.webp"><img src="docs/screenshots/coach.webp" alt="电子教练对话示例，回答下方分别列出实际引用和其他检索来源"></a></td></tr>
</table>

## 把一次训练留成一张小票

这次推日练了 **47 分钟、9 个正式组**。小票上除了动作明细，还标出了三项个人纪录（PR）。其中，自由杠铃卧推从此前最高的 50 kg 到了 **52.5 kg × 10 次**。小票可以保存成 PNG。过几天想起有一组记错了，可以在历史页按日期、动作或备注找回，再打开纠正。

把时间拉长，统计页能看到每周练了几次、各个训练日累计多少组，也能单独追踪一个动作的表现。下图的演示记录共有六次训练、54 个正式组。

<table>
<tr><td width="50%"><strong>训练小票 · 留下今天的个人纪录</strong></td><td width="50%"><strong>训练统计 · 回看几周的积累</strong></td></tr>
<tr><td><a href="docs/screenshots/receipt.webp"><img src="docs/screenshots/receipt.webp" alt="47 分钟的完赛小票，列出 9 组训练以及卧推等三个动作刷新的个人纪录"></a></td><td><a href="docs/screenshots/progress.webp"><img src="docs/screenshots/progress.webp" alt="统计页显示六次训练共 54 组，并按周展示训练频率"></a></td></tr>
</table>

以上均为手机尺寸的实际应用界面，训练记录使用合成数据。教练截图使用演示对话与检索结果。

## 记录保存在自己的设备上

日常记录无需账号。换机前，在「设置 → 导出 JSON 备份」带走计划、训练历史和相关设置；恢复时先预览，再确认覆盖。如果只是想把一套计划给朋友，可以分享计划模板，让对方导入动作编排。在线教练单独配置，启用后，所选模型服务会收到发送的消息、附件和相关训练摘要。[计划模板说明](docs/templates/plan-template-v1.md)

## 开始使用

**体验本文展示的 v0.2.3**，可以在电脑上运行 Web 版。安装 Node.js 22.12 或更高版本，下载仓库后在根目录执行以下命令，打开终端显示的地址即可。基础训练功能无需模型密钥。

```sh
cd app
npm ci
npm run dev
```

**Android** 公开正式安装包为 **v0.2.3（versionCode 26，Android 7.0+ / minSdk 24）**，APK 作为 GitHub Release 资产分发，不提交至 Git 仓库；仓库内保留历史参考包 **v0.2.0（code 21）**。[下载 v0.2.3 Android APK](https://github.com/bluebirdflew4288-ui/motion-personal-training/releases/download/v0.2.3/MOTION-0.2.3-android.apk) · [v0.2.3 发行说明](https://github.com/bluebirdflew4288-ui/motion-personal-training/releases/tag/v0.2.3) · [历史版 APK](apk/MOTION-0.2.0-release.apk) · [Android 构建与升级说明](MAINTENANCE.md)

## 版本与验证

MOTION 使用 React、TypeScript 和 Vite 构建界面，用 IndexedDB 保存训练数据，通过 Capacitor 接入 Android。想了解实现，可以从训练记录的写入与恢复、教练如何避免重复记组、联网结果如何筛选读起。[本地数据库](app/src/db/) · [教练事务](app/src/coach/coachMainTx.ts) · [检索实现](app/src/coach/coachWebSearch.ts)

v0.2.3（versionCode 26）公开源码已通过 TypeScript 类型检查、116 套件 1,475 项单测、纯 JVM 原生测试、142 项浏览器 DOM 回归与专项 Chrome 检查，并完成 Web 构建与 Android 签名 Release 构建及凭据扫描（`MOTION-0.2.3-android.apk`，`4,402,992` 字节，SHA-256 `84530767e2ca64acd7728bbf0dfbc48598295d01116106b8e0586acbdca5d732`）。另在 Android 16（API 36）模拟器验证了由 code 25 恢复备份后同签名原地覆盖升级至 code 26、升级后原生导出与升级前计划/训练逐项比对一致，以及空白测试用户的新装引导界面。[此前 CI 记录](https://github.com/bluebirdflew4288-ui/motion-personal-training/actions/runs/46675084339)
