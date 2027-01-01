# 预览模型与资源管线

## R93 四阶段一致性

核对 7,224 个放置项、325 组模型、15 批道路和 283,920 个地块。四阶段记录按首次引用顺序统一运行时 UUID，保留共享关系。14 批原地表被完全覆盖，另有 F 的 3 批底层补面。花市三机位九框共 99,274 点对照 R92 不变。14 项异常注入与 24 组地块对照均被识别。 [逐景对照与复算](review-93.md)

## R92 叶片与铺装

复用原有叶片属性与开口分布。花市九框与五种条件的六个局部、草丛材质及可见实例数保持核验。 [十二景报告](review-92.md)

## R91 材质和草丛

保持原有图鉴、资源及存档。检查可见实例数、草丛材质选择、花市九个地面选区及五种条件下的六个局部。 [十二景报告](review-91.md)

## R90 原资产绑定与花市地面

首帧和预热各 48 对资源记录复核，五种条件逐一核对花市六区。 [十二景报告](review-90.md)

## R89 材质保护与降档失效

首帧和预热各 48 对资源记录复核。额外验证 Lite 切换后步行索引引用的几何体。 [十二景报告](review-89.md)

## R88 原始材质和预热缓存

两版逐项比对两组各 48 对资源记录。花市六个受保护矩形在五种光照或天气条件下均无 RGB 变化。 [十二景报告](review-88.md)

## R87 预热与原版还原

两种采样各核对四个切换阶段。首帧 48 对、预热后 48 对均与上版一致，206 处阴影缓存绑定单列检查。 [十二景报告](review-87.md)

## R86 十二景原件与实际绘制

对照 1,627 个原始文件、325 组模型、15 批道路和 283,920 个底层单元。额外六镜逐图重拍并核对现场清单。 [十二景报告](review-86.md)

## R85 地形索引和原始来源

[逐景核对](review-85.md) R85 和 R84 的 48 组来源记录在统一运行时对象号后相同。另从存档核对 283,920 格基础地面、325 组模型和 15 批道路。J 近景五种环境下横路、路口、宽区、招牌、柜台和红门均未改变。

## R84 派生影图和原始绑定

[实际纹理核验](review-84.md) 在海岸、密林和池畔聚落检查稳定、重烘、复用三帧。每景将 4,210,704 个分量与原影图核对，比较真实 GL 采样绑定、全帧字节和恢复后的纹理释放状态。

## R83 原路面和叶冠对照

[花市铺石](review-83.md) 核对地面来源、贴图、道路几何以及五种光照天气下的路口像素。叶冠试验单列 14 个对照区，覆盖果实、树干、草地、路面和建筑等。

## R82 反例检查

[花市原路面](review-82.md) 五种条件、三处道路对照和柜台招牌均未见 RGB 差异。独立检查器先通过真实记录，再用内存副本逐项替换模型、贴图、底色、切回后的几何及道路像素和 UV 摘要。即使给原本无贴图的路面加上已有石板图也须检出。

## R81 花市和原资产

[花市三块路面](review-81.md) 五种条件下与 R80 对比均未检出变化。逐景比对四阶段几何、材质及贴图来源，保留对象之间和跨阶段的绑定关系。池畔花瓣增白源于受光变化，取消迎光面增量后，近白点由初稿 140 降为 52。

## R80 原路面及花箱

[J 近景](review-80.md) 完整画面与 R79 的 RGB 相同。路面横向样区、丁字路口、招牌和宽区均在五种条件下重新拍摄。E 的两个像素变化已定位至花箱异常片元，未更换花箱或修改屋面模型。

## R79 石路像素追溯

[花市两处亮线](review-79.md) 都投回原始 512 × 512 图像的第 78 行。文件 SHA-256 以 `f031b847` 开头，解码 RGBA 以 `e8ee6d4f` 开头。比较时使用相同层级的摘要。保持 2.5 格周期、168 格铺装和 368 个三角形。

## R78 花市铺石与柜板

[花市对照](review-78.md) 在检查 `path-garden-stone` 的原画、UV、颜色、三角形索引之外，核对了印刷招牌和两处铺石在三种时刻的像素。花篮样区包含后方柜板。仅还原柜板着色，消除全部样区差异，用于区分混合画面与资产替换。

## 原始模型和派生光照

[R77](review-77.md) 检查四个运行阶段。默认高清保留存档模型的属性流和铺石贴图。树木可携带额外光照和风动属性。检查原始材质的表面参数和十个纹理槽，不能只比较对象标识。切回 Classic 时，仅对仍持有本层派生材质的网格恢复原件。用例覆盖预览中原位编辑、重绑和扩容。

## R48 至 R50

[R48 货架和桥](catalog-r48.md)与 [R49 码头巴士和遮阳伞](catalog-r49.md)列出词条版本、CC0 数据地址、校验值与测量步骤。另见 [R50 牛油果与猕猴桃](catalog-r50.md)。青柠、石榴、轮胎与轮毂以截面比例生成低面数网格。运行时不用联网下载扫描件，也没有把图鉴图片作为纹理。巴士身份采用本地目录与模型佐证，百科词条未核实。

## 模型归属与坐标

原有目录在 `src/config/catalog`。每项的 `*.json` 决定占地、旋转和建造规则，`*.model.json` 描述底部居中的几何分件、色彩及标定。沿用 Y 轴向上、门面朝局部 −Z、每格一个世界单位。桥和坡道沿用单位跨度，由原实例矩阵拉伸。地面以下的桥脚允许负 Y。预览不改目录、存档、占地、楼层、步行碰撞或放置校验。

`src/view/map3d/assets/layer.ts` 沿用 ObjectLayer3D 的实例槽和模型分组。模型更新后 WebGL 与射线拾取共用当前几何，槽号仍映射至原物件。预览退出时还原原几何和材质，销毁本场景的变体、材质、图集及外部模型，原始几何由项目共享缓存管理。树木交由 vegetation 模块处理。

## 画质与范围

- 距离低于 27 格时，按原模型完整包围盒标定近景部件。住宅加入窗棂、窗台和檐口，木桥加入扣钉，公园座椅加入固定件，部分立柱增加分段，较厚直立盒体倒角。
- 中距保留原型结构。超过 64 格使用目录现有 lite 几何。近处由组内离相机最近的实例决定细节，同组实例仍只需一次绘制。全图远景跳过最近距离扫描。
- 生成一张 128 × 128 RGBA8 循环图集，在 RGB 通道分别存木纹、砌体和釉面变化。按主法线投影，结合色相判别、实例明度和近地暗部。色相判别是近似值，个别屋顶可能归到墙面材质。
- 以本分支 813 个目录模型文件为基准，812 个含 model3d，其中 275 项命中建筑、设施、家具等表面规则，42 项进入近景几何处理范围。按脚本生成的 A–F 地图分别有 2、4、0、4、12、54 种物品匹配表面规则。以上统计按 ID 去重，表示匹配范围，不代表逐件通过视觉验收。单独处理的地标平台和树木未计入这组数字。

## 可选资产

将自行创作或已获授权的文件命名为 `src/view/map3d/assets/library/<catalogId>.glb` 或同名 `.gltf`，重新构建。先记录作者、修改历史和授权范围，并保留许可证。当前没有附带外部替换模型。只对已有的普通结构模型生效，拼接围栏和地标平台保留特殊变形。

1. 一个默认场景、一个静态网格、一个标准 PBR 材质，贴图打包进 GLB 或自包含 data URI。保留 UV 和法线，无骨架、形变、镜像或奇异缩放。按原始包围盒逐轴校正，因此应在导出前先匹配比例。
2. 距离低于 40 格首次异步加载，优先 GLB，按组缓存成功或失败。加载中及失败时继续显示目录模型。失败后修正资源并重新进入预览。
3. GLTFLoader 接入 MeshoptDecoder。若使用 KTX2，需随站点在 BASE_URL 下的 basis/ 部署匹配版本的 basis_transcoder.js 和 basis_transcoder.wasm，并保留 Basis Universal 的 Apache-2.0 许可及声明。当前未随包分发转码器。缺少转码器时回退到目录模型。压缩纹理及真实压缩资产的浏览器解码仍需专门样本验证。
4. 回归命令为 `npx vitest run --project 'unit-*' src/__tests__/view/map3d/asset-layer.test.ts`。覆盖原生 GLB 字节解析、UV、法线、校准、错误输入、四类模型远近切换、原材质恢复。建议使用 B、E 和 A 的同机位近景观察屋檐、桥面及座椅接地。

## 解码库许可

Three.js 所附 meshoptimizer 解码器适用下列许可。

MIT License

Copyright (c) 2016-2022 Arseny Kapoulkine

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## 四景资产变体

花丛、码头、躺椅和苔石在 HQ 近景替换可见网格。拾取期间临时使用目录原网格及包围球，随后恢复正在绘制的变体。分组被移除或关闭预览时恢复原射线检测和材质，叶片、深度材质和自有缓存由场景释放。花瓣使用弯曲三角面，位置决定姿态，深度通道复用静态姿态。微风只改变局部顶点，避免逐帧重烘整岛阴影。码头木梁、绳栏、接地坡道均由原设施坐标生成，码头没有新增可编辑格或车辆。

## R23 起的本地试装

见[图鉴与候选模型](catalog-sources.md)。首件上线的外部几何来自 Poly Haven 的 Rock Moss Set 01，采用 CC0 许可。两块石头共享一个不透明材质和一个实例批次。原目录包围盒决定适配上限。轻微缩小、半转与暖冷偏色由实例位置决定，深度通道复用同一变换。拾取仍用原目录几何。切换到远处替代物、移除对象或退出 HQ 都要撤销专用深度材质。

取景前调用预览层的 settle 等待已发起的本地加载，在清单中记录实际启用的替换键。缺件和解码失败走原几何。R23 试过的长凳保留在 scripts/rendering/trials 内，与运行库隔离，默认使用可看见板缝和脚架的本地模型。

## R41 陶盆

[图鉴和测量记录](catalog-r41.md)列出物件、许可、源文件摘要、五个断面和复算步骤。实际项目用低面数旋转体承接测量结果，保留原先的门和顶部。未将外部高面数文件、图鉴图片或目录站脚本打进游戏。

## R43 至 R45 摊位替换

[候选资产实测](catalog-r43.md)记录四件 Poly Haven CC0 模型、作者、原始面数和筛选依据。以苹果和陶瓶截面制作轻量体积，后续修圆亮面并单独建模壶把。图鉴仅用于目录与比例核对。未引入游戏资源或运行时远程请求。

## R46 亭顶与街屋

[图鉴交叉核对及四件 CC0 模型实测](catalog-r46.md)列出作者、链接、网格预算、采用理由和剖面计算。亭顶只需本地生成的 108 面饰件。没有新增远程模型、贴图依赖或游戏资源。中距庭具使用预览副本，保留目录尺寸与拾取参照。
