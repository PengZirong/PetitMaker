# R107　瀑布落点、下游波纹与九点阴影采样

十二景同口径盲评均分从 66.5175 到 66.7250。提高 5 景，下降 0 景，持平 7 景。最高为溪谷栈桥 70.88，最低为庭院 61.66。0/12 达到 95 分。完整档首轮十二景的中位耗时之和变化 -1.22%，96 对中有 57 对更快。换序复测十二景变化 -1.95%，96 对中有 58 对更快。

各景合并两批后，十二景中位耗时之和从 19,518.95 ms 到 19,001.55 ms，变化 -2.65%，R107 在 115/192 对中更快。七景两轮均快。花市合并后慢 1.91%。密林相对 R32 慢 22.45%，六对全慢。

本轮保留 R51 的模型、纹理和道路。高清水面根据瀑布实际落点计算波纹。阴影仍比较九个深度值，每次读取改为三列，代价是每个渲染器的派生缓存多占约 16 MiB。多机位盲评仅水体与动态两项有变动，原尺寸复查则在两处近景更偏好上版。下一步优先减弱落水白线，保留远看可辨的水流。

[交互评审页](../../artifacts/PetitMaker-R107-review.html) · [转镜对照](../../artifacts/PetitMaker-R107-reel.mp4) · [局部差异图](../../artifacts/PetitMaker-R107-lighting.png) · [实测数据](../../artifacts/PetitMaker-R107-results.json) · [构建](../../artifacts/PetitMaker-R107-web.zip)

## 一、十二景独立复评

四列依次为其他存档的玩家实机、R51 Classic、R106 高清、R107 高清。后三列固定同一存档、相机与时钟，渲染尺寸 1280 × 720。A 至 D 每景两机位，其余每景三机位，共 32 组。玩家图用来判断空间尺度、配色和质感，无法做逐像素配准。

正式评审材料将两版静图和对应转镜逐景随机分配到 X、Y 列，图板固定保留实机和原版两列。每景一张图板，每格 640 × 360，转镜每版两秒，每秒四帧，合计 24 段、192 帧。评审前未提供版本对应关系与历史分数。保留所有分项与文字理由。两版在本轮重评，不能与上一轮不同评审直接相减。四处沿用的步行视角单独列示，不纳入固定场景评分。

| 机位对照 | R106 | R107 | 分差 | R107 匿名列 | 评审首项建议 |
| --- | --- | --- | --- | --- | --- |
| [A 河谷](../../artifacts/visual-regression/audit-board107/A.webp) | 69.90 | 70.53 | +0.63 | X | 保留落水扩散的波纹，压低最亮的白线并加深圆木桥下阴影。 |
| [B 庭院](../../artifacts/visual-regression/audit-board107/B.webp) | 61.66 | 61.66 | +0.00 | Y | 为小径补边石和草缝，让门灯照亮台阶与路口。 |
| [C 密林](../../artifacts/visual-regression/audit-board107/C.webp) | 62.89 | 62.89 | +0.00 | X | 打破金树同心分层，在冠缘增加伸出的叶簇与透光缝隙。 |
| [D 海岸](../../artifacts/visual-regression/audit-board107/D.webp) | 68.41 | 68.41 | +0.00 | Y | 加强浅水海床与湿沙的透视层次，给码头补木板、护柱和水线反光。 |
| [E 阶地住宅](../../artifacts/visual-regression/audit-board107/E.webp) | 66.03 | 66.03 | +0.00 | Y | 加厚草皮边缘，衔接台阶与上层铺砖，减淡岸边黑线。 |
| [F 大型街区](../../artifacts/visual-regression/audit-board107/F.webp) | 67.91 | 68.06 | +0.15 | Y | 改善树根和大枝的形体，补充水下石子与岸缘投影。 |
| [G 果园步道](../../artifacts/visual-regression/audit-board107/G.webp) | 63.26 | 63.26 | +0.00 | X | 为果实增加枝梗、遮挡和接触阴影，树底补分叉根系。 |
| [H 池畔聚落](../../artifacts/visual-regression/audit-board107/H.webp) | 67.92 | 68.76 | +0.84 | Y | 让波纹外缘逐渐淡化和断开，减少池底均匀分布的亮线。 |
| [I 林间营地](../../artifacts/visual-regression/audit-board107/I.webp) | 67.86 | 68.37 | +0.51 | Y | 让营火明暗和形状随时间变化，柔化土路拐角并增加草边。 |
| [J 花市广场](../../artifacts/visual-regression/audit-board107/J.webp) | 64.76 | 64.76 | +0.00 | Y | 先弱化石路重复纹理，补草边过渡和摊内暖光。 |
| [K 溪谷栈桥](../../artifacts/visual-regression/audit-board107/K.webp) | 70.52 | 70.88 | +0.36 | Y | 保留水帘明暗变化，柔化落水处的白色条纹，打散阶梯形河岸。 |
| [L 海滨花街](../../artifacts/visual-regression/audit-board107/L.webp) | 67.09 | 67.09 | +0.00 | Y | 细化粉树外缘的单花和枝条，在码头下补水面倒影与波纹。 |

按九项指标加权，单项满分 10 分。每列分别排除不可见项，再以可见项的加权平均乘以 10，四舍五入到百分制小数点后两位。下表仅在两版均可见的场景内取分项平均。Classic 作为原始资产和构图基线，未参加匿名版本评分。

| 指标 | 权重 | 可见景数 | R106 | R107 |
| --- | --- | --- | --- | --- |
| 地形与草皮 | 15% | 12 | 6.78 | 6.78 |
| 植被与树木 | 20% | 12 | 6.47 | 6.47 |
| 水体与瀑布 | 15% | 12 | 6.17 | 6.28 |
| 建筑与物体 | 15% | 11 | 6.85 | 6.85 |
| 光照与阴影 | 15% | 12 | 6.97 | 6.97 |
| 色彩与材质 | 8% | 12 | 6.75 | 6.75 |
| 相机与空间 | 5% | 12 | 7.12 | 7.12 |
| 环境氛围 | 4% | 12 | 6.86 | 6.86 |
| 动态表现 | 3% | 12 | 5.93 | 6.08 |

五景的评审差异全部来自水体与动态。河谷中景，三级落水之间的明暗让流向更易辨认。池畔聚落的盲评分增加 0.84 分，溪谷栈桥增加 0.36 分，但另一位评审在这两处原尺寸近景都偏好 R106。池畔下层水帘前堆出了白色折线，栈桥中段的亮纹抢过水底细节。两项结果反映了远看流向和近看泡沫质感的不同需求。庭院门前的石草交界、密林金色树冠的同心层和果园枝梗遮挡仍然明显。花市铺装的原样保留是验收条件，本轮没有用新贴图去消除砖纹重复。

| 观察位置 | 遗留问题 | 下一步核验 |
| --- | --- | --- |
| H 近景下层瀑口，K 近景中段 | 白线相互平行，掩盖了绿水底纹 | 调低下游白线峰值，保留水帘纵向变化，复拍四帧与转镜 |
| C 玩家构图中央金树，G 果实下缘 | 金树轮廓同心，果实与枝条接触不清 | 先检查树种原顶点和法线，按分枝测试透光与接触阴影 |
| B 玩家构图门前，J 侧景铺装 | 石草接缝生硬，砖块重复 | 限于草侧调整边缘受光，原路面和九框像素不变 |
| K 侧景斜岸，E 近景台阶 | 岸边黑线和等距拐点可见 | 分离水深、岸缘遮挡和台阶接触三项，沿原岸线检查跨块连接 |


## 二、沿用四处步行机位

从 3D 自由视角将画心对准路面、桥面或近岸水面，从“标定”选择“从这里逛”。R107 使用与 R106 相同的[起始视角](../../scripts/rendering/trail-views95.json)，独立选择落脚点。对照使用 R106 已归档的实拍，另保留 R51 在同一落脚点回放的原版照片。

逐项核对三版的投影和视图矩阵、存档物件数、镜头方向、时钟及落脚方案。眼高为站立面上方 1.3 格。R107 的两种模式共八次退出相机记录均还原，两版 Classic 在四处机位与 R51 的 PNG 逐字节相同。两版高清的四处步行图也没有像素差。下表记录 R107 的三次选点查询，单位为毫秒，可能包含首次碰撞索引构建，不含绘制。像素差取 R106 和 R107 高清画面。

| 步行机位 | 眼位 x、y、z | 俯角 | Classic 三次 | 高清三次 | 变化像素 | 最大通道差 |
| --- | --- | --- | --- | --- | --- | --- |
| [C 密林](../../artifacts/visual-regression/audit-board107/C-trail.webp) | -23.24 / 1.38 / -19.72 | 6.40° | 68.40 / 4.60 / 1.60 | 2.90 / 1.80 / 1.20 | 0 | 0 |
| [D 海岸](../../artifacts/visual-regression/audit-board107/D-trail.webp) | -14.82 / 1.38 / 56.37 | 3.42° | 27.40 / 1.60 / 1.00 | 1.30 / 2.10 / 1.20 | 0 | 0 |
| [G 果园步道](../../artifacts/visual-regression/audit-board107/G-trail.webp) | -25.70 / 1.38 / -22.45 | 6.40° | 41.10 / 1.30 / 0.80 | 2.20 / 0.60 / 0.80 | 0 | 0 |
| [K 溪谷栈桥](../../artifacts/visual-regression/audit-board107/K-trail.webp) | -21.28 / 1.38 / -23.00 | 0.74° | 14.50 / 1.00 / 1.00 | 0.90 / 0.60 / 0.60 | 0 | 0 |

### 原尺寸补充观察

另一位独立评审查看八组原尺寸静帧。沿用阶地住宅、池畔聚落、溪谷栈桥近景，河谷中景，密林玩家构图，海岸与溪谷栈桥步行镜头。另保留庭院玩家构图，观察门前台阶和路口。八处均与 R106 的补充观察机位一致。每组含一张玩家参考和两版各自的高清画面。评审前分别打乱两版的顺序。这项观察只用于判断局部水体、光照与空间层次，不重算正式成绩。


| 机位 | X / Y | 偏好 | 理由 | 主要问题 |
| --- | --- | --- | --- | --- |
| 阶地住宅近景 | R106 / R107 | 持平 | 房顶明暗、石阶和右侧水面看不出明显差别。 | 远处草丛轮廓发碎，草地有明显的直线色差。 |
| 河谷中景 | R107 / R106 | R107 | 远看三级瀑布之间有明暗相间的水纹，水流方向更清楚。 | 几级水帘的形状和宽度过于规整，白沫略显重复。 |
| 池畔聚落近景 | R107 / R106 | R106 | 下层瀑布前的白色折线更少，水花与绿色河面衔接柔和，更接近参照。 | 下方水帘的竖纹偏糊，落点白沫挤成一团。 |
| 溪谷栈桥近景 | R106 / R107 | R106 | 中段河面能看清连贯的水底光纹，落水处的亮纹也更收敛。 | 最上层水面过于平滑，与下方河水的质感差异较大。 |
| 庭院玩家构图 | R107 / R106 | 持平 | 屋檐、门灯和石路的光影表现没有明显区别。 | 鹅卵石路边缘把石块直线截断，与草地衔接生硬。 |
| 密林玩家构图 | R106 / R107 | 持平 | 树冠受光、果实轮廓和林下投影看不出明显区别。 | 金色树冠分层过于整齐，多棵树轮廓雷同。 |
| 海岸步行 | R106 / R107 | 持平 | 近岸浪线、沙地明暗和石块质感看不出明显区别。 | 海面呈平直色带，岸边缺少细碎的泡沫和浅水光纹。 |
| 溪谷栈桥步行 | R106 / R107 | 持平 | 两侧树冠、桥面投影和桥下水纹看不出明显区别。 | 近景桥板纹理拉伸，栏杆表面过于光滑。 |

## 三、原始材质与存档

图鉴及原资产对照 17e7b239 与 R51。十二份公开测试存档有 170 种条目、7,224 个放置项，其中有 3,908 个道路格、3,316 个模型实例。核对加载、Classic、高清、恢复 Classic 的记录，规范化临时 UUID 后保留引用关系。未将私人蓝图纳入公开测试证据。

核对 325 组模型、56 组树木数据、169 组受光绑定和 15 批道路，包含材质和纹理引用、模型顶点及法线、涂装、道路 UV、物件摆放和恢复状态。R106 与 R107 各 32 张固定机位 Classic 合计 64 张与 R51 的 PNG 字节一致。复算还校验 R51 的原始像素、相机和旧版资产绑定的固定摘要，避免两版一起改动仍被判为一致。

首次运行原资产比对时，河谷的高清地形几何签名与 R106 不同。[从存档重建水平水面](../../scripts/rendering/audit-wake107.mts)，重算顶点位置、落水点和全部波纹属性，与拍摄时的 CPU 端顶点数组记录核对。十二景的 501 批、102,296 字节全部匹配，11 批有 798 个非零字节，分别是河谷 250、大型街区 158、池畔 128、营地 96、栈桥 166。其余七景均为零。该项未对显卡内的顶点缓冲做读回。

[属性校验](../../scripts/rendering/verify-wake-streams107.mjs)要求高清水平水面上的 aWake 为逐顶点归一化单字节，检查整批几何摘要、逐景分块清单和独立重建的波纹摘要。只从审计副本中去掉已核验的附加字段和对应变更说明，再按原有规则归一化临时编号。未修改原资产摘要。附加四项异常测试在重算几何摘要的前提下，分别改写波纹字节摘要、归一化开关、删掉波纹、破坏原流向，均被拒绝。

单项阴影试验中，密林、阶地住宅、池畔聚落和花市广场均提示高清少了一批地表 `5,4/land/1`。四份存档的第 80 到 95 列、第 64 到 79 行共 256 格地板分别位于连续山体下方。按零起点计入右侧及下侧相邻格后，每景 289 根山柱均没有角切，跨四个分块复算一层山顶三角形的水平投影，未覆盖面积为零。切回 Classic 后地表恢复。[批次校验](../../scripts/rendering/check-buried107.mjs)对照单项试验与本版的四阶段记录，检查埋藏格数、缺失清单、顶点属性、索引和绘制范围，复核首次投影检查时的几何摘要。复算按已固定的几何摘要检查归档，不重新生成山顶多边形。

逐格核对 283,920 格地形，14 批地表被完全遮盖，3 批为大型街区的底层补面。每个存档按原版和高清两组进行核对，24 组地块检查各拒绝两项异常。下表中的高清变化像素是逐景所有正式机位的总数。它反映画面差异，资产身份由上述记录和原始摘要单独检查。

| 场景 | 物件组 | 树木流 | 受光绑定 | 道路批次 | 高清变化像素 | 最大差值 |
| --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 15 | 5 | 9 | 1 | 88,357 | 141 |
| 庭院 | 15 | 3 | 10 | 1 | 0 | 0 |
| 密林 | 12 | 5 | 9 | 1 | 0 | 0 |
| 海岸 | 8 | 1 | 5 | 0 | 0 | 0 |
| 阶地住宅 | 16 | 0 | 13 | 1 | 0 | 0 |
| 大型街区 | 151 | 12 | 37 | 5 | 16,922 | 198 |
| 果园步道 | 15 | 6 | 11 | 1 | 0 | 0 |
| 池畔聚落 | 16 | 5 | 12 | 1 | 234,012 | 156 |
| 林间营地 | 16 | 3 | 12 | 1 | 47,341 | 173 |
| 花市广场 | 25 | 5 | 21 | 1 | 0 | 0 |
| 溪谷栈桥 | 16 | 5 | 13 | 1 | 147,959 | 142 |
| 海滨花街 | 20 | 6 | 17 | 1 | 0 | 0 |

### J 花市广场

三个机位各三个铺装检查框合计 99,274 个像素，R107 高清与 R106 高清相差 0 个。近景另取门面、柜台、招牌、花坛、横路和路口六框，每种模式检查 131,309 个位置。两套区域有重叠，不能直接相加。各框均检查零差异，整帧变化点单列。

| 模式 | 全帧变化点 | 门面 | 柜台 | 招牌 | 花坛 | 横路 | 路口 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| night | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| sunset | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| snow | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ungraded | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| hq | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

## 四、附加视角和水面动效

### 庭院与果园的 Play 视角

[原尺寸滑动对比](../../artifacts/PetitMaker-R107-lens.html) · [庭院门廊](../../artifacts/PetitMaker-R107-B.webp) · [果园人物尺度](../../artifacts/PetitMaker-R107-G.webp) · [果园双树间距](../../artifacts/PetitMaker-R107-G-wide.webp)

三张附加图板使用玩家参考原图和两版各自进入 Play 后的实拍，分别校验同一机位的相机矩阵与存档摘要。本轮三处的两版 Classic 图像逐字节相同，合并展示。两版高清的三对原图也逐字节相同。附加机位不参与盲评。

### 落水点和水帘

[跌水四帧原尺寸对照](../../artifacts/PetitMaker-R107-wake.png)展示池畔聚落和溪谷栈桥。每景用同一个近景镜头，按 2、2.25、2.5、2.75 秒各拍一张两版的完整档画面。只改动水的着色与运行时属性。落水点附近按水域连接关系计算距离，传播范围为 3.6 格，内陆水面每个顶点增加一个归一化字节。跨格时检查斜切岸线及水面高度，编辑后刷新相邻分块。在原水面上画断续泡沫和向外扩散的起伏，水帘上保留纵向水流。没有向存档添加物件、替换模型或覆盖地面材质。两个镜头的绘制调用和三角形数均未增加。

[计算程序](../../scripts/rendering/verify-wake107.mjs)在各框内逐像素取相邻两帧明度差的绝对值，再对三个时间间隔求平均。明度使用 0.2126 R + 0.7152 G + 0.0722 B，通道范围 0 到 255。每格依次列 R106 和 R107。数值增加表示水面变化更明显，不能据此判断流向、真实感或给盲评加分。

| 近景 | 上层水帘 | 上层落水池 | 下层水帘 | 下层落水池 |
| --- | ---: | ---: | ---: | ---: |
| H 池畔聚落 | 8.016 / 15.897 | 6.263 / 11.308 | 10.799 / 19.861 | 7.182 / 18.006 |
| K 溪谷栈桥 | 6.225 / 12.277 | 3.043 / 5.942 | 7.946 / 16.784 | 5.444 / 11.448 |

两景的岸边框及 H 上游框在四个时刻均无变化。**K 上游原检查框有变化**。横坐标 [595,713)、纵坐标 [27,78) 内分别有 682、670、661、681 个像素变化，最大通道差依次为 3、2、2、3。保留整个检查框，同时单列纵坐标从 41 开始的池面区域，该区域四帧均无变化。

[回投影检查](../../scripts/rendering/check-north107.mjs)显示，从南侧能透过上池看见第 22 行另一道朝北水帘的背面。为确认原因，从 R106 单独应用水面补丁，再仅把水帘着色还原到 R106。此时原上游框四帧差异都消失，下层落水池四帧仍与 R107 相同。合入阴影缓存后的 H、K 八张高清图与单独启用水面补丁时逐字节一致。这个实验定位了该机位的上游变化，不能保证所有蓝图的水域边界都没有问题。



### 同机位的整帧绘制量

从证据包 audit106 和 audit107 的逐帧记录中，对比 32 个高清机位的绘制调用、三角形、几何体和纹理数量。四项均相同的有 32 个机位，存在变化的有 0 个机位。整帧还包括地面和建筑。资源计数不能证明原资产身份，因此另行检查绑定。


### 树木间遮光

[遮光表校验](../../scripts/rendering/verify-grove97.mjs)逐一核对原模型顶点、变换摘要、采样器、绑定对象和已链接的着色器。通过独立的邻树配对算法复算每个字节，并校验 R92 保留的资产摘要。共 11 张表，1,096,128 字节，2,567 个方向通道非零。树木顶点共有 21 处绑定。


### 局部变化

下表沿用既有七个 400 × 200 像素观察窗，及[机位清单](../../scripts/rendering/details104.mjs)中的庭院玩家构图的门前石路和路口，左上角坐标为 (456, 286)。八处窗口均沿用 R106 机位与坐标。果园近景和花市侧景继续用于局部观察。明度按 RGB 三通道乘以 0.2126、0.7152、0.0722 求和。离线页的差异图从无损 PNG 取每 2 × 2 区域的最大通道差，WebP 只用作查看。

| 机位 | 变化点 | 通道差至少 8 | 最大通道差 | 明度均值变化 |
| --- | --- | --- | --- | --- |
| B-player | 0 | 0 | 0 | +0.000 |
| E-focus | 0 | 0 | 0 | +0.000 |
| A-medium | 0 | 0 | 0 | +0.000 |
| H-focus | 36371 | 16340 | 82 | -0.044 |
| K-focus | 15693 | 10422 | 123 | +0.537 |
| G-focus | 0 | 0 | 0 | +0.000 |
| C-player | 0 | 0 | 0 | +0.000 |
| J-side | 0 | 0 | 0 | +0.000 |

### 同机位画面统计

逐帧从无损 PNG 计算，结果 JSON 中的 metrics 包含 36 个机位、三版共 108 帧。每帧提供 RGB、明度、HSV 饱和度的 16 档直方图。下表只对正式机位求等权平均，同一格按 R106 / R107 排列。局部对比为水平和竖直两侧邻点的平均绝对明度差。边缘指横纵两侧差构成的向量长度至少 24。高频残差是中心与上下左右均值的绝对差。绿色占比指 G 同时高出 R、B 超过 8 的像素比例，无法直接换算植被覆盖。未按画面明暗推断实际阴影覆盖，也未对不同存档的玩家图套用像素相似度评分。

| 场景 | 平均明度 | 平均饱和度 % | 局部对比 | 边缘 % | 高频残差 | 绿色 % |
| --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 138.166 / 138.171 | 46.539 / 46.425 | 5.539 / 5.638 | 9.829 / 10.114 | 1.808 / 1.835 | 74.681 / 74.303 |
| 庭院 | 150.937 / 150.937 | 41.213 / 41.213 | 5.965 / 5.965 | 12.295 / 12.295 | 1.927 / 1.927 | 69.348 / 69.348 |
| 密林 | 125.013 / 125.013 | 47.323 / 47.323 | 7.214 / 7.214 | 12.932 / 12.932 | 2.516 / 2.516 | 55.829 / 55.829 |
| 海岸 | 161.812 / 161.812 | 42.032 / 42.032 | 4.195 / 4.195 | 6.329 / 6.329 | 1.332 / 1.332 | 43.687 / 43.687 |
| 阶地住宅 | 146.949 / 146.949 | 40.027 / 40.027 | 4.868 / 4.868 | 8.841 / 8.841 | 1.654 / 1.654 | 63.983 / 63.983 |
| 大型街区 | 140.939 / 140.944 | 47.377 / 47.373 | 6.362 / 6.375 | 12.252 / 12.295 | 2.238 / 2.242 | 52.089 / 52.068 |
| 果园步道 | 114.002 / 114.002 | 46.976 / 46.976 | 5.734 / 5.734 | 9.111 / 9.111 | 1.933 / 1.933 | 66.872 / 66.872 |
| 池畔聚落 | 138.522 / 138.536 | 44.304 / 44.111 | 5.517 / 5.616 | 9.692 / 9.900 | 1.766 / 1.785 | 72.814 / 72.493 |
| 林间营地 | 128.311 / 128.323 | 47.299 / 47.267 | 5.580 / 5.616 | 9.326 / 9.427 | 1.945 / 1.958 | 72.219 / 72.025 |
| 花市广场 | 145.953 / 145.953 | 38.272 / 38.272 | 8.557 / 8.557 | 18.372 / 18.372 | 2.717 / 2.717 | 47.844 / 47.844 |
| 溪谷栈桥 | 137.944 / 137.909 | 44.682 / 44.589 | 5.642 / 5.744 | 9.802 / 10.118 | 1.921 / 1.946 | 67.209 / 66.920 |
| 海滨花街 | 152.390 / 152.390 | 38.119 / 38.119 | 6.463 / 6.463 | 12.515 / 12.515 | 2.133 / 2.133 | 44.457 / 44.457 |

## 五、完整档性能

Chromium 的 ANGLE Vulkan SwiftShader 软件光栅化，1280 × 720，时钟固定为 2 秒，完整档，Ultra 关闭。渲染后同步读回一个像素，单位为毫秒，越短越好。Classic 为上版恢复原版后采样，并与 R51 对照。读回等待包含队列与驱动成本，不能代表实体显卡帧率。

### 阴影缓存单项试验

基于 R106 的独立补丁 `patches/sun.patch` 改变阴影深度值的存储顺序。相邻缓存行共享两段深度，着色器读取三列就能得到原来的九个比较值。保留原始分辨率、采样位置和权重。首帧和不支持的设备继续用原来的九次直接读取。2048 × 2048 阴影贴图的派生缓存为 2051 × 1025 个 RGBA32F 纹素，每渲染器的派生存储从约 16.06 MiB 增至 32.08 MiB。

[核验程序](../../scripts/rendering/verify-columns107.mjs)检查密林、阶地住宅、池畔聚落、花市广场的着色器、绑定、缓存复用、重烘与释放。逐场检查 8,409,100 个分量及 4,200,448 次重叠，四景最大偏差均为 2⁻²⁵。两种模式共八帧 PNG 与 R106 逐字节一致。独立试验的性能数据未计入下方正式计时，补丁 SHA-256 为 `54ff763ba8b01696b8fdb075cf56429ccf4054e9f3b7b181dc2ff807bb5624cd`。

首批按密林、阶地、池畔顺序采集。第二批倒序，并交换两端的浏览器启动顺序和每景首对的绘制顺序。每批每景八对高清和八次 Classic，共 144 次。首批三景的中位耗时之和下降 4.03%，换序后下降 1.96%。下表的合并耗时是两版各取 16 次的中位数，单位为毫秒。末列先逐对计算比例再取中位数。

| 场景 | 首批变化 | 换序变化 | R106 | 三列候选 | 合并变化 | 更快对数 | 逐对中位变化 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| C 密林 | −3.90% | −1.69% | 2,833.25 | 2,750.85 | −2.91% | 11/16 | −3.94% |
| E 阶地住宅 | −3.32% | −4.81% | 1,542.35 | 1,495.65 | −3.03% | 11/16 | −3.02% |
| H 池畔聚落 | −5.16% | +0.79% | 1,329.65 | 1,300.80 | −2.17% | 11/16 | −3.20% |

密林和阶地住宅的两批样本中，逐次去掉任意一对后，中位耗时仍然下降。池畔换序后范围为 −1.44% 至 +3.11%，无法确认该景稳定获益。

#### 重新计算阴影后的十帧

单独对已经稳定的场景调用编辑器的 recastShadows，确认缓存失效，随后连续绘制十帧并逐帧同步读回。首帧使用原深度图，第二帧建立派生缓存，后八帧复用缓存。最后一帧与重建前的整帧 PNG 一致。每景每版只运行一次，共 40 帧。时间单位为毫秒。

| 机位 | R106 首帧 | 候选首帧 | R106 第二帧 | 候选第二帧 | R106 十帧 | 候选十帧 | 十帧合计变化 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| C 密林 | 3,150.1 | 3,402.4 | 2,716.4 | 2,646.8 | 27,486.1 | 26,448.3 | −3.78% |
| E 阶地住宅 | 1,470.2 | 1,496.3 | 1,361.3 | 1,359.9 | 14,060.0 | 13,569.4 | −3.49% |

两景的首帧都较慢，首帧仍未启用派生缓存，单次结果无法确定原因。基于同画面计时和两景十帧合计下降，本轮合入三列方案，保留纹理尺寸和附件不支持时的原采样路径。约 16 MiB 的额外占用是按附件尺寸计算，未测实体设备显存峰值。频繁编辑、显存紧张和不同显卡的表现仍需另测。



### R107 与 R106 交替采样

每景停稳后采八对高清，再采八次 Classic，首轮共 288 个计时。第二轮交换浏览器启动顺序和每景首对的测量次序。换序首批为大型街区、密林、海岸与果园，共 96 次。另八景也预先安排复测，共 192 次，全部正式计时共 576 次。首轮十二景的中位耗时之和变化 -1.22%，96 对中有 57 对更快。换序复测十二景变化 -1.95%，96 对中有 58 对更快。

上述四景首轮与换序的中位耗时之和变化分别为 -0.97% 和 -2.65%。另八景变化为 -1.39% 和 -1.51%。后八景使用独立进程复测，结果见 followup。合并的复测数据见 allReverse。

首测 Classic、R106、R107 的场景中位耗时之和分别为 11,686.20、18,790.40、18,561.80 毫秒。十二景换序复测分别为 13,024.00、20,536.50、20,136.50 毫秒。首测中位耗时下降的有 庭院、密林、海岸、阶地住宅、大型街区、果园步道、池畔聚落、林间营地、花市广场、海滨花街。增加的有 河谷、溪谷栈桥。“去一对范围”逐一去掉一对再重算变化率。若范围不跨零，表示这批数据的变化方向对单个样本不敏感，不能排除跨批次调度波动。

| 场景 | Classic | R106 | R107 | 变化 | 更快对数 | 去一对范围 | 复测 R106 | 复测 R107 | 复测变化 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A 河谷 | 756.30 | 1,407.80 | 1,415.70 | +0.56% | 2/8 | -1.29% 至 +2.48% | 1,434.40 | 1,280.90 | -10.70% |
| B 庭院 | 483.85 | 939.70 | 916.25 | -2.50% | 6/8 | -4.19% 至 -0.75% | 1,014.50 | 1,039.25 | +2.44% |
| C 密林 | 1,704.75 | 2,722.20 | 2,705.45 | -0.62% | 4/8 | -1.28% 至 +0.05% | 2,780.55 | 2,632.10 | -5.34% |
| D 海岸 | 453.75 | 951.30 | 949.25 | -0.22% | 3/8 | -1.26% 至 +0.83% | 957.85 | 943.90 | -1.46% |
| E 阶地住宅 | 660.80 | 1,492.40 | 1,482.70 | -0.65% | 4/8 | -1.13% 至 -0.17% | 1,476.45 | 1,434.65 | -2.83% |
| F 大型街区 | 2,193.30 | 2,119.00 | 2,113.60 | -0.25% | 4/8 | -0.90% 至 +0.40% | 2,093.35 | 2,090.35 | -0.14% |
| G 果园步道 | 1,162.25 | 1,891.00 | 1,841.00 | -2.64% | 7/8 | -2.65% 至 -2.63% | 2,083.00 | 2,039.05 | -2.11% |
| H 池畔聚落 | 662.85 | 1,327.65 | 1,277.25 | -3.80% | 5/8 | -11.22% 至 +4.47% | 1,458.80 | 1,402.00 | -3.89% |
| I 林间营地 | 833.95 | 1,525.80 | 1,467.10 | -3.85% | 7/8 | -4.32% 至 -3.38% | 1,955.40 | 2,049.85 | +4.83% |
| J 花市广场 | 752.75 | 1,370.50 | 1,356.00 | -1.06% | 5/8 | -2.70% 至 +0.60% | 1,607.35 | 1,661.80 | +3.39% |
| K 溪谷栈桥 | 1,245.20 | 1,564.05 | 1,582.65 | +1.19% | 4/8 | +0.49% 至 +1.89% | 1,920.85 | 1,892.40 | -1.48% |
| L 海滨花街 | 776.45 | 1,479.00 | 1,454.85 | -1.63% | 6/8 | -3.43% 至 +0.18% | 1,754.00 | 1,670.25 | -4.77% |

按变化率保留两位小数判断方向。全部十二景中，两次均快的有 F 大型街区、C 密林、D 海岸、G 果园步道、E 阶地住宅、L 海滨花街、H 池畔聚落。两次均慢的有 无。结果方向改变或至少一次持平的有 河谷、林间营地、庭院、花市广场、溪谷栈桥。

### 两批合并的完整档耗时

各景合并两批后，十二景中位耗时之和从 19,518.95 ms 到 19,001.55 ms，变化 -2.65%，R107 在 115/192 对中更快。每景各版均取 16 次耗时的中位数，先计算变化率再四舍五入。计时单位为毫秒。

两批中位耗时均下降的场景为密林、海岸、阶地住宅、大型街区、果园步道、池畔聚落、海滨花街。两批均上升的场景为无。其余场景的方向不稳定。

| 场景 | Classic | R106 | R107 | 变化 | 更快 |
| --- | ---: | ---: | ---: | ---: | ---: |
| A 河谷 | 743.2 | 1,421.5 | 1,388.5 | -2.33% | 7/16 |
| B 庭院 | 510.8 | 984.5 | 965.9 | -1.89% | 10/16 |
| C 密林 | 1,667.5 | 2,737.2 | 2,665.8 | -2.61% | 11/16 |
| D 海岸 | 462.6 | 955.1 | 946.0 | -0.95% | 9/16 |
| E 阶地住宅 | 709.0 | 1,481.8 | 1,457.6 | -1.63% | 9/16 |
| F 大型街区 | 2,090.1 | 2,108.4 | 2,104.6 | -0.18% | 9/16 |
| G 果园步道 | 1,231.5 | 1,925.2 | 1,865.7 | -3.09% | 12/16 |
| H 池畔聚落 | 801.2 | 1,412.7 | 1,337.9 | -5.29% | 12/16 |
| I 林间营地 | 1,135.8 | 1,758.6 | 1,564.8 | -11.03% | 10/16 |
| J 花市广场 | 854.1 | 1,469.0 | 1,497.0 | +1.91% | 8/16 |
| K 溪谷栈桥 | 1,170.2 | 1,680.5 | 1,670.3 | -0.61% | 6/16 |
| L 海滨花街 | 875.2 | 1,584.6 | 1,537.5 | -2.97% | 12/16 |
营地的合并值下降 11.03%，两批分别是 −3.85% 和 +4.83%，逐对变化的中位数为 −3.51%。两批的基准速度不同，混合样本中位数的比值不能当作稳定收益。河谷换序后 R107 的单次耗时从约 1,258 到 2,491 ms，保留所有样本。花市合并后慢 1.91%，16 对各胜一半，逐对变化中位数为 +0.27%。栈桥合并值小幅下降，但只有 6 对更快，逐对中位数为 +0.68%。这两景仍有回退风险。

### 与 R32 同机交替实测

[四景历史基线对照](../../artifacts/PetitMaker-R107-history.webp)

两版均固定同一份存档、相机与时钟，晴天中景 1280 × 720。每景六对，合计 48 次。R107 相对 R32 的四景中位耗时之和变化 -10.52%，16/24 对更快。表中耗时单位为毫秒，负变化表示更快。此结论只覆盖这四个机位与本机的软件渲染。

| 场景 | R32 | R107 | 变化 | 更快 | 逐对中位变化 | 去一对范围 | 绘制次数 | 三角形 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| E 阶地住宅 | 2,246.15 | 2,012.05 | -10.42% | 5/6 | -17.03% | -13.09% 至 -7.73% | 79 / 65 | 146,597 / 95,179 |
| F 大型街区 | 3,902.15 | 2,560.90 | -34.37% | 6/6 | -32.88% | -37.64% 至 -30.91% | 279 / 157 | 2,181,441 / 327,794 |
| C 密林 | 3,274.00 | 4,009.10 | +22.45% | 0/6 | +29.79% | +12.31% 至 +34.50% | 64 / 52 | 444,483 / 321,679 |
| D 海岸 | 1,475.05 | 1,169.20 | -20.73% | 5/6 | -16.23% | -22.13% 至 -19.23% | 45 / 36 | 84,600 / 48,933 |

绘制次数与三角形各按 R32 / R107 排列。R32 海岸使用替代苔石模型，R107 保留存档原模型。另三景两端的替换记录均为空。旧版没有 remodel 开关，日照和天空填充参数也不同。两端地图和镜头一致，几何与受光工作量不同。所有 R107 对照帧均与正式高清中景 PNG 逐字节相同。


### 每对内的耗时变化

另外按每对中的先后顺序分开检查，降低批内运行时长漂移对判断的影响。每对先用 R107 耗时除以该对 R106 耗时，再减一并转为百分数。合并两批后按 R107 先画和后画各取八对，报告各自中位数，并列出全部十六对中位数与获胜对数。此表与十二景两版各自取中位数再相除的口径不同。两组同向也无法排除系统负载波动。

| 场景 | R107 先画 | R107 后画 | 十六对中位变化 | 更快对数 |
| --- | --- | --- | --- | --- |
| A 河谷 | +0.17% | +1.39% | +1.39% | 7/16 |
| B 庭院 | -1.74% | -2.34% | -1.88% | 10/16 |
| C 密林 | -1.85% | -1.28% | -1.85% | 11/16 |
| D 海岸 | +4.50% | -1.20% | -0.83% | 9/16 |
| E 阶地住宅 | +0.13% | -2.30% | -0.50% | 9/16 |
| F 大型街区 | -0.04% | -1.16% | -0.66% | 9/16 |
| G 果园步道 | -2.92% | -2.23% | -2.23% | 12/16 |
| H 池畔聚落 | -3.93% | -1.32% | -2.98% | 12/16 |
| I 林间营地 | -3.80% | +1.67% | -3.51% | 10/16 |
| J 花市广场 | -5.39% | +4.72% | +0.27% | 8/16 |
| K 溪谷栈桥 | +0.25% | +1.00% | +0.68% | 6/16 |
| L 海滨花街 | -2.67% | -5.48% | -3.68% | 12/16 |

### 分解首测的平均时间

提交阶段可能因驱动阻塞而延长，不能当成纯 JavaScript 耗时。时间单位均为毫秒。

| 场景 | R106 提交 | R107 提交 | R106 等待读回 | R107 等待读回 |
| --- | --- | --- | --- | --- |
| 河谷 | 4.56 | 8.40 | 1,392.69 | 1,451.89 |
| 庭院 | 3.55 | 5.41 | 954.50 | 914.95 |
| 密林 | 4.74 | 4.12 | 2,712.41 | 2,699.15 |
| 海岸 | 2.83 | 3.60 | 945.06 | 972.76 |
| 阶地住宅 | 5.86 | 8.85 | 1,478.62 | 1,557.09 |
| 大型街区 | 12.47 | 12.39 | 2,110.24 | 2,135.38 |
| 果园步道 | 5.11 | 5.17 | 1,884.04 | 1,872.15 |
| 池畔聚落 | 6.66 | 7.00 | 1,431.76 | 1,476.09 |
| 林间营地 | 8.69 | 5.80 | 1,531.93 | 1,461.21 |
| 花市广场 | 5.84 | 6.93 | 1,378.46 | 1,361.96 |
| 溪谷栈桥 | 4.60 | 6.06 | 1,576.51 | 1,581.45 |
| 海滨花街 | 5.00 | 4.58 | 1,484.31 | 1,446.64 |

### R107 尾部时间和资源

每组只有八次采样，最近秩的 P95 和 P99 均为该组最大值。吞吐为 1000 除以同步读回的平均毫秒数。加载和切换为单次观察，未隔离初次着色器编译。资源列为 Three.js 计数，不代表显存字节。未在真实显卡、手机或频繁编辑过程中测试。

| 场景 | 均值 ms | P95/P99 ms | 读回帧/秒 | 绘制调用 | 三角形 | 几何体 | 纹理 | 加载 ms | 切换 ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 1,460.29 | 1,783.80 | 0.68 | 71 | 126011 | 160 | 13 | 9224 | 272 |
| 庭院 | 920.36 | 973.10 | 1.09 | 55 | 72381 | 164 | 12 | 10882 | 6 |
| 密林 | 2,703.27 | 2,857.60 | 0.37 | 52 | 321679 | 161 | 12 | 31368 | 11 |
| 海岸 | 976.36 | 1,087.40 | 1.02 | 36 | 48933 | 126 | 11 | 6584 | 33 |
| 阶地住宅 | 1,565.94 | 1,889.60 | 0.64 | 65 | 95179 | 146 | 10 | 13154 | 13 |
| 大型街区 | 2,147.76 | 2,271.80 | 0.47 | 157 | 327794 | 371 | 15 | 39603 | 8 |
| 果园步道 | 1,877.32 | 2,185.70 | 0.53 | 54 | 139425 | 136 | 12 | 12731 | 7 |
| 池畔聚落 | 1,483.09 | 2,453.90 | 0.67 | 69 | 98186 | 153 | 12 | 15638 | 25 |
| 林间营地 | 1,467.01 | 1,515.50 | 0.68 | 80 | 119210 | 160 | 12 | 12454 | 11 |
| 花市广场 | 1,368.89 | 1,502.20 | 0.73 | 67 | 125445 | 147 | 12 | 10025 | 28 |
| 溪谷栈桥 | 1,587.51 | 1,665.00 | 0.63 | 82 | 147987 | 192 | 12 | 15370 | 9 |
| 海滨花街 | 1,451.21 | 1,501.80 | 0.69 | 49 | 100288 | 169 | 12 | 12776 | 20 |

## 六、工程验证与复现

固定帧与计时使用下列提交。拍摄脚本从编辑器工作树读取提交号。验证和归档脚本使用 c7cb78855d37c8695dcac36d7ab1c3494e8d92c6。多智能体并行开展单项试验、证据整理和独立评审。另用本轮脚本复算 R106，结果 JSON 与已发布版本逐字节一致。增量包的基底与跨版本往返测试通过，十种异常输入均被拒绝。

| 用途 | 提交 |
| --- | --- |
| R51 Classic | e2a582f64681765fe6d34721b9de4ef37b0a43ae |
| R95 步行参考脚本 | bf787bf4d88289d8a371f60094aa9524104a827f |
| R32 历史对照 | c01fcff4de2ded228a35bcd7c82b1e838f383f8e |
| R106 对照 | 65ec5088b0d6633f06865c7b2df732f9ad9ef78b |
| R106 评审脚本 | 2078fb1b087cabf93ad7a118fa8570609729ba4d |
| 三列阴影读取试验 | b5e73cf47f6dc34af5b41090c4a6a219c4606f6f |
| 仅水面试验 | 32ead89d89c2ad83059aeb08326547c5879331aa |
| 撤回水帘改动的试验 | 2b89b7a8d5084c11d2fa6373f4bc0b594ee65927 |
| R107 渲染版本 | b50bfb0b4511160308c1f7abbfb28e36df0bdffe |

75 个测试文件中 516 项通过。类型检查、改动的 src 文件 ESLint 和生产构建通过。构建仍提示部分压缩后代码块超过 500 kB。评审页在 1350 × 880 和 375 × 770 两种视口下各验证 36 个机位、24 组滑动对比。同步转镜为 1920 × 1080，共 54 秒、216 帧。生产界面检查覆盖 22 个预设，按 Classic、HQ、Ultra、Classic 的顺序切换，四次都检查正面细节、步行入口和街景退出恢复。编辑器中的庭院和果园分别前进约 1.2 格和 1.2 格，退出相机误差为零。另有 25 种异常注入全部被拒绝，包括改动树种原顶点、种植矩阵、遮光表尺寸、像素、采样方式、片元程序和额外绑定。

### 恢复证据与复算

将 [R92 基底](../../artifacts/PetitMaker-R92-data.zip)、[R93 增量](../../artifacts/PetitMaker-R93-delta.zip)、[R94 增量](../../artifacts/PetitMaker-R94-delta.zip)、[R95 增量](../../artifacts/PetitMaker-R95-delta.zip)、[R96 增量](../../artifacts/PetitMaker-R96-delta.zip)、[R97 增量](../../artifacts/PetitMaker-R97-delta.zip)、[R98 增量](../../artifacts/PetitMaker-R98-delta.zip)、[R99 增量](../../artifacts/PetitMaker-R99-delta.zip)、[R100 增量](../../artifacts/PetitMaker-R100-delta.zip)、[R101 增量](../../artifacts/PetitMaker-R101-delta.zip)、[R102 增量](../../artifacts/PetitMaker-R102-delta.zip)、[R103 增量](../../artifacts/PetitMaker-R103-delta.zip)、[R104 增量](../../artifacts/PetitMaker-R104-delta.zip)、[R105 增量](../../artifacts/PetitMaker-R105-delta.zip)、[R106 增量](../../artifacts/PetitMaker-R106-delta.zip)、[R107 增量](../../artifacts/PetitMaker-R107-delta.zip) 和[结果 JSON](../../artifacts/PetitMaker-R107-results.json)放入仓库的 artifacts 目录。以下 Bash 代码段在同一个 shell 中按顺序执行，从包含本报告的仓库根目录开始。使用 Python 3、Node 24、项目依赖和支持硬链接的临时目录。复算只依赖归档和脚本，无需启动编辑器或重新评分。

归档有 897 个路径、659 份不同内容，其中 297 份复用旧包。复算结果与原 JSON 逐字节一致。重新生成 12 张图板及盲评材料，核对 24 段转镜摘要、四张步行图板和原尺寸补充观察的 24 张输入图片。附加的三个机位各含两版 Classic 和高清原图及相机记录。P7 和 P10 的原尺寸参考另存在 lens/refs 目录中，供附加图板复算。

~~~bash
set -eu
repo=$PWD
s="$repo/scripts/rendering"
a="$repo/artifacts"
base="$a/PetitMaker-R92-data.zip"
delta="$a/PetitMaker-R107-delta.zip"
previous=()
for n in {93..106}; do
  previous+=(--previous "$a/PetitMaker-R$n-delta.zip")
done
work=$(mktemp -d)
evidence="$work/evidence"
export REVIEW_ROOT="$evidence" SCENES="$evidence/twelve"
python3 "$s/check-review-delta.py"
python3 "$s/review-delta.py" verify "$base" "$delta" "${previous[@]}"
python3 "$s/review-delta.py" restore "$base" "$delta" "$evidence" "${previous[@]}"
node "$s/challenge-originals.mjs" "$evidence" 107
# Use the R107 source tree for this CPU reconstruction.
node_modules/.bin/vite-node scripts/rendering/audit-wake107.mts "$evidence" "$evidence/twelve" >"$work/wake-cpu.json"
echo "322c37d491ea1722decb518927c8bd5ded70533b2b4f4593cd53099696f333c5  $work/wake-cpu.json" | sha256sum -c -
node "$s/verify-round107.mjs" "$evidence" >"$work/recompute.json"
cmp "$work/recompute.json" "$a/PetitMaker-R107-results.json"
for k in B G G-wide; do
  node "$s/lens102/check-pair.mjs" "$evidence/lens/"{106,107}"-$k-"{classic,hq}
  node "$s/lens102/board.mjs" "$k" 106 107 "$evidence/lens" "$evidence/lens/refs" "$work/$k.webp"
done
for k in C E H J; do
  cmp "$evidence/audit106/$k-medium-hq.png" "$evidence/isolated/check/$k-medium-hq.png"
done
node "$s/verify-history102.mjs" "$evidence" "b50bfb0b4511160308c1f7abbfb28e36df0bdffe" EFCD 107 >"$work/history.json"
python3 -B - "$work" <<'PYDATA'
import json, sys
from pathlib import Path
folder = Path(sys.argv[1])
result = json.loads((folder / "recompute.json").read_text())
assert result["history"] == json.loads((folder / "history.json").read_text())
PYDATA
mkdir "$work/artifacts"
(cd "$work" && node "$s/audit-lighting90.mjs" 107)
~~~

庭院和果园的附加观察窗的统计另外使用 NumPy 和 Pillow。以下命令仅在临时目录中链接归档内的全尺寸玩家参考。

~~~bash
mkdir -p "$work/stats/artifacts"
ln -s "$evidence/lens/refs" "$work/stats/artifacts/visual-regression"
OPENBLAS_NUM_THREADS=1 python3 -B "$s/lens102/lens_stats.py" "$work/stats" "$evidence/lens" 106 107 >"$work/play.json"
~~~

### 重建图板、盲评材料、视频与交互页

在新目录中重建，保留最初的证据。参考列使用归档的 640 × 360 单格。盲评图板的字节摘要依赖字体与图像库，本轮使用 Noto Sans CJK SC。视频需要 ffmpeg 和 ffprobe，交互检查需要 Playwright 与 Chromium。交互页支持四图、两种滑动对照、像素差定位和同步放大。

~~~bash
set -eu
rebuilt="$work/rebuilt"
mkdir "$rebuilt"
for name in audit51 audit106 audit107 audit-pairs107 audit-pairs107-reverse history107 players extra-refs ratings twelve lens; do
  ln -s "$evidence/$name" "$rebuilt/$name"
done
for name in order blind-hashes native-order; do
  ln -s "$evidence/$name.json" "$rebuilt/$name.json"
done
mkdir -p "$rebuilt/trials107/probes/lens"
for n in 51 106 107; do
  ln -s "$evidence/trials107/probes/lens/$n" "$rebuilt/trials107/probes/lens/$n"
done
export REVIEW_ROOT="$rebuilt"
node "$s/audit-board.mjs" 107
node "$s/wake-board107.mjs" "$evidence" "$work/wake.png"
cmp "$work/wake.png" "$a/PetitMaker-R107-wake.png"
node "$s/audit-board.mjs" 107 CDGK --close
for k in {A..L}; do
  cmp "$rebuilt/audit-board107/$k.json" "$evidence/audit-board107/$k.json"
done
CHECK_BLIND_HASHES=1 node "$s/blind-review.mjs" "$rebuilt" 107 "$work/blind" "$rebuilt/order.json"
node "$s/review95.mjs" --round=107 "$rebuilt" "$work/recompute.json" "$work/site"
node "$s/check-review95.mjs" --round=107 "$work/site/PetitMaker-R107-review.html"
node "$s/native-pairs107.mjs" "$rebuilt" "$work/native"
node "$s/lens-compare.mjs" "$evidence" 107 "$work/lens.html"
node "$s/check-lens-compare.mjs" "$work/lens.html" 107
node "$s/history-board102.mjs" "$rebuilt" "b50bfb0b4511160308c1f7abbfb28e36df0bdffe" "$work/history.webp" 107
node "$s/audit-reel.mjs" 107 ABCDEFGHIJKL "$work/reel.mp4"
~~~

### 从归档重新整理公开证据

这一步可选。从还原目录按清单选取固定帧、原始计时、额外机位、补丁和遮光记录，再从重建图板提取玩家参考单格。ZIP 时间戳可能不同，以下核对归档成员的内容。

~~~bash
set -eu
python3 -B "$s/stage-round107.py" "$evidence" "$work/public"
node "$s/stage-reference107.mjs" "$rebuilt" "$work/public"
diff -qr "$evidence" "$work/public"
python3 "$s/review-delta.py" pack "$base" "$work/new-delta.zip" "$work/public" "${previous[@]}"
~~~

### 再次拍摄和正式计时

复拍需要两个已安装依赖的独立工作树。将绝对路径变量 prev 和 next 分别指向 65ec5088 和 b50bfb0b。在两个终端依次运行 npm run dev -- --host 127.0.0.1 --strictPort --port 5370 和 npm run dev -- --host 127.0.0.1 --strictPort --port 5371。拍摄脚本使用包含本报告的版本。历史对照另从渲染工作树读取固定摘要的 capture.mjs。复拍会产生新的计时与评审顺序，不能与归档原件混用。计时期间停下其他渲染、构建和测试。

~~~bash
set -eu
test "$(git -C "$prev" rev-parse HEAD)" = 65ec5088b0d6633f06865c7b2df732f9ad9ef78b
test "$(git -C "$next" rev-parse HEAD)" = b50bfb0b4511160308c1f7abbfb28e36df0bdffe
out="$work/recapture"
mkdir -p "$out/twelve"
for name in players extra-refs audit51 audit106; do
  ln -s "$evidence/$name" "$out/$name"
done
cp "$evidence"/twelve/?.json "$out/twelve/"
cp "$s/twelve-views.json" "$out/twelve/views.json"
export REVIEW_ROOT="$out" SCENES="$out/twelve"
export PREVIOUS_URL=http://127.0.0.1:5370 EDITOR_URL=http://127.0.0.1:5371
export NODE_DISABLE_COMPILE_CACHE=1 WIDTH=1280 HEIGHT=720 QUALITY=full WARM_SMALL=1 START_POSED=1 SAMPLES=1
t="$out/trials107"
mkdir -p "$t/source" "$t/probes/weather/107" "$t/probes/lens"
ln -s "$evidence/trials107/probes/weather/106" "$t/probes/weather/106"
for n in 51 106; do
  ln -s "$evidence/trials107/probes/lens/$n" "$t/probes/lens/$n"
done
cd "$next"
git diff --exit-code HEAD -- src public
git diff --exit-code 17e7b239 HEAD -- src/assets public src/config/catalog
node "$s/audit-saves.mjs" "$out/catalog"
for k in G C D K; do
  TRAIL_RENDERER_ROOT="$next" TRAIL_SOURCE="" STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_TRAIL=1 MODES=classic,hq TRAIL_VIEW_JSON="$(node -p "JSON.stringify(require('$s/trail-views95.json')['$k'])")" node "$s/capture.mjs" "$t/probes/lens/107" "$k" trail
done
node "$s/audit-board.mjs" 107 CDGK --close
mkdir -p "$out/lens"
for k in G B G-wide; do
  for mode in hq classic; do
    ln -s "$evidence/lens/106-$k-$mode" "$out/lens/106-$k-$mode"
    MODE="$mode" node "$s/lens102/capture.mjs" "$k" "$out/lens/107-$k-$mode"
  done
  node "$s/lens102/check-pair.mjs" "$out/lens/"{106,107}"-$k-"{classic,hq}
done
STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_SETTLE=1 MODES=classic,hq CHECK_ROADS=1 CHECK_LOD=1 MOVIE_VIEW=medium VIDEO_SECONDS=2 VIDEO_FPS=4 SWEEP=8 node "$s/capture.mjs" "$out/audit107" JBEFCGDKLHIA audit
node "$s/audit-board.mjs" 107
node "$s/audit-tree-geometry.mjs" --captures="$out/audit107" >"$out/trees.json"
STRICT_CATALOG=1 STRICT_NORMALS=1 MODES=classic,hq CHECK_SOURCE=1 node "$s/capture.mjs" "$out/first" EFBGACJKDLIH medium
cp "$out/first/"?-sources.json "$t/source/"
node "$s/audit-buried-batches.mjs" "$t/source"
node "$s/audit-local-terrain.mjs" "$t/source" >"$t/source/local.json"
node "$s/audit-margin-terrain.mjs" "$t/source" >"$t/source/margin.json"
STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_SETTLE=1 MODES=night,sunset,snow,ungraded,hq node "$s/capture.mjs" "$t/probes/weather/107" J focus
node "$s/audit-market-weather.mjs" "$t/probes/weather" 107
node "$s/blind-review.mjs" "$out" 107 "$out/blinded" "$out/order.json"
node "$s/native-pairs107.mjs" "$out" "$out/native"
node "$s/check-photo-walk.mjs"
TRAIL_UI=1 TRAIL_MAP=G TRAIL_VIEW_JSON="$(node -p "JSON.stringify(require('$s/trail-views95.json').G)")" node "$s/check-photo-walk.mjs"
CHECK_SETTLE=1 CHECK_ROADS=1 PAIRS=8 node "$s/audit-pairs.mjs" 107 "$prev" AFEGIBDJLKHC
CHECK_SETTLE=1 REVERSE_CLIENTS=1 PAIRS=8 node "$s/audit-pairs.mjs" 107 "$prev" FCDG
~~~

在相同端口重新启动两端服务后，按同一换序设置测余下八景。

~~~bash
cd "$next"
CHECK_SETTLE=1 REVERSE_CLIENTS=1 PAIRS=8 node "$s/audit-pairs.mjs" 107 "$prev" AEIBJLKH
~~~

### 复拍历史对照

正式计时结束后，在 5373 端口启动 R32 的干净工作树，绝对路径记为 OLD32。R107 保持使用 5371 端口。历史复测复用上面新拍的 R107 中景做校验，运行期间暂停其他渲染和构建。

~~~bash
set -eu
test "$(git -C "$OLD32" rev-parse HEAD)" = c01fcff4de2ded228a35bcd7c82b1e838f383f8e
node "$s/history-pairs102.mjs" "$out" "$OLD32" "$next" EFCD 107
node "$s/verify-history102.mjs" "$out" "b50bfb0b4511160308c1f7abbfb28e36df0bdffe" EFCD 107 >"$out/history.json"
~~~

### 单项试验复拍

另在 R106 和 R107 两份服务上复拍落点，复用 5370 与 5371 端口。该命令只写入新建的临时证据目录。

~~~bash
bash "$s/capture-wake107.sh" "$out" "$prev" "$next"
node "$s/wake-board107.mjs" "$out" "$work/live-wake.png"
~~~

保留 R106 的服务，停止 5371。在另一份 R106 干净工作树 trial 应用证据包内的 patches/sun.patch，在临时分支提交，在 5374 端口启动该工作树的 Vite 服务。使用试验工作树内的专用探针，另行检查三列读取。复拍提交号可能不同，归档校验固定使用原试验提交。

~~~bash
set -eu
cd "$trial"
test "$(git rev-parse HEAD^)" = 65ec5088b0d6633f06865c7b2df732f9ad9ef78b
git diff --quiet HEAD -- src
git show --format= HEAD | cmp "$evidence/patches/sun.patch" -
export REVIEW_ROOT="$work/isolated" EDITOR_URL=http://127.0.0.1:5374 SCENES="$evidence/twelve"
mkdir -p "$REVIEW_ROOT/check"
for k in 51 106; do ln -s "$evidence/audit$k" "$REVIEW_ROOT/audit$k"; done
selection=CEH
CHECK_SUN_COLUMNS107=1 CHECK_SOURCE=1 MODES=classic,hq CHECK_SETTLE=1 STRICT_CATALOG=1 STRICT_NORMALS=1 node scripts/rendering/capture.mjs "$REVIEW_ROOT/check" CEHJ medium
for k in C E H J; do
  cmp "$REVIEW_ROOT/audit106/$k-medium-hq.png" "$REVIEW_ROOT/check/$k-medium-hq.png"
done
ln -s "$REVIEW_ROOT/check" "$REVIEW_ROOT/audit107"
CHECK_SETTLE=1 PAIRS=8 node "$s/audit-pairs.mjs" 107 "$prev" "$selection"
CHECK_SETTLE=1 REVERSE_CLIENTS=1 PAIRS=8 node "$s/audit-pairs.mjs" 107 "$prev" HEC
(cd "$prev" && EDITOR_URL="$PREVIOUS_URL" RECAST_TEN=1 CHECK_SETTLE=1 MODES=hq node "$s/capture.mjs" "$REVIEW_ROOT/recast/106" CE medium)
RECAST_TEN=1 CHECK_SETTLE=1 MODES=hq node "$s/capture.mjs" "$REVIEW_ROOT/recast/107" EC medium
for n in 106 107; do
  for k in C E; do
    cmp "$REVIEW_ROOT/recast/$n/$k-medium-hq.png" "$evidence/audit106/$k-medium-hq.png"
  done
done
~~~

复查上游窗口时，另取一份以 65ec5088 为起点的工作树 control，依次应用 patches/wake.patch 和 patches/curtain-off.patch，各自提交。第二份补丁只还原水帘着色。停止阴影试验服务，在 5371 上启动 control 的 Vite 服务。下面的命令复拍 K 的四个时刻。原始数据留在归档的 curtain-off 目录，复算入口为 verify-round107.mjs。

~~~bash
cd "$control"
test "$(git rev-parse HEAD^^)" = 65ec5088b0d6633f06865c7b2df732f9ad9ef78b
git show --format= HEAD^ | cmp "$evidence/patches/wake.patch" -
git show --format= HEAD | cmp "$evidence/patches/curtain-off.patch" -
git diff --exit-code HEAD -- src public
EDITOR_URL=http://127.0.0.1:5371 SAMPLE_MOTION=2,2.25,2.5,2.75 MODES=hq STRICT_CATALOG=1 STRICT_NORMALS=1 node "$s/capture.mjs" "$work/curtain-off" K focus
cd "$repo"
~~~

### 工程测试和构建恢复

另在干净的 R107 渲染工作树运行测试和生产构建。界面检查需要将生产构建通过 Vite preview 运行在 127.0.0.1 的 5187 端口，检查脚本从包含本报告的工作树读取。

~~~bash
cd "$next"
npm run test:run -- --fsModuleCache=false --maxWorkers=1 --testTimeout=180000 --hookTimeout=180000 src/__tests__/view/map3d src/__tests__/spec/interface/{one-view.test.tsx,scene-views.test.ts,scene-chrome.test.tsx}
node_modules/.bin/tsc -p src/__tests__/tsconfig.json
git diff --name-only -z ec0ac7f2 HEAD -- 'src/*.ts' 'src/*.tsx' | xargs -0 node_modules/.bin/eslint
npm run build
~~~

另开终端，在 next 工作树运行 npm run preview -- --host 127.0.0.1 --port 5187 --strictPort。回到原 shell 后执行以下检查。

~~~bash
cd "$next"
PROD_ROUND=107 node "$s/check-street-production.mjs"
cd "$repo"
~~~

本轮图板、视频、交互页、构建差分、结果和增量证据保存在工作区。完整网页 ZIP 通过临时卷提供，可从 [R92 构建基底](../../artifacts/PetitMaker-R92-web.zip) 和 [R107 构建差分](../../artifacts/PetitMaker-R107-web.zip.zst) 恢复，校验值见下表。本轮通过硬链接复用了 408 个相同静态资源和 244 个相同的临时采集文件。工作区容量有限，本轮按内容校验后复用 100 份旧的临时副本，释放约 131 MiB。在仓库运行 `python3 -B /workspace/scratch/r107/space.py restore --confirm 8f9b5dee853ab41c27635ca15f3fd806475201642c6221edc3c320235a3993e1` 可恢复独立文件，修改旧轮临时结果前应先恢复。另回收三个干净的临时工作树，保留 Git 分支及 /workspace/scratch/r107/restore.sh 和 restore2.sh。

八部历史巡游成片保留原路径。178 个合成用临时分段改为相对成片的逐字节可恢复差分，重建命令为 `python3 -B /workspace/scratch/r107/film.py restore ba031ed64607d16c60c37c2cc476eb4e9d34f5428ea8a30a04528820141df141`。R105 的十二张内部拼图 PNG 经复算一致后回收，原帧和正式 WebP 保留，可用 `python3 -B /workspace/scratch/r107/boards107.py restore --rounds 105 --confirm 2ef9f98cba8ad79a053758bbd30311ef5f4f4dbc37034d52e9adfc4db83b2b61` 恢复。上述操作需要足够的可用空间。

~~~bash
set -eu
cd "$repo"
zstd -d --long=28 --patch-from=artifacts/PetitMaker-R92-web.zip artifacts/PetitMaker-R107-web.zip.zst -o "$work/PetitMaker-R107-web.zip"
sha256sum "$work/PetitMaker-R107-web.zip"
~~~

## 七、交付文件

| 文件 | MiB | SHA-256 |
| --- | --- | --- |
| PetitMaker-R107-B.webp | 0.68 | `cb4c9e4854f6407d66b7ccbb7939fb52850e020d5a1fa1644d0207aff90ab693` |
| PetitMaker-R107-G-wide.webp | 0.51 | `ea3d76f63d9daf2432e86de61ba7b650f116f8577fc5a3f41d2ffd89fb61c013` |
| PetitMaker-R107-G.webp | 0.46 | `de307085c9eecf6d7985caeccf74ee6a29eb8fbe905da519573ce874d02acf79` |
| PetitMaker-R107-delta.zip | 57.65 | `71f922168295acd2bc3b7f05f63f59fa9c93b60e17053d3d447d6885f6563069` |
| PetitMaker-R107-history.webp | 1.50 | `e012a2d665e2003b4e369774f9d75929eec26156b4a22059c2fbe8411b67ed7c` |
| PetitMaker-R107-lens.html | 6.66 | `4ab0b13fdf6bd1848e5adb84af3cad2a3d1afccfc1f7f4f6dd28cbb392d7df62` |
| PetitMaker-R107-lighting.png | 1.48 | `1de04382124b27bbf1669f72c23a4862042fb74d14ec7bcc69f59b8e95282281` |
| PetitMaker-R107-reel.mp4 | 20.49 | `bbf02b35fdb0c98ac46ca1b9e10add44cd9404e4728ea2947338ffd8bae2e5e0` |
| PetitMaker-R107-results.json | 0.30 | `5e6dec2012277ff5be8be84a1aff431fefff71a34570cf4bd4d485cb93f64ad8` |
| PetitMaker-R107-review.html | 15.62 | `9d12084a6751787f1012009bad2014b444401b3f3fa4ddff0f22a48e3d4f9d58` |
| PetitMaker-R107-wake.png | 2.10 | `83dcad7d72e40728da33370f801221878f15bd81e134fba05ff01bd168fea822` |
| PetitMaker-R107-web.zip | 113.41 | `32219d8a4f73cd7a8b6d87cce1e4128035ad8b6017c34b76b59b7f83cb1a9dcf` |
| PetitMaker-R107-web.zip.zst | 2.30 | `6e46321639f581962ff3f5baf0b71691714ad3d2e4ded31339e0054511bf0625` |

## 后续验证

下一轮在同一落水时刻给 H、K 单独试验更柔和的白沫外缘，复查 A 中景的水流方向。另做静水区焦散间距试验，观察尾波末端是否出现分界和夜间亮斑。密林只调整既有树种绘制批次顺序，复查等深像素、转镜闪烁与材质切换开销。两个独立候选补丁均仅通过适用性预检，没有进入 R107，也没有计入实测。继续按十二份固定存档做原材质、两版匿名对比和双向完整档计时，保持花市九个铺装框。长期差距集中在树冠剪影、树干根部、路草交界和远景尺度。

与 R32 复测时，密林虽减少 12 次调用和 122,804 个三角形，仍然六对全慢。下一轮需单列树冠片元处理与阴影访问的实测成本，不能从几何量下降推断提速。两次实验的稳定帧间隔相差较大，R32 对照和 R106 对照中的 R107 绝对时间不可混合。花市和营地先复核顺序效应，再判断是否调整默认路径。
