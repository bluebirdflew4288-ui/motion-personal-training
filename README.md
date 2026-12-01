# MOTION · 个人训练手记

MOTION 是一款面向力量训练者的个人训练日志，支持 **Android 和 Web**。到健身房，打开今天的训练日，就能看到要练的动作和上次用的重量；组间记下次数、启动休息计时；练完收下一张训练小票。几周后再翻开，同一个动作练了多少、哪次加了重量，都有记录可查。

![MOTION 的今日训练与卧推记录界面](docs/screenshots/cover.webp)

<p>
  <a href="https://github.com/bluebirdflew4288-ui/motion-personal-training/releases/download/v0.2.3/MOTION-0.2.3-android.apk"><img src="docs/assets/download-android-apk.svg" alt="下载 Android 版（v0.2.3 APK）" height="44"></a>&nbsp;&nbsp;<a href="https://github.com/bluebirdflew4288-ui/motion-personal-training/releases/tag/v0.2.3"><img src="docs/assets/release-notes-link.svg" alt="v0.2.3 发行说明" height="44"></a>
</p>

计划、记组、计时和复盘都可以离线完成，训练数据保存在自己的设备上。有需要时，还可以打开右上角的**电子教练小窗**，用自然语言让它帮你记组、调目标，或者整理一套新的训练计划。

[第一次开练](#第一次打开从空白页到开练) · [组间记录与复盘](#带着计划开练把每次训练留下来) · [AI 电子教练](#ai-电子教练不只问答还能直接替你动手) · [JSON 导入与导出](#计划导入历史备份与换机迁移) · [下载与运行](#开始使用)

---

## 第一次打开：从空白页到开练

新安装的 MOTION 默认是空白工作区。以建一个最简单的「**上肢训练 → 推日 → 自由杠铃卧推**」为例，从打开应用到开始第一组，顺着页面上的按钮就能走完：

1. 在空白首页点击**「创建第一个计划」**，弹出创建界面。
2. 在「**1. 计划名称**」填入 `上肢训练`。
3. 在「**2. 训练日与动作**」把默认的 `训练日 1` 改成 `推日`；如果要排多天循环，可以再点「**+ 添加训练日**」。
4. 点击**「+ 添加动作」**，搜索并选中「**自由杠铃卧推**」（默认会带出 3 组 × 8–12 次）。
5. 至少添加 1 个动作后，点击底部**「保存并开始准备」**，应用会自动回到首页，并把「上肢训练」设为当前计划。
6. 在首页点击**「推日」**卡片（「点按开始训练 ›」），即可进入训练页面开始记组。

平时在「计划」页可以继续增删训练日、调整动作顺序，或同时维护多套计划；首页会自动记住循环轮到哪一天。

<table>
<tr><td width="50%"><strong>在空白首页点「创建第一个计划」即可起步</strong></td><td width="50%"><strong>建好后可在「计划」页继续编排多日循环</strong></td></tr>
<tr><td><a href="docs/screenshots/first-plan.webp"><img src="docs/screenshots/first-plan.webp" alt="首次创建计划界面，已填入计划名称上肢训练、训练日推日与自由杠铃卧推，底部为保存并开始准备"></a></td><td><a href="docs/screenshots/plans.webp"><img src="docs/screenshots/plans.webp" alt="三日循环计划列出推 A、拉 A、腿 A，可分别编辑动作和调整顺序"></a></td></tr>
</table>

---

## 带着计划开练，把每次训练留下来

回到首页，就能看到今天轮到哪一天；临时想骑动感单车、走坡或完全休息一天，也能随时点一下单独记下。

点进训练页后，卧推做完第一组，填好「50 kg、8 次」点**「完成」**就开始倒数休息。上次卧推的重量和逐组次数就在旁边；如果这组特别吃力，可以延长休息或微调后面几组的目标。热身与正式组分开记录，也支持递减组、超级组、杠铃配片速算和器械档位备忘；如果训练中临时换了动作，结束时还能选择把今天的编排同步回原计划。

<table>
<tr><td width="50%"><strong>首页选定今天练什么</strong></td><td width="50%"><strong>卧推第一组已记，休息计时开始</strong></td></tr>
<tr><td><a href="docs/screenshots/today.webp"><img src="docs/screenshots/today.webp" alt="今日训练选中了推 A，可查看动作、切换训练日或开始临时有氧"></a></td><td><a href="docs/screenshots/workout.webp"><img src="docs/screenshots/workout.webp" alt="卧推第一组记录为 50 公斤 8 次，顶部显示三分钟组间倒计时"></a></td></tr>
</table>

训练结束后会生成一张当日小票。例如下面这次推日共 **47 分钟、9 个正式组**，小票除动作明细外，还标出了三项个人纪录（PR），其中自由杠铃卧推从此前最高的 50 kg 推进到了 **52.5 kg × 10 次**。小票可以保存成 PNG 留念。

过几天想起某一组记错了，可以在历史页按日期、动作或备注找回并纠正；把时间拉长，统计页也能按周看训练频率、各训练日累计组数以及单个动作的长期变化（下图演示记录包含 6 次训练、54 个正式组）。

<table>
<tr><td width="50%"><strong>训练小票 · 留下今天的个人纪录</strong></td><td width="50%"><strong>训练统计 · 回看几周的积累</strong></td></tr>
<tr><td><a href="docs/screenshots/receipt.webp"><img src="docs/screenshots/receipt.webp" alt="47 分钟的完赛小票，列出 9 组训练以及卧推等三个动作刷新的个人纪录"></a></td><td><a href="docs/screenshots/progress.webp"><img src="docs/screenshots/progress.webp" alt="统计页显示六次训练共 54 组，并按周展示训练频率"></a></td></tr>
</table>

---

## AI 电子教练：不只问答，还能直接替你动手

在「设置」中配置模型接口后，点训练、计划或历史页右上角的「✦ 教练」，就能呼出悬浮小窗。它不是只会聊天的旁观者——当你用自然语言告诉它想做什么时，教练会结合当前训练上下文直接调用对应工具，把修改写进正在进行的训练或计划里，省去在表单里逐项点选。

### 1. 组间打字代记，训练页同步更新

例如正在练「推日 · 自由杠铃卧推」时，组间直接打开小窗发送一句文字消息：

> **「刚才卧推这组是 50 公斤，做了 8 次，帮我记上」**

- **怎么识别、改了哪一组**：教练结合当前活跃训练自动匹配到「**自由杠铃卧推**」，定位下一组待记的**第 1 组**，写入 **`50 kg × 8 次`** 并标记为已完成，同时把后面未记录组的重量预填为 `50 kg`，自动开启顶栏「组间休息」倒计时。
- **需不需要确认、在哪里看结果**：训练中记组默认**无需弹窗二次确认**，小窗回复下方会立刻显示一条操作回执（`记录「自由杠铃卧推」第 1 组：8 次 × 50kg · 已开休息计时`），自带**「撤销」**按钮可一键回退；收起小窗后，在训练页「自由杠铃卧推」第 1 组的位置也能直接看到已填入的 `8 次` 与 `50 kg`。

<table>
<tr><td width="50%"><strong>小窗发一句，自动识别卧推第 1 组并生成可撤销回执</strong></td><td width="50%"><strong>收起小窗，训练页已填好 50 kg × 8 次并开启倒计时</strong></td></tr>
<tr><td><a href="docs/screenshots/coach-action.webp"><img src="docs/screenshots/coach-action.webp" alt="在教练小窗发送「刚才卧推这组是 50 公斤，做了 8 次，帮我记上」，生成带撤销按钮的回执卡片，背景顶栏已开启倒计时"></a></td><td><a href="docs/screenshots/coach-result.webp"><img src="docs/screenshots/coach-result.webp" alt="收起小窗后，自由杠铃卧推第 1 组已记录 8 次 50 kg，第 2 组预填 50 kg，顶部显示 1/3 组与组间休息 02:00"></a></td></tr>
</table>

### 2. 顺手调目标、记器械档位，或者先出计划草稿

- **调整后续组目标与器械备忘（直接写入，同样可撤销）**：发送「把自由杠铃卧推后续组目标次数调整为 6 到 8 次」，只会更新目标范围而不会误把空白组标为完成；发送「帮我记一下自由杠铃卧推的器械档位备忘：凳位平放，安全销第 4 孔」，会将档位说明直接挂在动作卡片上并跨计划沿用。
- **生成多日计划草稿（先预览修改，确认后才保存）**：发送「帮我生成一份三日推拉腿计划草稿」，教练不会擅自改写你的计划库，而是在对话中输出一张可展开编辑的「计划草稿」卡片；等你核对或改完组次后，点击卡片底部的**「创建计划」**才会真正保存。

### 3. 组间有疑问，也可以接着当前训练继续问

聊到动作感受或训练量时（例如接着刚才的引体向上问「掉到 8 个以下，刺激够不够」），教练会带着刚才那几次的实际组次回答。输入框旁可以随时切换模型、调整思考档位或开关联网；开启联网后，回答下方会清楚区分**实际引用**与**其他检索来源**。

<table>
<tr><td width="50%"><strong>生成可编辑计划草稿，点「创建计划」才保存</strong></td><td width="50%"><strong>带着当前训练联网追问，并区分引用来源</strong></td></tr>
<tr><td><a href="docs/screenshots/coach-draft.webp"><img src="docs/screenshots/coach-draft.webp" alt="电子教练生成的三日推拉腿计划草稿卡片，可逐日展开修改并点击创建计划"></a></td><td><a href="docs/screenshots/coach.webp"><img src="docs/screenshots/coach.webp" alt="电子教练对话示例，回答下方分别列出实际引用和其他检索来源"></a></td></tr>
</table>

<sub>注：本节训练界面与教练截图使用合成训练数据；其中「帮我记上」与「计划草稿」截图使用本地模拟模型接口演示工具调用效果，联网截图使用演示对话与检索结果。启用在线教练后，所选模型服务仅会收到你发送的消息、附件及当前训练摘要。</sub>

---

## 计划导入、历史备份与换机迁移

除了在应用内手动编排或请教练生成草稿，MOTION 也支持用 JSON 文件导入现成计划或迁移全部历史数据。两种入口面向不同场景，职责完全分开：

### 1. 导入计划模板 JSON（分享计划或导入写好的编排）

- **怎么导入**：进入底栏「**计划**」→ 点击右上角**「导入」**（空白首页也可以点「去计划页 / 导入模板」），点**「选择 JSON 文件」**或把 JSON 粘贴进文本框后点**「校验并预览」**（选文件后会自动校验）。
- **预览与保存**：只读预览页会逐日列出计划名、力量 / 有氧 / 休息日数量和动作明细，此时尚未写入；点击**「确认新增这个计划」**后，会作为一套**独立的新计划**出现在「**计划**」列表里，**不会覆盖或合并已有计划**，也不改动历史记录。
- **可用示例与规范**：[极简推日示例（推日 · 自由杠铃卧推）](docs/templates/push-day-minimal.example.json) · [四日循环示例（力量+有氧+休息）](docs/templates/plan-template-v1.example.json) · [计划模板格式说明](docs/templates/plan-template-v1.md)（导入弹窗顶部也可直接点「查看完整模板」或「复制示例模板」）。

### 2. 导出历史记录与恢复完整备份（备份或换机迁移）

- **导出（旧设备）**：进入「**设置 → 备份与恢复**」点击**「导出 JSON 备份」**，将包含全部计划、训练历史、未结束训练与相关本机设置的完整备份文件保存下来。
- **恢复（新设备）**：在新设备的「**设置 → 备份与恢复**」点击**「从文件恢复」**，系统会先弹出「确认恢复」窗口列出导出时间、计划与记录数量及来源版本；点击**「覆盖并恢复」**会**完整覆盖**当前设备上的全部本地数据，不做合并（同时先自动保存一份「恢复前快照」兜底）。分享计划给朋友请用**计划模板**，不要发完整备份。

<table>
<tr><td width="50%"><strong>计划模板导入：只读预览确认后新增，不动已有计划</strong></td><td width="50%"><strong>完整备份恢复：核对摘要后覆盖迁移全部本地数据</strong></td></tr>
<tr><td><a href="docs/screenshots/template-import.webp"><img src="docs/screenshots/template-import.webp" alt="导入计划模板只读预览弹窗，展示上肢推拉示例与推日自由杠铃卧推明细，底部为确认新增这个计划按钮"></a></td><td><a href="docs/screenshots/backup-restore.webp"><img src="docs/screenshots/backup-restore.webp" alt="设置中的确认恢复弹窗，显示导出时间、计划与记录数，并明确提示恢复会覆盖当前全部数据"></a></td></tr>
</table>

---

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
