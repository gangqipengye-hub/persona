# PHANTOM CUT

Persona 5 × CLANNAD 同人互动网站，使用 React、TypeScript、Vite 和 GSAP。支持角色展示、图库、键盘导航、可编辑主题和页面转场。

[访问互动网站](https://ciallo-phantom-cut.aqua-bell-8729.chatgpt.site)

## 本地运行

安装 Node.js 22.12 或更高版本，运行 `npm ci`，再运行 `npm run dev`。生产构建使用 `npm run build`。

## 素材与许可

原创程序代码采用 MIT 许可。依赖沿用各自许可。第三方角色、图像、配音和剪辑素材不包含在代码许可内。完整视觉和声音效果可在在线演示中体验。如持有已获授权的素材包，可将其中的 `public/media/` 和 `src/assets/images/` 复制到同名目录后重新构建。

## 通用个人作品集

此分支加了独立入口 `/portfolio.html`，原来的 PHANTOM CUT 入口仍然是 `/`。作品集和原版共用开场分镜、斜切主菜单、滑入索引、鼠标视差、粒子、滚动入场及 13 种页面转场。内置的是独立 SVG 插画，不使用原版第三方角色图、音乐或视频。可在「动效设置」逐个预览转场，也可以切换节奏；系统设为减少动态效果时改用淡入淡出。

1. 打开 [`src/portfolio/portfolio.config.ts`](src/portfolio/portfolio.config.ts) 改名字、一句话介绍、简介与主题强调色。要自定义署名旁的头像，可以放入 `public/assets/`，并设置 `portrait: { src: "assets/me.webp", width: 600, height: 780 }`。
2. 修改或增删 `projects`；每张卡支持摘要、标签、可选封面和多个 HTTPS 链接。封面放在 `public/assets/`，配置例如 `image: { src: 'assets/work.webp', alt: '作品截图' }`。未配置或无法加载的图片区域会隐藏。
   「看精选作品」跳到首页橱窗。橱窗按 `featuredProjects` 中的项目短标识排序，首项为默认展示。省略时展示所有有档案的项目，设为空数组可隐藏橱窗。`featureLabel` 可缩短切换按钮的文字，`teaser` 可单独填写首页简介。可点按切换，也可用左右方向键及 Home、End 选择项目。 点插画或「打开项目档案」均可进入当前项目。
   设置唯一的短标识，例如 `slug: "metube"`，即可分享 `portfolio.html#/projects/metube`；`highlights` 可填详情要点。留空 `slug` 仍会正常显示普通卡片。
3. 想显示联系方式就填 `contact`，支持 HTTPS 和 `mailto:`；空栏目不出现在页面和导航。不要把不想公开的联系方式、私人仓库或凭据填到配置。
4. `npm ci`，再用 `npm run dev` 打开终端显示的本地地址并加 `/portfolio.html`；`npm run build` 同时生成两个入口。用支持静态文件的站点部署 `dist/`，访问 `portfolio.html` 即可，项目页也可直达 `portfolio.html#/projects`；本分支不会自动覆盖原演示。

项目档案可选 `image`（封面）、`coverNote`（例如“界面示意”）、`brief`（项目理念）及 `exhibit`（截图、替代文字、图注）。可添加 `caseStudy`，用 `problem`、`implementation` 段落和 `verification` 说明串起案例，`evidence` 提供额外的公开验证链接。未填写的案例内容会省略。示例的三张封面为原创示意图，不是实机截图；Kotomino 内页另使用其[公开网页工作台截图](https://github.com/gangqipengye-hub/linear-algebra-calculator/blob/911167f32c0eb23724df776069b69d1271be3fc0/docs/copyright/screenshots/11-eigen-diagram.png)，缩小并转换为 WebP。
