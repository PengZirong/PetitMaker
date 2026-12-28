# PetitMaker 3D 预览集成契约

## M0 代码基线

审计对象为 `feat/high-quality-preview` 的 `3ba2794c73193cd1a52627d0e3a2c045d65242a9`。其直接父提交 `17e7b2399796494978a9c931af9e0a5f897afc1e` 是 v2.6.1657，与审计时用户 Fork 的 `origin/main` 和上游 Stry233/PetitMaker 的远端 HEAD 相同。差异为 17 个文件、544 行新增和 15 行删除。没有涉及地图序列化、建造规则或撤销历史代码。本文把该提交的行为与后续接入要求分开记录。性能与可见效果以实际浏览器记录为准。

### 从编辑到出图

以下相对路径以 [src/view/map3d](../../src/view/map3d/) 为根目录。

1. [PreviewControls](../../src/ui/shell/controls/rail/PreviewControls.tsx) 修改会话内的 `highQualityPreview`。[Editor3DCanvas](../../src/view/map3d/Editor3DCanvas.tsx) 在接入场景和状态变更时调用 `MapRenderer3D.setHighQuality`。复用同一个 WebGL 上下文、相机、控制器、事件总线、实例槽和地图。
2. [map-renderer.ts](../../src/view/map3d/scene/map-renderer.ts) 的 `meshState()` 提供正常地图、临时旋转前的地形或图层隐藏后的可见视图。地形编辑经 `cells-changed`、`waterInLine` 和 `dirtyChunksFor` 标记变动区。物体编辑经 `objects-changed` 更新实例及道路。暂停期间延迟物体重建，恢复时由 `resetObjects` 补齐。
3. `renderFrame` 依次刷新地形、物体、注记、工具覆盖层，调整深度范围并绘制覆盖层所需缓冲，最后由 [Presenter](../../src/view/map3d/scene/presenter.ts) 输出。实时截图通过 `SceneCapture.image` 同步重绘并立即读取 canvas。独立导出场景自行初始化，默认 Classic。
4. 第一阶段 High Quality 在场景内替换天空与雾、添加半球光、修改太阳颜色和强度，给物体和地形挂接材质程序。切换时 `TerrainLayer3D.setPreview` 用独立的瀑布材质表示增强模式，并将全部地形标脏。普通山体的外露顶边采用半径 0.13 格的四段圆弧，切角与补角保持原轮廓。草皮和岩土通过顶点色、世界坐标与方向推断。水面和瀑布使用同一时间源。此版本没有独立的树木、建筑高模或屏幕空间后处理路径。

## 后续模块边界

### 模式与可复现参数

将用户选择的 Classic、High Quality、Ultra 与硬件能力 `GlQuality` 分开。由场景根据请求、调试覆盖、设备上限、减少动态效果选项得到本帧生效参数。参数按光照、地形、植被、水体、环境、后处理、相机、性能分组，默认值集中管理。每个场景单独持有可变 uniform、动画时钟、开关和释放函数。保存调试预设时采用版本化的独立偏好项并校验数值范围。地图内容、存档版本和编辑命令保持原有结构。

| 变动 | 最小刷新范围 | 必须保留 |
|---|---|---|
| 颜色、光强、雾、流速、风力 | 更新已有 uniform 或 Three 对象并请求一帧 | 几何缓存、相机 |
| 太阳方向或投影物轮廓 | 重新计算受影响包围体，置阴影图需要刷新 | 现有阴影贴图冻结策略 |
| 顶边轮廓、分段或材质属性布局 | 仅在几何配置切换时重建对应块 | 相同格坐标、切角、水体连接 |
| 模型或细节层级替换 | 按组换几何，重新校核实例范围、最高点和行走遮挡 | 对象 ID、槽位、隐层、朝向、移动预览 |
| 新增或移除程序代码 | 串接并恢复已有编译钩子，变更程序缓存键并置 needsUpdate | 网格、深度排名、近景淡出、海缘透明度 |
| 画质切换 | 在上述差异范围内刷新，回到 Classic 时撤销增强 | 视图、镜头、镜头倍率、选区、地图和历史 |

第一阶段用 `original.length` 和 `fallMat` 判断启用状态。引入单项开关时，应独立判断地形圆角、瀑布、动画和环境，避免关闭一个效果连带关闭其他效果。材质键只区分有不同源码或输入布局的组合，连续数值通过 uniform 调整，避免每次拖动滑块都编译新程序。

### 坐标、地形和水体

- [coords.ts](../../src/view/map3d/geometry/coords.ts) 定义一格为一世界单位，列沿 X、行沿 Z、Y 向上，地图中心为原点。逻辑大格与地形格相差半格。通过 `cellCornerWorld` 与相应网格 ID 定位。零层地表 Y 为 0.08，正层使用层高，水位低于地表 0.25，路面抬升 0.02，桥面按 `bridgeDeckY` 计算。
- 渲染桶边长由 `core/grid/buckets.ts` 的 `BUCKET_SIZE` 决定，基线为 16 格。游戏区块边界另由地图原点和 `CHUNK_SIZE` 决定。每桶只读取地图及必要的邻域数据。以地图种子、格坐标和局部序号确定装饰，确保重建顺序不改变分布。
- [terrain-geometry.ts](../../src/view/map3d/geometry/terrain/terrain-geometry.ts) 输出 solid、ground、water、fall、under。保持水下基底、透明水面、瀑布和外圈海面各自的深度策略。水面流纹使用世界位置，岸距等字段需读取跨桶邻域。若采样半径超过原来一格的更新范围，需要扩大失效范围并比较局部重建与整图重建。沿水线传递的瀑布依赖仍需 `waterInLine`。
- 地形拾取、行走与贴地使用逻辑表面 `pickSurface`、`surfaceHeightAt`。圆角只在原格内收边。对切角、凹角、相邻等高格、瀑布侧面和桶边界验证接缝，特别检查视觉边缘与逻辑命中点偏差。装饰应避开对象占地、道路、悬空区域和水面。对象变化也要失效旧、新占地的装饰。

### 物体、植被和资源

[registry.ts](../../src/view/map3d/models/registry.ts) 管理目录模型及围栏连接变体。保留原 JSON 与类别模型的回退。增强几何单独缓存，键包含资产、连接形状、细节等级和必要的样式版本。异步完成时检查场景是否仍存活、对象与当前模式是否匹配，过期结果不得写回旧实例。共享几何遵循 [cache-lease.ts](../../src/view/map3d/models/cache-lease.ts) 的最后一个租约释放规则。

[ObjectLayer3D.pick](../../src/view/map3d/layers/object-layer.ts) 直接射线检测实例，再按槽号查对象 ID。`MapRenderer3D.pickObjectAt` 用逻辑地形判断遮挡，容差 0.05。改动树冠或屋顶会影响命中，而选择框的 X/Z 仍以逻辑占地为准。对新增装饰禁用交互，保留主体的命中路径。换模时检查实例包围球缓存、近景淡出半径、图层隐藏时的零缩放以及变换动画。顶点风动的最大位移应计入剔除边界。

### 光照与呈现

[environment.ts](../../src/view/map3d/scene/environment.ts) 的 Classic 已有全局 Lambert 柔和明暗曲线。新增效果限定在当前场景，沿用 [preview-material.ts](../../src/view/map3d/draw/preview-material.ts) 的可恢复钩子。地形的 `vGridW` 由 `addGridOverlay` 注入，物体材质没有这个变量。保留 `addProximityFade`、`applyFacingRank` 和 `softenSeaEdge`。克隆材质后需重新绑定适用的钩子。

完整路径先渲染到线性多采样目标，通常为 4×，轻量画面构建为 2×。支持浮点颜色附件且非轻量画面时使用半浮点，否则采用 8 位。最终复制到 sRGB 画布。设备 lite 路径直接输出到画布，关闭阴影图和多采样目标。调色应在输出转换前进行，颜色贴图标记为 sRGB，法线和数值贴图保持线性。后处理接在 Presenter 内并覆盖同步截图路径。完整路径统计场景开销应读取 `frameCalls` 和 `frameTriangles`，复制后读取的 `renderer.info.render` 只反映最后一遍。额外通道开销单独记录。

### 时间、暂停与释放

统一由 `FrameLoop` 调度。基线在有水且高品质启用时追加空闲帧，计时器间隔为 full 32 ms 或 lite 66 ms，实际帧率还受浏览器调度和绘制耗时影响。外海材质也会令 `hasWater` 为真，即使镜头只见陆地。需要根据可见动态内容和动态开关决定是否唤醒。页面隐藏、减少动态、上下文丢失、暂停和销毁时停止装饰性刷新。恢复时重新申请帧并刷新冻结的阴影图。

分块替换时移除原网格，释放独占几何、层号图集与材质。基线 `TerrainLayer3D.dispose` 只遍历块几何，层号图集及其材质仅在替换分块时显式释放，需覆盖带层号销毁路径。暂停时随 `Presenter.rest` 释放大缓冲，恢复和改变尺寸时重建。销毁还需解除监听、还原编译钩子、释放场景独占纹理以及模型租约。

## 验收入口

- `npm run test:run -- src/__tests__/view/map3d src/__tests__/spec/interface/one-view.test.tsx` 检查现有标定、圆角、材质回退、边岸、瀑布、物体拾取与视图生命周期。单元测试未覆盖真实浏览器着色器编译和像素输出。
- 在完整编辑器中等待当前地图的模型与相机稳定，记录地图哈希、种子、环境、动态时钟、设备档、实际绘制缓冲尺寸、相机世界矩阵与投影矩阵。相机 `CameraAngle` 只含方位、仰角、相对距离和目标平移；标定后还需记录实际 FOV、zoom 和目标 Y。`SceneCamera.adopt` 在基线只复制位置和目标，场景重建时需复核镜头。切换画质不得调用重新取景。
- 在相同机位执行 Classic → 增强 → Classic，检查矩阵、命中 ID、可见图层、保存内容与复原截图。分别验证自由、拍照、游玩和建造视角。覆盖编辑后撤销重做、2D 暂停期间编辑、上下文丢失恢复、截图导出，以及独立导出与编辑场景并存。
- 用固定镜头与冻结动画比较静态图，用连续帧检查风、水、遮挡和 LOD 过渡。区分首次编译、稳定帧、空闲唤醒及切换成本。记录实际图形后端，软件光栅数据只表示该测试环境。

