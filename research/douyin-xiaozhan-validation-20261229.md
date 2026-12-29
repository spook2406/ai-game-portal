# Fruit Pop Lab V2 — 抖音小站接入与验收记录 (2026-12-29)

## 已核实（有证据）
- 官方抖音小站入口：https://creator.douyin.com/doubridge
- 官方指南：https://creator.douyin.com/doubridge/portal/guide
- 官方正式版 CLI 安装指南：https://creator.douyin.com/doubridge/interact_bridge_cli/install.md
- Windows 官方安装指令：`irm https://creator.douyin.com/doubridge/interact_bridge_cli/install.ps1 | iex`。仅应在用户自己的 Windows / 本地 Agent 环境经审阅并授权后运行。
- CLI 名称：`douyin-interact-bridge-cli`，配套 `douyin-interact-bridge-skill`。安装后须通过 `version --json` 确认 release 渠道和 skill；通过 `auth status --require-access --json` 核实账号资格。授权需用户扫码并在浏览器确认。不可绕过账号授权。
- 官方流程：转换已有 H5 工程 → CLI 校验 → 本地预览 → CLI 生成 ZIP → 门户上传 → 人工核对发布信息与投稿。**不能直接把普通 HTML 压缩成 ZIP 冒充合规作品包**。
- 官方创作指引明确提及 Canvas、three.js 转换支持；本项目使用 DOM/HTML 按钮与原生 JS，**尚未证明 CLI 支持原样转换**。需在 CLI 中实际转换验证，必要时迁移至 Canvas。
- 竖屏内容发布窗口在官方手册中标为 12 月 15 日开放，但具体账号是否有权限以 CLI 授权状态为准。

## 本轮真实浏览器测试
- 通过 Firecrawl 托管 Chromium 在 HTML 注入并手动执行脚本的隔离环境中，确认 48 个棋盘按钮、开始、无效组提示、有效消除计分（样例 250 分）、12 个粒子元素、音效开关状态、重启清零。
- 将视口设为 390x844，棋盘包围盒宽约 309px；页面 document.documentElement.scrollWidth=375，小于 innerWidth=390；可点开始，48 个按钮解锁。
- **计时器仍未通过**：同一托管浏览器内，独立 `setInterval` 测试 1.1 秒后计数仍为 0；Playwright clock.run_for(3100) 后亦为 0。故托管环境无法提供可靠计时器测试，不能据此归因于游戏源码。必须在正常导航的本地/真机浏览器里完整实测 60 秒。
- **不是实机测试**：390x844 仅是桌面 Chromium 模拟视口，不能代表 Android/iOS 设备音频、震动、触控、安全区或抖音内嵌 WebView。
- **未部署**：preview/fruit-pop-lab.html 是独立 HTML 预览源码文件，GitHub Pages main 未变，当前无真实公网试玩 URL。

## 未完成与发布门槛
1. 在本机或独立 CI 的真实浏览器上下文跑 60 秒完整计时、结束停表、重新开始、切后台暂停/恢复、分数持久化、控制台错误测试。
2. iPhone Safari + Android Chrome 真机各至少 10 局；检查触摸目标、音效手势、振动支持、刘海/底部手势安全区、页面横向溢出。
3. 安装官方 CLI 和 skill，核验 release 版本、账号资格；读取实际安装的 skill，再执行转换、校验、预览、打包。
4. **安全区、作品包清单与交互限制的详细技术数值尚未从官方可读文档核实**；不得编造尺寸或包结构。须从 CLI skill 和验证输出提取并逐条核对。
5. 用户审核标题、封面、AI 内容标识和发布信息后才投稿。未授权不上传，不改 main，不买服务。

## 相关文件
- `games/fruit-pop-lab.html`：游戏源文件
- `preview/fruit-pop-lab.html`：不依赖站点 CSS 的独立预览源码
- `tests/fruit-pop-lab.spec.mjs`：可在本地 Playwright 环境执行的自动化回归测试


---

## 2026-12-29 Windows 本机官方 CLI 1.3.1 适配与实测验收记录

- **执行环境**：Windows 10 本机，官方 CLI `douyin-interact-bridge-cli 1.3.1`（SDK `3.0.0`，`windows/amd64`），官方 Skill `douyin-interact-bridge-skill`，Node.js `v26.13.0`，Headless Chrome（390×844，DPR 2）。
- **分支与目录隔离**：开发分支 `prototype/fruit-merge-20261229`（未触碰 `main`，未改动原 `preview/fruit-pop-lab.html` 与 `games/fruit-pop-lab.html`）；新适配工程位于独立目录 `douyin-xiaozhan/fruit-pop-lab/`。
- **原 DOM 版本无法直接转换的原因**：对 `preview/fruit-pop-lab.html` 执行 `check --platform mobile --json` 退出码 `5`（`ok: false`），原因包括：
  1. 纯 DOM 渲染无 `<canvas>` / `<svg>`（`h5.dom-content`、`h5.dom-text` 7 处、`h5.dom-control`、`h5.dom-size`），抖音小站容器仅渲染画布；
  2. `common.runtime-audio` 硬错误（禁止 Web Audio `createOscillator()` 运行时音频合成）；
  3. `package.feed-ready-missing` 硬错误（缺 `dy.deferFeedReady()` / `dy.reportFirstSceneReady()` 首屏上报）；
  4. 使用 `localStorage` 存最高分且缺竖屏 `openplay-orientation` meta。
- **最小成本 Canvas 2D（中文界面）改造摘要**：
  - 基于官方 `template --engine canvas --name "水果爆爆乐"` 骨架构建，完整保留原 6×8 棋盘、5 种水果 DFS 连通消除、`g.length * g.length * 10 * Math.min(combo, 5)` 连击倍率（2200ms 窗口）、60 秒倒计时、`-100` 洗牌与无解自动重排规则。
  - Canvas 2D 矢量绘制 5 种水果（草莓、柠檬、葡萄、橙子、猕猴桃），不使用 Emoji；消除每帧渐变对象与原生宿主透明串扰风险。
  - 离线生成 10 个 44.1 kHz 单声道 64 kbps MP3 音效（`pop1~pop8.mp3`、`shuffle.mp3`、`finish.mp3`，共 25,918 bytes），零运行时合成，支持静音切换与异常降级。
  - 基于 Noto Sans SC 生成全字覆盖静态 `.ttf` 子集 `fonts/NotoSansSC-Subset.ttf`（365 字符，143,308 bytes，0 缺字，无 `.woff2`），保留 `fonts/OFL-NotoSansSC.txt`。
  - 完整接入 `dy.deferFeedReady()`、`dy.enterDetail()`（Feed 自绘入口「进入60秒挑战」）、`dy.watchSafeArea()`、`dy.onLifecycleChange()`（前后台暂停/恢复帧循环与 60 秒倒计时防漂移）、`dy.loadArchive()` / `dy.saveArchive()` 云存档与 `openplay.json` 详情分包。

### 产物信息（合规 ZIP）
- **CLI 版本**：`douyin-interact-bridge-cli 1.3.1`（SDK `3.0.0`）
- **本地 ZIP 路径**：`douyin-xiaozhan/fruit-pop-lab/.douyin-interact-bridge-cli/douyin-interact-content.zip`（已由 `.gitignore` 忽略不入库）
- **ZIP 大小**：`209,504 bytes`（约 204.6 KB）
- **ZIP SHA-256**：`1d269d14e3ad84188d1c176d71d5fcf2799dda673381470b87993f16875860f9`
- **提示**：**打包成功不等同于发布成功**；本轮未执行任何上传、投稿或发布操作。

### 验收结果分列（通过 / 失败 / 未验证）

#### 通过（PASS）
1. **官方 CLI 工程校验（`check --platform mobile --json`）**：退出码 `0`，`ok: true`，`errors: 0`，业务/性能/生命周期警告清零（仅余 4 条官方模板 `dy-web-chunks/index.js` 常规静态提示）；`product_bytes: 465,588`。
2. **官方模拟器双场景与双 DPR 预览（`preview --dpr both`）**：
   - Feed（DPR 1 / DPR 2）与 Detail 冷启动（DPR 1 / DPR 2）均退出码 `0`、`ok: true`；逐张目视核查确认中文字体清晰无缺字、矢量水果完整、棋盘与按钮全部落入安全区且避让宿主右侧/底部控件。
   - Feed→Detail→Feed→二次进入 Detail 真实触摸往返自检（`--actions`）：DPR 1 与 DPR 2 均 `startup: passed`、`round_trip: passed`、`actions: passed`。
3. **完整 60 秒真实倒计时与玩法实测（Headless Chrome 390×844 DPR 2，真实触摸派发）**：
   - 6 次连续连通消除验证连击 1→6 及加分公式 `g.length² × 10 × min(combo, 5)` 100% 精确匹配（`250 / 500 / 480 / 640 / 800 / 1250`，累计 `3920` 分）。
   - 「洗牌 -100」扣分精准（`3920 → 3820`）并重排棋盘；「音效：开/关」切换正常且 10 个 MP3 全部 HTTP 200（`loadErrors: 0`）。
   - 生命周期前后台切换：模拟 `onHide` 隐藏 3.0 秒期间剩余时间由 `56.494s` 保持在 `56.477s`（漂移仅 `0.017s`，无后台倒计时漂移），`onShow` 恢复后正常续走。
   - 真实计时完整跑满 60→0 秒归零，弹出中文结算卡片（`时间到！本局得分：3820 / 历史最高：3920`），点击「再来一局」干净重置为 `60秒 / 0分` 并保留最高分 `3920`。
   - 性能与资源：实测主动游戏帧率 `60.5 FPS`（2 秒窗口），控制台 `0 error`、`0 pageerror`、`0 requestFailure`；`NotoSansSC-Subset.ttf`、`detail/assets/config.json` 与全部 10 个 MP3 均正常加载。
4. **合规 ZIP 打包（`pack --platform mobile --json`）**：退出码 `0`，`ok: true`，生成 `209,504 bytes` 合规包（无 `.woff2`、无运行时合成音频）。

#### 失败（FAIL）
1. **原 DOM 版本直接转换（`preview/fruit-pop-lab.html`）**：官方 CLI `check` 退出码 `5`（`ok: false`），已通过独立目录 Canvas 2D 改造解决，原 DOM 文件保持不动。

#### 未验证（NOT VERIFIED）
1. **iOS / Android 抖音真机实测**：真机显示、真机物理音频播放与外放/静音键表现、`dy.vibrateShort` 真机震动反馈、真机多机型刘海/底部手势安全区与宿主避让区、真机 `dy.enterDetail()` 切页、真机线上云存档读写及真机前后台切换帧率与发热，均尚未在真实手机抖音宿主中验证。
2. **线上投稿、审核与发布**：严格遵守禁止自动投稿/上传/发布边界，未执行任何线上提审动作。

### 留存证据索引
- `research/douyin-xiaozhan-evidence-20261229/cli-check-dom-raw.json`：原 DOM 版 CLI 失败日志
- `research/douyin-xiaozhan-evidence-20261229/cli-check-canvas-raw.json`：Canvas 2D 版 CLI 校验通过日志
- `research/douyin-xiaozhan-evidence-20261229/cli-pack-canvas.json`：合规 ZIP 打包结果（含大小与 SHA-256）
- `research/douyin-xiaozhan-evidence-20261229/cli-preview-roundtrip.json`：Feed↔Detail 双 DPR 触摸往返自检日志
- `research/douyin-xiaozhan-evidence-20261229/60s-countdown-report.json`：完整 60 秒真实倒计时、公式、暂停、音效、FPS 与重开实测报告
- `research/douyin-xiaozhan-evidence-20261229/shots/`：Feed/Detail DPR 2 预览截图及 60 秒测试 4 张关键节点截图（开局 / 连击 / 结算 / 重开）


---

## v2 视觉审美升级、60秒挑战战绩卡与动效兼容验收（2026-12-29 17:24 UTC+8）

依据 `frontend-visual-aesthetics` 规范完成全面视觉与交互精修（独立开发分支 `prototype/fruit-merge-20261229`，未改动 `main`、`preview/fruit-pop-lab.html` 与 `games/fruit-pop-lab.html`；**打包与草稿上传均不等同于发布成功**）：

### 变更亮点
1. **暖日光果园手工软糖 / 奶油果茶铺视觉体系**：告别深蓝模板感，采用 `#FFF5E8` 暖日光奶油底色 + `#FDE6CC`/`#FCEAD5` 实色暖杏装饰块（零每帧渐变）+ `#FFFDF9` 焦糖细边瓷质棋盘托盘与下方物理偏移投影 + 墨褐 `#2D1E16` / 可可棕 `#7A6050` 高对比排版 + 单一鲜橙红 `#FF5A36` 主信号色。
2. **5 种矢量水果与瓷块精修（`fruit-art.js`）**：升级草莓、柠檬、葡萄、橙子、猕猴桃双层明暗果肉、细孔/果脉/籽点与双层绿叶；每格为带底部立体厚边与内高光的奶油瓷块；底部 3 按钮与棋盘左右对齐，避开宿主浮标。
3. **60 秒结算「挑战战绩卡」与纯享战绩图（`scenes/detail.js` + `fruit-core.js`）**：新增真实统计 `maxCombo`（最高连击）与 `poppedCount`（消除水果颗数）及基于本局真实得分的 5 档称号（`果园新手` / `果汁小能手` / `爆汁连击手` / `果茶铺主理人` / `满级果王`，不编造全站百分位）；合规引导走抖音原生右上角「…」转发好友 PK；内置「纯享战绩图」一键隐藏 HUD 与按钮便于截屏，轻点任意处返回。
4. **5 项动效/交互细节全到位**：
   - 水果果肉配色果汁粒子 + ease-out 浮动得分弹出；
   - 2.2 秒连击窗、最高 5 倍倍率与标题栏右侧连击胶囊（如 `6连击 · 5x 满倍`）；
   - 继续使用 10 个离线 44.1 kHz MP3 音效（零运行时音频合成），保留音效开关；
   - `dy.vibrateShort({})` 能力探测 + 70ms 节流 + `try/catch` 安全降级；
   - 新增 `prefers-reduced-motion: reduce` 安全探测与动态监听，开启减少动态效果时关闭飞散粒子与按钮/格块缩放位移，仅保留清晰透明度与颜色反馈。

### v2 产物与哈希
- **CLI 版本**：`douyin-interact-bridge-cli 1.3.1`（SDK `3.0.0`）
- **静态中文字体子集**：`fonts/NotoSansSC-Subset.ttf`（212 字符、`96,760 bytes`、0 缺字、无 `.woff2`）
- **合规 ZIP 包**：`181,387 bytes`（约 177.1 KB），SHA-256：`519ff77734bc6a4732b0bf089367d0450c808af8528233292f0fc286660194d0`

### v2 验收结论（通过 / 失败 / 未验证）
- **通过**：
  - `check --platform mobile --json`：退出码 `0`，`ok: true`，`errors: 0`，自研代码 `0 warning`，`canvas2d` 扫描 6 文件 `0 error / 0 warning`（仅余 4 条官方模板 `dy-web-chunks/index.js` 常规提示）。
  - `preview --dpr both`：Feed、Detail 冷启动及 Feed↔Detail 往返自检在 DPR 1 / DPR 2 全部通过，目视核查无模板感、无缺字、安全区与避让区合规。
  - **完整 60 秒真实触摸回归（390×844 DPR 2）**：6 连击计分公式 100% 匹配（`maxCombo: 6`、`poppedCount: 17`、`score: 1480`、`best: 1580`、称号 `果汁小能手`）、果汁粒子与震动调用（7 次）验证通过、`洗牌 -100` 准确、音效开关与 10 个 MP3 零报错、`onHide` 3 秒切后台 `0.000s` 漂移、实测 `60.4 FPS`、60 秒归零弹出挑战战绩卡、「纯享战绩图」进入/返回正常、「再来一局」干净重置、`prefers-reduced-motion: reduce` 模式下 `sparksCount === 0` 且正常消除得分，控制台 `0 error / 0 pageerror / 0 requestFailure`。
  - `pack --platform mobile --json`：退出码 `0`，iOS 高性能模式与 Plus 模式均为 `true`，`canvas_churn.created = 0`。
- **失败**：无新增阻断项（此前原版纯 DOM `preview/fruit-pop-lab.html` 直接转换失败问题维持通过独立 Canvas 2D 目录解决，原文件未改）。
- **未验证**：iOS / Android 抖音真机宿主内的画面、物理音频与静音键、真机 `dy.vibrateShort` 体感、多机型安全区、真机 `enterDetail`、真机云存档读写及真机前后台帧率与发热；线上投稿、审核与正式发布（严禁自动投稿）。
