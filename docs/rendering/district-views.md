# 扩展场景复拍

用同一编辑器和原始存档。每景保持原始中景，再加较近的观察位 focus 和一个侧视位 side。位置在 [district-views.json](../../scripts/rendering/district-views.json)，角度和距离与编辑器的[街区镜头](../../src/state/display/district-lenses.json)共用。坐标以整张地图的轨道中心为基准。近景转镜绕标定后的目标摇转 ±9°，2 秒 8 帧。第 0 和第 4 帧回到同一位置，可在相机不变时查看动态。时钟逐帧指定，4 fps 只用于采样。

## 补充实机图

以下是公开 MaaPetit 问题原附件，按原字节保存在评审包的 visual-regression/extra-refs。只用于比较，编辑器不引用任何一张图。玩家视角只作相似构件参考。比较两个编辑器版本之前先对齐投影、时间、矩阵及动态轨迹。

| 编号 | 玩家上传 | 用途与边界 |
|---|---|---|
| P17 | [#621](https://github.com/architect9331/MaaPetit/issues/621) · [原图](https://github.com/user-attachments/assets/d20e8e69-03ec-47e0-a166-56cb4c4e4bad) | 白天池岸与长瀑的明暗关系。两段落差另看 P1 |
| P18 | [#706](https://github.com/architect9331/MaaPetit/issues/706) · [原图](https://github.com/user-attachments/assets/86b4b1bd-082e-411b-ad45-8766f458a019) | 树根、冠底、阶地和石砖衔接。忽略角色 |
| P19 | [#924](https://github.com/architect9331/MaaPetit/issues/924) · [原图](https://github.com/user-attachments/assets/7af193f4-f00f-4ed2-93cb-641960e0a9a8) | 水渠与多条草岸的颜色对照，不评街区建筑密度 |
| P20 | [#1052](https://github.com/architect9331/MaaPetit/issues/1052) · [原图](https://github.com/user-attachments/assets/4f7ac758-477f-4c8d-8d9b-824696dcd972) | 俯视树阵的冠缘密度，不推测侧视高度 |
| P21 | [#706](https://github.com/architect9331/MaaPetit/issues/706) · [原图](https://github.com/user-attachments/assets/07ce139b-af33-4dc6-aa66-04bfe88f0775) | 成排粗根与厚实冠缘，忽略菜单 |

原有玩家参照与评分尺度见[主四景](four-scene-review.md)及[扩展四景](district-review.md)。R32 的多角度评分先按已有参考定稿，P17–P21 仅补充局部证据。中景、近景、侧视的参考图在各版本保持一致。街区中景关注渠岸，近景比较亭台，侧视看树列，不据此将大图的全局透视视为已验证。

## 命令

先按[存档生成方法](visual-regression.md)准备 scenes 和 extra-scenes，或解压评审包到项目的 artifacts 目录。每轮在对应提交的工作树启动 Vite。以下命令以 R33 为例，运行对比需要目录内已有 R32 的原始素材。

```sh
export EDITOR_URL=http://127.0.0.1:5173
export MODES=hq SAMPLES=1 VIDEO_FPS=4
root=artifacts/visual-regression
SCENES="$PWD/artifacts/extra-scenes" WIDTH=1280 HEIGHT=720 VIDEO_SECONDS=2 SWEEP=9 MOVIE_VIEW=focus node scripts/rendering/capture.mjs "$root/district33" HEGF medium,side,focus
SCENES="$PWD/artifacts/scenes" WIDTH=1920 HEIGHT=1080 VIDEO_SECONDS=3 SWEEP=12 MOVIE_VIEW=player FIXED=ABCD COAST_DETAILS=1 DETAILS=1 node scripts/rendering/capture.mjs "$root/field33" ABCD player,medium
node scripts/rendering/district-board.mjs 33
```

每个字母的 board 文件由原图缩放排列。原图文件名含场景、视角和画质，逐帧相机记录与转镜视频同名并加 -video.json。原四景额外保留屋前、海滩、浪带和栈桥的检查图。

## 近距复测

R35 补拍四个局部机位作为下一轮的基线。从 R36 起在上方扩展四景命令的视角列表末尾加上 `,probe`，并设置 `CHECK_LOD=1`。额外镜头使用原地图，在相同时间对准某个可比较的构件。原来的三组静帧和全部轨迹都保留。新增画面用于查验细节，不对同一个物体重复加权。

| 场景 | 参照 | 对比对象 | 说明 |
|---|---|---|---|
| 阶地住宅 | P2 | 正视上下平台、草边和阶地断面 | 实机是草坡，房屋和灯的布局不作相同构图处理 |
| 果园步道 | P18 | 低机位看几株相邻树的根瓣、树皮和投影 | 左前方被相机遮挡的树会触发编辑器原有的半透明处理 |
| 池畔聚落 | P17 | 俯看落水、池底受光和阴影中的岸石 | 没有用角色或菜单估算长度 |
| 大型街区 | P19 | 顺着平行水渠比较远近水色与堤岸明暗 | 水渠并未按实机地图重新排列 |

### 首帧与性能记录

首帧检测在绘制完成后重新计算同一视锥的每个树种所需模型，并检查实时对象是否持有对应几何。此前从全图切到密林，旧近裁剪面一度位于所有树的后方，远景筛选留下低精度模型。首帧本身仍会出图，因此仅测试下一帧或先预热就可能漏掉这个错误。

性能复测采用与上述 24 个机位分开的 8 个中景。合并 scenes 和 extra-scenes 两组 JSON 以及 views.json 的一级键到 artifacts/eight 目录。每个版本各自启动 Vite，在对应工作树中运行如下采集，路径指向同一套脚本和存档。VERSION 为实际轮次数字。性能记录包含 1 次预热和 5 次读回，计时包含浏览器和软件光栅器的同步等待，PNG 编码不在计时内。绘制与三角形来自主场景计数，不包含后处理的全部成本。

```sh
SCENES="$ARTIFACTS/eight" WIDTH=1280 HEIGHT=720 SAMPLES=5 MODES=hq node "$SCRIPTS/capture.mjs" "$ARTIFACTS/visual-regression/eight$VERSION" EGHFABCD medium
node "$SCRIPTS/compare-eight.mjs" "$VERSION" "$ARTIFACTS/visual-regression" 32
```

`district-gallery.mjs` 需要两份独立评审文档和 Classic 原图。A 至 D 用 field16 的 player，E 至 H 用 extra32 的 medium。脚本校验对象数、时间、尺寸、相机矩阵和投影，再提供切换按钮。视频始终是前后两个 HQ 版本。

### 原生全高清复拍

扩展四景的独立评分延续 R32 的 1280 × 720 画幅，以便按原像素坐标复查。对照页还支持原生 1920 × 1080 静帧。复拍使用同一套编辑器，在 960 × 540 窗口载入存档，然后用编辑器的 `presenter.resize(1920,1080,1)` 分配渲染目标和绘图缓冲区，再按指定机位绘制并直接读取 PNG。这里的预热时间不能用作启动性能。复拍脚本按存档记录里的提交切换工作树，请为它单独创建一份可丢弃的 detached worktree 并启动对应的 Vite 服务。

```sh
export HD_WORKTREE=/path/to/detached-worktree
export EDITOR_URL=http://127.0.0.1:5193
bash artifacts/hd-archive.sh 32 39 40
REVIEW_HD=1 node scripts/rendering/district-gallery.mjs 40
```

画廊仅在有完整的前后两张全高清图和该景 Classic 中景时切换到高清图。脚本逐张核对地图、对象数、观察位、世界矩阵、投影、时钟、预览模式和画质参数，分辨率显示在机位旁边。每轮的直接评分证据仍是 `district轮次` 目录的原始图和转镜。选择「全程」可在 R32 已有的机位看累计变化，后加的局部复测位只提供相邻轮次比较。Classic 切换只影响主机位的静帧，转镜始终比较两个 HQ 版本。

### 离线画质对照

完整档性能采集结束后，使用相同工作树和分辨率另测轻量档。请不要在并发构建或渲染期间比较读回耗时。独立 HTML 把八份地图的 24 张性能采样原图嵌入本地文件，直接打开即可。它与使用玩家参照的评审页分开。

```sh
SCENES="$ARTIFACTS/eight" QUALITY=lite WIDTH=1280 HEIGHT=720 SAMPLES=5 MODES=hq node "$SCRIPTS/capture.mjs" "$ARTIFACTS/lite40" EGHFABCD medium
CHECK_LITE=1 node "$SCRIPTS/compare-eight.mjs" 40 "$ARTIFACTS" 32
node "$SCRIPTS/eight-quality.mjs" 40 artifacts 32
```
