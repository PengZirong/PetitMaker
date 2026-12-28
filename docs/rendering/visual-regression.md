# 编辑器实景回归

Node 24，执行 `npm ci`，另开终端 `npm run dev`。默认使用 /usr/bin/chromium，可通过 CHROME 与 EDITOR_URL 覆盖。使用全新浏览器上下文，不接触用户存档。

```sh
npx vite-node scripts/rendering/scenes.mts /tmp/scenes
UI=1 SAMPLES=5 node scripts/rendering/capture.mjs artifacts/visual-regression/M0 A medium,close
node scripts/rendering/capture.mjs artifacts/visual-regression/matrix ABCDEF overview,build,medium,play,close
```

脚本仅在 Playwright 响应中暴露匹配当前地图的场景引用。加载整个应用，经 parseSave、loadParsedSave、编辑器 store 和 React 组件构建三维视图。地图编号与相机参数见生成目录 views.json。play 是固定自由镜头模拟的游玩构图，不能代替交互式游玩测试。关闭网格及层号，静帧使用减少动画和固定水面时间。UI=1 额外记录整个浏览器，主图来自相同编辑器的画布。每个 PNG 的同名 JSON 记录代码版本、实际矩阵与绘制统计。比较前检查矩阵和尺寸，拒绝着色器错误。

计时采样使用同步单像素回读等待当前帧完成，包含回读与浏览器开销。FPS 是这组强制重绘的吞吐量，不代表闲置或交互帧率。小样本的 P95/P99 接近最大值。calls 与 triangles 只计三维场景主通道。memory 是 Three.js 资源计数。loadMs 从装载该地图到就绪后等待结束，含 1.5 秒稳定期。switchMs 到 React 应用模式，不计入后续帧完成，首次 draw 也可能已有缓存。不可由此推断单独的着色器编译时间或 GPU 时间。
