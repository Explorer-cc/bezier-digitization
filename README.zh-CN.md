# Bezier Digitization

[打开编辑器](https://explorer-cc.github.io/bezier-digitization/) · [English](README.md)

这是一个基于浏览器的曲线数字化工具，用于把参考图像描成可编辑的三次 Bezier 路径。

## 功能

- 通过文件选择、拖拽或剪贴板粘贴导入参考图像。
- 在描线时支持画布平移和缩放。
- 可移动、缩放、旋转、锁定并调整参考图像透明度。
- 支持自由手绘并简化为可编辑的三次 Bezier 曲线。
- 支持逐点绘制三次 Bezier 路径。
- 可在画布上直接编辑曲线锚点和控制柄。
- 支持网格点吸附和路径端点吸附。
- 可设置坐标原点，分别调整 X 轴和 Y 轴的单位比例。
- 可导出选中的曲线为 TikZ、LuaDraw 或 CeTZ 代码。

## 坐标校准

1. 选择“移动”，把黑色原点拖到参考图的坐标轴交点。
2. 水平拖动蓝色单位点，选定一段已知距离。单位点始终在原点右侧，X 轴向右为正，Y 轴向上为正。
3. 在左侧“坐标校准”中，分别填写这段距离在 X 轴和 Y 轴上代表的单位数。两项默认都为 `1`，可输入正数，支持小数。

例如，标定距离为 100 px，X 设为 2，Y 设为 5。原点右侧 50 px、上方 20 px 的点，导出坐标为 `(1,1)`。网格、格点吸附和三种导出格式共用这组比例。调整比例不会移动已画好的曲线，也可以撤销。

## 本地开发

使用项目本地 pnpm store 安装依赖：

```powershell
pnpm install --store-dir .pnpm-store
```

启动开发服务器：

```powershell
pnpm dev --host 127.0.0.1 --port 5189 --strictPort
```

使用 Node.js 22 和 pnpm 11 运行检查和测试。首次运行 Playwright 前需安装 Chromium。测试会使用 5189 端口，请先停止开发服务器。

```powershell
pnpm check
pnpm test
pnpm exec playwright install --only-shell chromium
pnpm test:e2e
```

构建生产版本：

```powershell
pnpm build
```

## GitHub Pages 构建

这个项目会作为静态 SvelteKit 站点部署。为了适配 GitHub Pages 的项目子路径，请使用仓库 base path 构建：

```powershell
$env:BASE_PATH='/bezier-digitization'
pnpm check
pnpm test
pnpm build
$env:E2E_PREVIEW='1'
pnpm test:e2e
pnpm preview
```

静态构建产物会输出到 `build/`。一个正常的 Pages 构建应包含：

- `build/index.html`
- `build/404.html`
- `build/_app/` 下的资源文件

部署由 `.github/workflows/deploy.yml` 负责，在推送到 `main` 或手动触发时运行。GitHub 仓库设置里需要把 `Settings > Pages > Source` 设为 `GitHub Actions`。

## 导入方式

当前支持的参考图像导入方式：

- 文件选择
- 图像拖拽
- 剪贴板粘贴

如果浏览器无法读取新图片，编辑器会提示加载失败，并保留原图及其位置、大小、旋转角度和透明度。

首次导入和每次成功替换都可以单独撤销。拖动锚点、图片或标定点时按 `Ctrl+Z`，只取消本次拖动。再按一次才会撤销上一步操作。

## 导出格式

当前导出面板支持：

- TikZ 使用 `\draw[]` 和 `.. controls .. and ..`，方括号留空，便于在文档中统一设置样式。
- LuaDraw 用 `g:Dbezier(...)` 导出开放路径，用 `g:Dpath(...)` 导出闭合路径。
- CeTZ 的 `bezier(...)`

导出精度可以在界面中调整。

## 技术栈

- SvelteKit 2
- Svelte 5 runes
- TypeScript
- Paper.js
- 通过 `@tailwindcss/vite` 使用 Tailwind CSS
- 单元测试使用 Vitest，浏览器验收测试使用 Playwright
- pnpm
