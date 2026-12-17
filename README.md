# com-tty

个人 3D 可视化练习场：基于 **Vue 3 + Vite + TypeScript + Three.js**，收录若干 Three.js 场景、自定义着色器与一个可漫游的化学实验室。

## 页面

| 路由           | 内容                                                  |
| -------------- | ----------------------------------------------------- |
| `/home`        | 首页，滚动分屏 + 着色器背景                           |
| `/periodic`    | CSS3D 元素周期表（表格 / 球体 / 螺旋 / 网格四种布局） |
| `/small3d`     | CSG 布尔运算演示                                      |
| `/shader`      | 自定义 ShaderMaterial + lil-gui 调参                  |
| `/shader-quad` | 全屏片元着色器                                        |
| `/car`         | R8 车模（OBJ）与环境反射                              |
| `/flotation`   | 浮选机模型（GLB）+ 液面与气泡                         |
| `/null-scene`  | 日常试验场（双击切换全屏）                            |
| `/keyboard`    | 程序化 60% 键盘 + 滚动分镜                            |
| `/earth`       | 地球与星空                                            |
| `/lab-room`    | 化学实验室：三面墙 + 可漫游（指针锁定 WASD）          |

3D 页面均为沉浸式（`meta.hideNav`），左上角固定返回按钮。

## 本地开发

```bash
pnpm install
pnpm dev        # 启动开发服务器
pnpm build      # vue-tsc 类型检查 + vite 构建
pnpm preview    # 预览构建产物
pnpm typecheck  # 仅类型检查
pnpm lint       # ESLint
pnpm test       # Vitest
```

要求 Node 18+（CI 使用 `lts/*`）；包管理器固定 **pnpm**（见 `scripts/preinstall.js`）。

## 部署

- 路由为 **hash 模式**（`createWebHashHistory`），无需服务端 rewrite。
- 产物基路径由 `vite.config.ts` 的 `resolveBase()` 决定：
  - GitHub Pages（`github.io/com-tty/`）→ `/com-tty/`
  - Vercel → `/`（`VERCEL` 环境变量存在时自动选中）
  - 其它平台用 `VITE_BASE=/自定义/` 覆盖
- GitHub Pages 由 `.github/workflows/static.yml` 在 push 到 `main` 时自动构建并发布 `dist/`。

## 静态资源

```
public/
├── 3dModel/     # 模型：r8.obj（17MB，仅 /car 用）、flotation_cell.glb、forest_house.glb ...
├── draco/       # Draco 解码器（GLB 压缩网格需要）
├── earth2KTexture/
├── fonts/       # 仅保留 helvetiker_regular.typeface.json（/null-scene 的 3D 文字用）
├── HdrOutdoor/  # /car 的环境贴图（只用 JPG，不带 19MB 的 EXR）
└── textures/    # 通用贴图；concrete/ 是 Poliigon ConcreteWorn 墙面，floor/ 是 CeramicPotteryGlazed 地面（2K JPG，法线 4:4:4）
```

`index.html` 与代码里引用 `public/` 资源都用 `import.meta.env.BASE_URL` 前缀，别写死 `/xxx`，否则在 GitHub Pages 子路径下会 404。

## 主题与可访问性

- 主题由 `data-theme`（`light` / `dark`）驱动，CSS 变量定义在 `src/styles/variable.scss`；首次访问跟随系统 `prefers-color-scheme`，之后记住用户选择。
- 全站键盘焦点由 `:focus-visible` 统一给出；GlobalSearch 用原生 `<dialog>` 实现（Ctrl/Cmd + K 或导航栏搜索按钮打开）。
- 动画尊重 `prefers-reduced-motion`。

## 开发约定

- 异步统一 `async/await`，失败用 `try/catch` + `console.error('<做什么> failed:', error)`。
- 3D 场景统一用 `src/utils/3DUtils/useThree`（ResizeObserver、帧回调、释放、context lost 处理）。
- 重构优先原地改原文件，不另存新文件。
- 提交走 commitlint 规范（`feat:` / `fix:` / `chore:` …），中文 subject。
