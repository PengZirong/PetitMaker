# 编辑器实景回归

Node 24，执行 `npm ci`，另开终端 `npm run dev`。默认使用 /usr/bin/chromium，可通过 CHROME 与 EDITOR_URL 覆盖。使用全新浏览器上下文，不接触用户存档。

```sh
npx vite-node scripts/rendering/scenes.mts /tmp/scenes
UI=1 SAMPLES=5 node scripts/rendering/capture.mjs artifacts/visual-regression/M0 A medium,close
node scripts/rendering/capture.mjs artifacts/visual-regression/matrix ABCDEF overview,build,medium,play,close
```

脚本仅在 Playwright 响应中暴露匹配当前地图的场景引用。加载整个应用，经 parseSave、loadParsedSave、编辑器 store 和 React 组件构建三维视图。地图编号与相机参数见生成目录 views.json。play 是固定自由镜头模拟的游玩构图，不能代替交互式游玩测试。关闭网格及层号，静帧使用减少动画和固定水面时间。UI=1 额外记录整个浏览器，主图来自相同编辑器的画布。每个 PNG 的同名 JSON 记录代码版本、实际矩阵与绘制统计。比较前检查矩阵和尺寸，拒绝着色器错误。

计时采样使用同步单像素回读等待当前帧完成，包含回读与浏览器开销。FPS 是这组强制重绘的吞吐量，不代表闲置或交互帧率。小样本的 P95/P99 接近最大值。calls 与 triangles 只计三维场景主通道。memory 是 Three.js 资源计数。最新版 loadMs 从装载该地图到渲染器就绪，另等 1.5 秒再测量。早期版本包含这段等待。switchMs 到 React 应用模式，不计入后续帧完成，首次 draw 也可能已有缓存。不可由此推断单独的着色器编译时间或 GPU 时间。

## 新版命令

首轮回归实际走过引导页。批量重拍使用一次性浏览器配置，按项目 TOUR_VERSION 标记已读并默认选择平地，随后安装测试存档。场景默认 1920×1080。下列命令在仓库根运行，先启用 Vite。视频另需 FFmpeg，按固定时间步长调用同一场景绘制路径，输出 H.264，无配乐、插帧或后期滤镜。

```sh
npm run render:scenes
SAMPLES=1 npm run render:screenshots -- artifacts/visual-regression/final ABCDEF medium
MODES=hq,sunset,night,snow,raw,ultra npm run render:screenshots -- artifacts/visual-regression/sky A medium
npm run render:compare -- /tmp/river.png artifacts/visual-regression/final/A-medium-{classic,hq}.png
npm run render:regression
npm run render:video
```

可用环境变量 WIDTH、HEIGHT 调节视口。QUALITY=lite 选择轻量，默认 full。MODES 控制顺序，raw 为 HQ 关闭后处理，noao 关闭接触阴影和遮蔽，noshadow 为关闭阴影图的最后一次消融。LIVE=1 保留正常调度。单样本用于检查首次画面，包含着色器冷启动，不用于估计稳定 FPS。多样本先预热一个同步帧。首次加载及画质切换包含 React、浏览器和调度开销。录像 JSON 保存各帧的相机矩阵与时钟。compare 要求位姿、投影、时间、分辨率和地图一致，原样拼接像素并输出亮度直方图、局部梯度及饱和度。不同视图不要用该脚本计算还原率。

## 交付录像与审查

在相同代码的 Vite 实例上运行以下两条命令。F 采用轻量档，沿全岛到局部的路径推进。其他镜头用完整档。五段分别覆盖晴天河谷、黄昏住宅、夜间海滩、雪景街区和全岛。固定时钟以每秒五帧取样，回放时长与录制耗时无关。

```sh
export WIDTH=768 HEIGHT=432 TOUR=1 VIDEO_SECONDS=6 VIDEO_FPS=5 SAMPLES=1
SWEEP=35 node scripts/rendering/capture.mjs artifacts/visual-regression/reel ABDE medium
QUALITY=lite SWEEP=36 node scripts/rendering/capture.mjs artifacts/visual-regression/reel F medium
unset WIDTH HEIGHT TOUR VIDEO_SECONDS VIDEO_FPS SAMPLES
```

用 FFmpeg concat 按相同编码参数无重编码串接。独立的视频证据另见 M2-motion、M3、M4。六组验收对照按各自 JSON 核对，不能把 F 全岛俯视和早期 F 中景当作同机位。原始存档以 scenes.mts 生成，存档中的对象计数含初始地标。
