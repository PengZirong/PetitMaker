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
