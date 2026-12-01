# MOTION · 个人训练手记

MOTION 是一款面向力量训练者的个人训练日志，支持 **Android 和 Web**。到健身房，打开今天的训练日，就能看到要练的动作和上次用的重量。组间记下次数、启动休息计时；练完收下一张训练小票。几周后再翻开，同一个动作练了多少、哪次加了重量，都有记录可查。

![MOTION 的今日训练与卧推记录界面](docs/screenshots/cover.webp)

<p>
  <a href="https://github.com/bluebirdflew4288-ui/motion-personal-training/releases/download/v0.2.3/MOTION-0.2.3-android.apk"><img src="docs/assets/download-android-apk.svg" alt="下载 Android 版（v0.2.3 APK）" height="44"></a>&nbsp;&nbsp;<a href="https://github.com/bluebirdflew4288-ui/motion-personal-training/releases/tag/v0.2.3"><img src="docs/assets/release-notes-link.svg" alt="v0.2.3 发行说明" height="44"></a>
</p>

计划、记组、计时和复盘都可以离线使用，训练记录保存在设备上。配置在线模型后，点右上角打开**电子教练小窗**，就能在同一页用自然语言让教练帮你代记组数、改目标或生成计划草稿。

[教练代操作](#让教练直接把操作落进训练页) · [第一次开练](#第一次打开从空白页到开练) · [看训练小票](#把一次训练留成一张小票) · [JSON 导入与迁移](#计划分享与换机迁移) · [开始使用](#开始使用)

## 让教练直接把操作落进训练页

MOTION 的电子教练不只是问答窗口。启用模型后，在训练、计划或历史页打开「✦ 教练」小窗，用自然语言输入文字指令，教练会结合当前训练上下文调用本地工具，把变更直接落实到训练记录或计划里，省去反复点选和填表。

例如在「推日」练**自由杠铃卧推**时，组间直接在小窗里发送：**「刚才卧推这组是 50 公斤，做了 8 次，帮我记上」**。

- **定位动作与组别**：教练自动匹配本次训练中的「**自由杠铃卧推**」，定位到下一组待记的**第 1 组**，无需弹窗确认即可直接写入 **`50 kg × 8 次`** 并标为已完成。
- **联动计时与预填**：写入完成态后，页面顶部自动开启「组间休息」倒计时，后续未记录组也会预填 `50 kg`。
- **在哪里看到与如何撤销**：小窗回复下方会立刻出现操作回执卡片（显示 `记录「自由杠铃卧推」第 1 组：8 次 × 50kg · 已开休息计时`），附带**「撤销」**按钮可一键回退；收起小窗后，训练页的「自由杠铃卧推」第 1 组已同步更新为 `8 次`、`50 kg`。

<table>
<tr><td width="50%"><strong>小窗发一句指令，直接代记并生成可撤销回执</strong></td><td width="50%"><strong>训练页同步记入 50 kg × 8 次并开启休息计时</strong></td></tr>
<tr><td><a href="docs/screenshots/coach-action.webp"><img src="docs/screenshots/coach-action.webp" alt="在教练小窗发送「刚才卧推这组是 50 公斤，做了 8 次，帮我记上」，生成可撤销回执卡片，背景顶栏已开始倒计时"></a></td><td><a href="docs/screenshots/coach-result.webp"><img src="docs/screenshots/coach-result.webp" alt="收起小窗后，自由杠铃卧推第 1 组已记录 8 次 50 kg，第 2 组预填 50 kg，顶部显示 1/3 组与休息倒计时"></a></td></tr>
</table>

<sub>注：以上两张联动截图基于隔离测试数据与本地模拟模型接口验证工具写入效果；训练中记组、改目标与写备忘默认直接执行并附带「撤销」回执。</sub>

除了代记刚做完的一组，教练也支持这些日常操作：

- **调整后续目标或记下器械档位（直接写入、带回执可撤销）**：发送「把自由杠铃卧推后续组目标次数调整为 6 到 8 次」，只会更新目标范围而不会误把空白组标成完成；发送「帮我记一下自由杠铃卧推的器械档位备忘：凳位平放，安全销第 4 孔」，会把档位备忘直接记在动作上，跨计划沿用。
- **按要求生成计划草稿（先预览确认，不擅自入库）**：发送「帮我生成一份三日推拉腿计划草稿」，教练会在对话里生成可展开修改的「计划草稿」卡片；等你核对或微调动作与组次后，手动点击**「创建计划」**才会保存进本地计划库。

## 第一次打开：从空白页到开练

新安装的 MOTION 默认是空白工作区。以建一个最简单的「**上肢训练 → 推日 → 自由杠铃卧推**」为例，从打开应用到开始第一组只需几步：

1. 在空白首页点击主按钮**「创建第一个计划」**，弹出创建界面。
2. 在「**1. 计划名称**」输入 `上肢训练`。
3. 在「**2. 训练日与动作**」把默认的 `训练日 1` 改成 `推日`（若有多天轮换，可点「**+ 添加训练日**」继续添加）。
4. 点击**「+ 添加动作」**，搜索并选中「**自由杠铃卧推**」（默认配置为 3 组 × 8–12 次）。
5. 至少有 1 个动作后，点击底部**「保存并开始准备」**，应用会自动回到首页并把「上肢训练」设为当前计划。
6. 在首页点击**「推日」**卡片（「点按开始训练 ›」）进入训练，即可开始记组。

<p>
  <a href="docs/screenshots/first-plan.webp"><img src="docs/screenshots/first-plan.webp" width="340" alt="首次创建计划弹窗，已填写计划名称上肢训练、训练日推日与自由杠铃卧推，底部为保存并开始准备按钮"></a>
</p>

平时在「计划」页可以继续编排多日循环与动作顺序；首页会自动记住循环轮到哪一天，临时想骑动感单车、走坡或完全休息一天，也能随时点一下单独记下。

<table>
<tr><td width="50%"><strong>计划里安排一轮怎么练</strong></td><td width="50%"><strong>首页决定今天练什么</strong></td></tr>
<tr><td><a href="docs/screenshots/plans.webp"><img src="docs/screenshots/plans.webp" alt="三日循环计划列出推 A、拉 A、腿 A，可分别编辑动作和调整顺序"></a></td><td><a href="docs/screenshots/today.webp"><img src="docs/screenshots/today.webp" alt="今日训练选中了推 A，可查看动作、切换训练日或开始临时有氧"></a></td></tr>
</table>

## 在两组之间手动微调与追问

动手记组同样顺手：卧推做完第一组，填「50 kg、8 次」，点完成就开始倒数。上次卧推的重量和逐组次数就在旁边；如果这组特别吃力，可以延长休息或调整后面的目标。热身与正式组分开记录，也支持递减组、超级组、杠铃配片速算和器械档位备忘。临时换了动作，结束时还能选择把今天的编排同步回原计划。

组间想讨论训练问题，可以在教练小窗接着上一轮继续问（例如「掉到 8 个以下，刺激够不够」）。开启联网后，回答会区分实际引用和其他检索来源；模型和思考档位都能从输入框旁切换。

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

以上均为手机尺寸的实际应用界面，训练记录使用合成数据。教练联网截图使用演示对话与检索结果。

## 计划分享与换机迁移

日常记录无需账号，数据全部留在本地 IndexedDB，按用途区分两种 JSON 导入方式：

- **导入计划模板（朋友发来一套计划，或在电脑编排好后导入）**：打开底栏「**计划**」→ 顶部**「导入」**（空白首页也可点「去计划页 / 导入模板」），点**「选择 JSON 文件」**或把 JSON 粘贴到文本框后点**「校验并预览」**（选择文件后会自动进入预览）。在只读预览里核对计划名称、训练日数量和动作目标后，点击**「确认新增这个计划」**才会写入。模板导入只会**新增一个独立计划**，不会覆盖原有计划，也不会改动历史记录和进行中的训练。
  - 可直接试用的合成示例：[极简推日示例（上肢推拉 · 推日 · 自由杠铃卧推）](docs/templates/push-day-minimal.example.json) · [四日循环示例（力量+有氧+休息）](docs/templates/plan-template-v1.example.json) · [计划模板格式说明](docs/templates/plan-template-v1.md)（在导入弹窗里也可直接点「查看完整模板」或「复制示例模板」）。
- **换机恢复完整备份（迁移自己的全部数据）**：在旧设备进入「**设置 → 备份与恢复**」点击**「导出 JSON 备份」**，带走全部计划、训练历史、未结束的训练与部分本机设置；在新设备进入「**设置 → 备份与恢复**」点击**「从文件恢复」**，在「确认恢复」弹窗核对导出时间、计划与记录数量后再点**「覆盖并恢复」**。**注意：完整备份恢复会覆盖新设备当前的全部数据，不做合并**（恢复前会自动先存一份「恢复前快照」）；如果只是把训练编排发给朋友，请使用上面的**计划模板**。

<p>
  <a href="docs/screenshots/template-import.webp"><img src="docs/screenshots/template-import.webp" width="340" alt="导入计划模板只读预览弹窗，展示上肢推拉示例与推日卧推明细，底部为确认新增这个计划按钮"></a>
</p>

在线教练需在设置中自行填写模型接口与密钥；启用后，所选模型服务仅会收到你发送的消息、附件及当前训练摘要，不会静默上传本地完整数据库。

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
