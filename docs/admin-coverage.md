# TakiyuHane 后台管理范围

核对基线为 `main` 的 `908b253`、`shirones@0.1.7` 和本次本地改动。按 [Shirone 中文指南](https://docs.shirone.mysqil.com/guide/features/feeds/) 的目录分组。这里的「直接管理」指在后台有专用控件并能保存对应数据。仅能切换页面显隐、手写 Markdown 或查看链接的项目单独列出。

## 博客设置

| 指南章节 | 后台能做什么 | 仍需在仓库处理的内容 |
| --- | --- | --- |
| [基础配置](https://docs.shirone.mysqil.com/guide/layout/site-config/)与动态配色 | 网站标题、副标题、网址、基础色相和固定主题色 | 时区、favicon、主题风格与色彩规范、访客显示面板开关等见 `siteConfig.ts` |
| 横幅与背景 | 上传并管理桌面和移动图片、首页文案、轮播、水波 | 进阶背景、纹理、轮播参数等见 `siteConfig.ts` |
| 顶栏与侧栏 | 菜单层级、显示与排序、侧栏布局、组件位置与适用页面 | 顶栏对齐、文章列表的默认表现等见 `siteConfig.ts`、`postListConfig.ts` |
| 页脚与博主资料 | 站长名称、头像、简介和社交链接 | 页脚内容与样式见 `footerConfig.ts`、`FooterConfig.html` |
| 字体与国际化 | 可改站点语言字段 | 字体、语言包和构建语种见 `fontConfig.ts`、`i18nConfig.ts`、`scripts/build-bilingual.mjs`。正式构建会覆盖站点语言字段，仍分别生成英文与简体中文 |
| [文章布局](https://docs.shirone.mysqil.com/guide/article/article-config/) | 更新提示天数、相关文章与随机推荐数量、分享、默认版权、悬浮按钮开关与顺序、评论服务公开参数 | 悬浮按钮的设备和页面限制、评论脚本地址、代码主题见 `fabConfig.ts`、`commentConfig.ts`、`expressiveCodeConfig.ts` |
| [侧边栏组件](https://docs.shirone.mysqil.com/guide/widgets/widgets-overview/) | 公告内容和链接、音乐开关与来源、Meting 歌单 ID、本地曲库、默认模式、分类与标签等卡片布局 | 高级音乐服务参数见 `musicConfig.ts`。分类和标签内容随文章元数据生成 |

上表中未写目录的配置文件都在 `shirones/config/`。后台入口定义见 [adminApi.ts](../src/components/admin/adminApi.ts)，读取、表单与保存逻辑见 [AdminStudio.svelte](../src/components/admin/AdminStudio.svelte)。

## 内容与独立页面

| [指南页面](https://docs.shirone.mysqil.com/guide/pages/pages-overview/) | 可直接管理 | 未覆盖 |
| --- | --- | --- |
| 关于、瞬间、相册 | 编辑关于正文、日记、相册资料与照片，切换页面 | 各页面配置文件中的其余布局与数据源选项 |
| 友链、项目、技能、设备、时间线 | 编辑展示条目，切换页面 | 各页面配置文件中的其余展示参数 |
| 游戏、探索 | 管理游戏条目及探索工具，调整顺序。页面是否展示由「网站信息」单独控制 | 游戏分类定义与禁用 ID 见 `gamesConfig.ts`。探索分组规则见 `data/compass.ts`，条目来自 `shirones/settings/ai-tools.ts` |
| 系列（专栏） | 新建、编辑专栏介绍、状态和默认分类，在文章中选择专栏及顺序 | 重命名或删除专栏前需先检查文章引用，后台不直接执行这些操作 |
| 番剧 | 切换页面显隐 | 番剧来源与快照同步见 `animeConfig.ts` |
| [文章与 Frontmatter](https://docs.shirone.mysqil.com/guide/frontmatter/) | 标题、日期、分类、标签、作者、封面、摘要、置顶、草稿、隐藏收录、评论、专栏与正文 | 自定义固定链接、加密、内容 Schema、文章目录组织没有独立表单。正文源码模式不编辑完整 Frontmatter |
| Markdown 扩展、图表与媒体 | 常用富文本工具和 Markdown 正文源码 | Mermaid、视频播放器、朗读条、文件导入及主题专用容器等没有完整的专用表单。复杂语法需核对构建结果 |

## 特色功能与运维边界

- 隐藏收录的文章仍有公开直链。需要避免对外发布时请使用草稿，敏感内容不要写入公开仓库。
- 文章只能属于一个专栏。先保存专栏，再为文章选择归属。文章分类留空时使用专栏默认分类，显式顺序优先于发布日期。
- 评论服务需要先在对应平台完成配置。后台仅填写公开信息，例如 Twikoo 环境 ID、Giscus 仓库与分类 ID，或 Waline 服务地址。关闭全站评论后，文章开关不能单独启用服务。
- 探索页只收录带 HTTP(S) 地址的工具。中文页优先使用中文简介，空缺时回退到英文。

- 右键菜单、图片辉光、Umami 和 LLM 输出使用四份独立配置。启用 Umami 仍需先在统计服务中取得公开参数。不要将访问令牌填入公开配置。
- [RSS、Atom、站点地图和 robots.txt](https://docs.shirone.mysqil.com/guide/features/feeds/) 由构建生成。后台提供双语入口，不直接编辑产物。LLM 索引和全文可独立控制，全文输出依赖索引总开关。
- [外部数据同步](https://docs.shirone.mysqil.com/guide/api/user/data-sync/)、Bangumi 与 Bilibili 接入、构建优化、内容仓分离、部署、CI、路由开发和组件 API 属于仓库或服务平台操作。后台配置歌单或统计参数不会创建第三方账号，也不会配置部署密钥。
