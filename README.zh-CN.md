<picture>
<source media="(prefers-reduced-motion: reduce)" srcset="docs/screenshots/hero/hero-still.jpg">
<img src="docs/screenshots/hero/hero.gif" alt="Feima Design：在你常用的编程助手中获得专业级设计。依次输入四个需求，分别生成海报、网站、旅行规划应用和课程幻灯片。" width="100%">
</picture>

# Feima Design

[English](README.md) | 简体中文 | [日本語](README.ja.md)

**将专业级设计能力直接集成到你日常使用的编程助手中。**

Feima Design 将 [Open Design](https://github.com/nexu-io/open-design) 的设计技能、品牌设计系统和可复用示例集成到 **GitHub Copilot Chat、Claude Code、Codex、Cursor** 以及其他支持 MCP 的 AI 编程助手中。只需在当前打开的聊天窗口中描述需求，即可创建演示文稿、落地页、数据仪表板或移动端原型。AI 助手会使用自身的模型和文件工具，借助精心整理的设计资源生成更具专业感的成果。

**无需桌面应用、后台守护进程、额外账户、API 密钥或模型设置。** 安装后，只需提出需求，生成的文件就会出现在你的项目中。

## 有什么不同？

- **原生集成到各类 AI 助手。** 它不是简单的封装工具，也不是独立的用户界面；每种集成都使用对应助手自身的机制。在 Copilot 中，它使用 VS Code 的 `languageModelTools`、聊天指令和斜杠命令；在 Claude Code 中，它通过插件、技能和内置 MCP 服务器运行；在 Codex 中，它使用 `.agents/skills` 和 MCP。AI 助手会自动发现可用工具，你只需描述自己的需求。

- **精心整理的设计资源库，而不只是提示词。** 针对不同任务提供设计方案、符合品牌规范的设计令牌，以及经过实践打磨的设计规则。这些资源能够帮助你生成真正经过设计的作品，而不是千篇一律的渐变卡片布局。

- **从真实示例改造，而不是从零开始。** 你可以从已有的实际渲染示例和不断扩充的社区作品库中选择参考，让 AI 助手在此基础上进行调整，而不是每次都重新生成。

- **默认保持品牌一致性。** 只需选择一次设计系统，无论使用内置系统、根据设计需求创建的系统，还是导入自己的系统，后续生成的作品都会沿用相应的视觉规范。

- **立足于真实代码，并融入实际项目。** 生成内容时会优先参考项目中现有的组件。原型确认后，只需调用相应工具，就能将其转换为符合项目规范的生产代码。

- **所有内容都是普通文件。** 设计产物、清单、注释和自定义设计系统都以文件形式保存在工作区中，无需数据库，不受特定平台锁定，也不需要额外导出。

## 看看能做出什么

以下是为 Feima Design 制作的 150 多个旗舰示例中的一部分，均按随附的原样渲染。引号中的文字是原始需求的简写。点击图片可在[在线作品库](https://gallery.feimacode.com/)中打开，也可以让 AI 助手在此基础上改造：

<table>
<tr>
<td colspan="2" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-poster-ocean-pool/"><img src="docs/screenshots/flagships/posters.jpg" alt="三张海报：泳道绳之间的泳者与海水泳池重开、标题拼成灯塔的红色戏剧海报、叠放毛衣的蓝色冬季促销" width="100%"/></a><br/>
<sub><b>“海水泳池重新开放的海报，俯视构图。”“一出发生在灯塔里的双人剧。”“冬季清仓，要醒目、色彩鲜艳。”</b><br/>使用插画或照片的印刷海报，可导出 PDF：<a href="https://gallery.feimacode.com/examples/gallery-poster-ocean-pool/">海水泳池</a>、<a href="https://gallery.feimacode.com/examples/gallery-poster-theatre/">戏剧</a>、<a href="https://gallery.feimacode.com/examples/gallery-poster-seasonal-sale/">冬季促销</a>。</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-site-lodge/"><img src="docs/screenshots/flagships/lodge-website.jpg" alt="六间小木屋的网站：星空下亮着灯的木屋，下方是入住日期选择栏" width="100%"/></a><br/>
<sub><b>“为我们星空下的六间小木屋做一个网站，可以选择入住日期。”</b><br/>响应式网站，按所选日期显示空房和价格。</sub>
</td>
<td width="50%" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-app-trip-planner/"><img src="docs/screenshots/flagships/trip-planner-app.jpg" alt="三部手机上的旅行规划应用：每日行程、手绘风格路线图和费用分摊单" width="100%"/></a><br/>
<sub><b>“三个朋友的旅行规划应用：行程、地图、谁欠谁多少钱。”</b><br/>三个相互联动的手机界面，配有手绘地图和费用分摊单。</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-dashboard-home-budget/"><img src="docs/screenshots/flagships/budget-dashboard.jpg" alt="家庭预算仪表板：支出环形图、即将到期的账单和储蓄目标" width="100%"/></a><br/>
<sub><b>“一个能看出还剩多少钱可花的家庭预算仪表板。”</b><br/>一个醒目的余额、环形图、近期账单和储蓄目标，使用示例数据。</sub>
</td>
<td width="50%" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-deck-lesson-water/"><img src="docs/screenshots/flagships/lesson-deck.jpg" alt="水循环课程的四张幻灯片：封面、示意图、全幅照片和实验步骤" width="100%"/></a><br/>
<sub><b>“五年级的水循环课，带示意图和动手活动。”</b><br/>十张幻灯片中的四张，风格活泼统一。</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-social-story-adopt/"><img src="docs/screenshots/flagships/stories.jpg" alt="小狗救助机构的四张黄色快拍：Milo、Pip、Bea 和见面会邀请" width="100%"/></a><br/>
<sub><b>“为三只等待领养的小狗做 Instagram 快拍。”</b><br/>四张快拍尺寸的卡片，可直接导出为图片。</sub>
</td>
<td width="50%" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-pack-tea/"><img src="docs/screenshots/flagships/tea-labels.jpg" alt="李子色、紫色和绿色的三款茶标签，各配一幅植物插画" width="100%"/></a><br/>
<sub><b>“为我们的三款茶设计成套标签。”</b><br/>A7 印刷标签，每款都有植物插画、风味说明和冲泡指南。</sub>
</td>
</tr>
</table>

图中的商家和人物均为虚构，许多照片由 AI 生成；每个示例的 `IMAGES.md` 都注明了图片来源。

## 新增：菜单、相册、白板和标志

最新的几种设计类型，均由本工具包自身的工具生成，并在其浏览器预览中展示：

<table>
<tr>
<td colspan="2" valign="top">
<img src="docs/screenshots/features/menu.png" alt="同一个菜单文件生成的餐厅菜单：A4 三折页内页、扫码打开的手机菜单和店内屏幕菜单" width="100%"/><br/>
<sub><b>“用这份 Square 导出做菜单：印刷版、扫码菜单和柜台屏幕。”</b><br/>一个 <code>menu.json</code> 生成三种菜单并保持一致。参阅 <a href="docs/guides/restaurant-menus.md">餐厅菜单</a>（英文）。</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="docs/screenshots/features/photo-book.jpg" alt="预览中打开的横版相册，展示一组向日葵照片的跨页" width="100%"/><br/>
<sub><b>“把春天花园的照片做成相册，每种花一章。”</b><br/>照片可来自本地文件夹、Google Photos、Drive、Dropbox 或 OneDrive，按经过验证的版式排版并做印前检查。参阅 <a href="docs/guides/photo-albums.md">相册</a>。</sub>
</td>
<td width="50%" valign="top">
<img src="docs/screenshots/features/board.png" alt="白板：三个彩色分区的便利贴、投票数，以及用箭头连接的三张草图界面" width="100%"/><br/>
<sub><b>“在白板上头脑风暴新手引导的点子，分组后画出流程。”</b><br/>你和 AI 助手共同编辑的白板，可转成界面、演示文稿或简报。参阅 <a href="docs/guides/boards.md">白板</a>。</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="docs/screenshots/features/logo-pack.png" alt="Luma 标志的使用规范页：主标志、竖排、图形标、单色、反白和网站图标" width="100%"/><br/>
<sub><b>“为灯光工作室 Luma 设计标志，给我整套文件。”</b><br/>干净的 SVG 文件，在 16、32 像素和深色背景上检查过。参阅 <a href="docs/guides/svg-logos-icons.md">标志、图标与 SVG</a>。</sub>
</td>
<td width="50%" valign="top">
<img src="docs/screenshots/features/library.png" alt="浏览器预览中设计库的设计列表：实时缩略图、类型、时间和检查状态" width="100%"/><br/>
<sub><b>“为这个文件夹建立设计库，跟踪我所有的设计。”</b><br/>每个设计都保留历史版本，可从任何文件夹找回。参阅 <a href="docs/guides/libraries.md">设计库</a>。</sub>
</td>
</tr>
</table>

另外：演示任意幻灯片并带演讲者视图、预览中的 **View** 菜单（纸张出血与裁切线、幻灯片、信息流卡片、收件箱和样机）、印前校样、从 PDF、PowerPoint、SVG 或图片（包括 Canva 下载文件和 AI 生成的海报图片）重建可编辑设计、品牌模板，以及 SVG 导出。

## 快速开始

- **VS Code（GitHub Copilot Chat）：** 从 [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=feima.open-design-agent-kit) 安装 Feima Design。请参阅 [入门指南](docs/getting-started/vscode.md)。

- **Cursor 及其他支持 MCP 的助手：** 将 `npx -y @feimacode/open-design-agent-kit-mcp` 注册为使用标准输入输出通信的 MCP 服务器。请参阅 [MCP 服务器说明](packages/mcp-server/README.md)。

- **Codex CLI：** 在项目中运行 `npx @feimacode/open-design-agent-kit init --tools codex`。请参阅 [入门指南](docs/getting-started/codex.md)。

- **Claude Code：** 运行 `/plugin marketplace add feimacode/open-design-agent-kit`，然后运行 `/plugin install feima-design`。也可以在项目中运行 `npx @feimacode/open-design-agent-kit init --tools claude`。请参阅 [入门指南](docs/getting-started/claude-code.md)。

- **Claude Desktop：** 在 Customize → Plugins 中安装同一插件，然后在 Code 标签页或包含文件夹的聊天中使用它。你也可以从 [Releases](https://github.com/feimacode/open-design-agent-kit/releases/latest) 下载桌面扩展 `open-design-<version>.mcpb`，以便在不安装 Node.js 的情况下使用相关工具。请参阅 [入门指南](docs/getting-started/claude-desktop.md)。

- **其他支持 Skills 的 AI 助手：** 运行 `npx skills add https://github.com/feimacode/open-design-agent-kit/tree/main/packages/claude-plugin/skills/feima-design`，即可将相应技能添加到 Cursor、OpenCode、Cline 等支持的助手中。首次提出设计需求时，系统会自动注册 MCP 服务器，无需预先启动其他服务。

- **网页版 Claude 或 ChatGPT、手机：** 添加托管连接器 `https://open-design.feimacode.com/mcp`，无需安装；设计保存在服务器上，导出结果以下载链接返回。请参阅 [入门指南](docs/getting-started/claude-and-chatgpt-web.md)。

- **脚本与 CI：** 使用 `npx @feimacode/open-design-agent-kit export …`、`check …` 和 `render-video …`。请参阅 [CLI 指南](docs/getting-started/cli.md)。

## 社区

- **作品展示：** 社区设计作品收录在本仓库的 [`community/`](community/) 文件夹，并展示在[在线画廊](https://gallery.feimacode.com/)。欢迎[提交你的作品](docs/guides/create-for-the-gallery.md#submit-a-design)。
- **交流与展示：** 前往 [GitHub Discussions](https://github.com/feimacode/open-design-agent-kit/discussions) 提问、交流经验并展示作品。
- **问题与功能建议：** 请通过 [GitHub Issues](https://github.com/feimacode/open-design-agent-kit/issues) 提交问题或提出功能建议。
- **参与贡献：** 请先阅读 [CONTRIBUTING.md](CONTRIBUTING.md)，也可以从标记为 [`good first issue`](https://github.com/feimacode/open-design-agent-kit/labels/good%20first%20issue) 的任务开始。
