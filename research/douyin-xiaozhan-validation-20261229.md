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
