# R112 候选试验　树冠交叠、日间高光与完整档计时

独立盲评中，R111 均分 61.61，R112 均分 61.61。0 景上升，0 景下降，12 景同分。最高为溪谷栈桥 66.14，最低为密林 56.65。0/12 达到 95 分。完整档首轮十二景的中位耗时之和变化 -0.08%，96 对中有 43 对更快。换序复测十二景变化 +0.36%，96 对中有 49 对更快。

**结论为撤回候选，保留 R111 渲染。** 两次独立评审都未发现明显改善。下文的 R112、图板、网页差分与计时均指候选 e4c0d1aa。撤回提交 c14339f9682ea6299f469f280a0ff15d785398dd 恢复了本轮改动的两个源文件和两个测试文件，src 和 public 与 395f01ba 完全相同。已从 R111 网页包恢复工作区 dist 并逐项核验 851 个文件。复拍需检出表中的候选提交，当前分支前端不会启用本次试验。

各景合并两批后，十二景中位耗时之和从 17,290.00 ms 到 17,401.10 ms，变化 +0.64%，R112 在 92/192 对中更快。

这一轮保留树木原始模型、贴图、顶点顺序和受光属性。日间单太阳且无雪时，在顶点着色器中根据原模型局部坐标估算相邻叶团的重叠，压低交界处的直接照明，保留外缘回光。最终合成跳过三个线性通道均不超过 0.75 的高光计算，原曲线最早从 0.76 开始起效。

本轮保留复算程序和取样测试，撤回的渲染代码可在 [4479f129](https://github.com/PengZirong/PetitMaker/commit/4479f129d21a0b07f8a12cd3bee68853694be5d1) 和 [e4c0d1aa](https://github.com/PengZirong/PetitMaker/commit/e4c0d1aa1102ceb7b90a1fbe72b9bf08af258f9e) 中查阅。候选测试覆盖高低两档树木、夜间和积雪排除条件以及两种高光合成路径。恢复后的树冠和高光测试共 22 项，再次运行全部通过。

[交互评审页](../../artifacts/PetitMaker-R112-review.html) · [转镜对照](../../artifacts/PetitMaker-R112-reel.mp4) · [局部差异图](../../artifacts/PetitMaker-R112-lighting.png) · [实测数据](../../artifacts/PetitMaker-R112-results.json) · [构建差分](../../artifacts/PetitMaker-R112-web.zip.zst)

## 一、十二景独立复评

四列依次为其他存档的玩家实机、R51 Classic、R111 高清、R112 高清。后三列固定同一存档、相机与时钟，渲染尺寸 1280 × 720。A 至 D 每景两机位，其余每景三机位，共 32 组。玩家图用来判断空间尺度、配色和质感，无法做逐像素配准。

正式评审材料将两版静图和对应转镜逐景随机分配到 X、Y 列，图板固定保留实机和原版两列。每景一张图板，每格 640 × 360，转镜每版两秒，每秒四帧，合计 24 段、192 帧。评审前未提供版本对应关系与历史分数。保留所有分项与文字理由。两版在本轮重评，不能与上一轮不同评审直接相减。四处沿用的步行视角单独列示，不纳入固定场景评分。

| 机位对照 | R111 | R112 | 分差 | R112 匿名列 | 评审首项建议 |
| --- | --- | --- | --- | --- | --- |
| [A 河谷](../../artifacts/visual-regression/audit-board112/A.webp) | 65.09 | 65.09 | +0.00 | Y | 让各级瀑帘有粗细不同的落水和扩散白沫 |
| [B 庭院](../../artifacts/visual-regression/audit-board112/B.webp) | 57.98 | 57.98 | +0.00 | Y | 给门廊和台阶补暖光渐变与贴地暗部 |
| [C 密林](../../artifacts/visual-regression/audit-board112/C.webp) | 56.65 | 56.65 | +0.00 | Y | 沿树冠边缘增加离散叶片，错开金树各层的中心与大小 |
| [D 海岸](../../artifacts/visual-regression/audit-board112/D.webp) | 62.88 | 62.88 | +0.00 | Y | 细化码头木板、护栏和临水反光 |
| [E 阶地住宅](../../artifacts/visual-regression/audit-board112/E.webp) | 61.12 | 61.12 | +0.00 | Y | 把阶地草沿改成疏密不一的细碎垂边 |
| [F 大型街区](../../artifacts/visual-regression/audit-board112/F.webp) | 61.88 | 61.88 | +0.00 | Y | 增加树干分叉和根部起伏，打散树冠外沿 |
| [G 果园步道](../../artifacts/visual-regression/audit-board112/G.webp) | 57.84 | 57.84 | +0.00 | Y | 给树根做外扩和分叉，用小草弱化直切地面 |
| [H 池畔聚落](../../artifacts/visual-regression/audit-board112/H.webp) | 62.20 | 62.20 | +0.00 | Y | 给瀑布顶端增加弯曲的过水亮边，让白沫向外衰减 |
| [I 林间营地](../../artifacts/visual-regression/audit-board112/I.webp) | 62.78 | 62.78 | +0.00 | X | 软化土路与林下草皮交界，并增加局部落叶 |
| [J 花市广场](../../artifacts/visual-regression/audit-board112/J.webp) | 61.67 | 61.67 | +0.00 | X | 让边石按轮廓嵌入草皮，补接触阴影 |
| [K 溪谷栈桥](../../artifacts/visual-regression/audit-board112/K.webp) | 66.14 | 66.14 | +0.00 | Y | 在瀑脚分散生成泡沫和向下游消退的涟漪 |
| [L 海滨花街](../../artifacts/visual-regression/audit-board112/L.webp) | 63.06 | 63.06 | +0.00 | Y | 打散粉树冠边缘轮廓，给向光面留出花瓣色阶 |

按九项指标加权，单项满分 10 分。每列分别排除不可见项，再以可见项的加权平均乘以 10，四舍五入到百分制小数点后两位。下表仅在两版均可见的场景内取分项平均。Classic 作为原始资产和构图基线，未参加匿名版本评分。

| 指标 | 权重 | 可见景数 | R111 | R112 |
| --- | --- | --- | --- | --- |
| 地形与草皮 | 15% | 12 | 6.24 | 6.24 |
| 植被与树木 | 20% | 12 | 5.76 | 5.76 |
| 水体与瀑布 | 15% | 12 | 6.08 | 6.08 |
| 建筑与物体 | 15% | 11 | 6.23 | 6.23 |
| 光照与阴影 | 15% | 12 | 6.31 | 6.31 |
| 色彩与材质 | 8% | 12 | 6.28 | 6.28 |
| 相机与空间 | 5% | 12 | 7.09 | 7.09 |
| 环境氛围 | 4% | 12 | 6.40 | 6.40 |
| 动态表现 | 3% | 12 | 5.83 | 5.83 |

第一位评审按景看完 12 组图板及 24 段转镜的全部 192 帧，十二景两列同分。另一位评审核对 8 组原尺寸图像，也均判为持平。两版在同一轮内重评，不能把本次的 R111 均分直接与上一份报告里另一位评审给的分数相减。树冠仍有成片重复的轮廓，树根与草地衔接偏硬，道路和斜岸边界规整，瀑布缺乏横向扩散的泡沫。局部光照差异不足以改变这些判断。

## 二、沿用四处步行机位

从 3D 自由视角将画心对准路面、桥面或近岸水面，从“标定”选择“从这里逛”。R112 使用与 R111 相同的[起始视角](../../scripts/rendering/trail-views95.json)，独立选择落脚点。对照使用 R111 已归档的实拍，另保留 R51 在同一落脚点回放的原版照片。

逐项核对三版的投影和视图矩阵、存档物件数、镜头方向、时钟及落脚方案。眼高为站立面上方 1.3 格。R112 的两种模式共八次退出相机记录均还原，两版 Classic 在四处机位与 R51 的 PNG 逐字节相同。下表记录 R112 的三次选点查询，单位为毫秒，可能包含首次碰撞索引构建，不含绘制。像素差取 R111 和 R112 高清画面。

| 步行机位 | 眼位 x、y、z | 俯角 | Classic 三次 | 高清三次 | 变化像素 | 最大通道差 |
| --- | --- | --- | --- | --- | --- | --- |
| [C 密林](../../artifacts/visual-regression/audit-board112/C-trail.webp) | -23.24 / 1.38 / -19.72 | 6.40° | 57.00 / 3.40 / 1.50 | 2.80 / 1.30 / 1.00 | 25,760 | 15 |
| [D 海岸](../../artifacts/visual-regression/audit-board112/D-trail.webp) | -14.82 / 1.38 / 56.37 | 3.42° | 37.50 / 7.10 / 0.90 | 1.50 / 1.60 / 1.10 | 0 | 0 |
| [G 果园步道](../../artifacts/visual-regression/audit-board112/G-trail.webp) | -25.70 / 1.38 / -22.45 | 6.40° | 35.30 / 1.30 / 0.60 | 1.10 / 0.40 / 0.50 | 43,483 | 24 |
| [K 溪谷栈桥](../../artifacts/visual-regression/audit-board112/K-trail.webp) | -21.28 / 1.38 / -23.00 | 0.74° | 18.90 / 1.40 / 1.00 | 2.60 / 1.40 / 1.80 | 35,947 | 17 |

### 原尺寸补充观察

另一位独立评审查看八组原尺寸静帧。沿用阶地住宅、池畔聚落、溪谷栈桥近景，河谷中景，密林玩家构图，海岸与溪谷栈桥步行镜头。另保留庭院玩家构图，观察门前台阶和路口。八处均与 R111 的补充观察机位一致。每组含一张玩家参考和两版各自的高清画面。评审前分别打乱两版的顺序。这项观察只用于判断局部水体、光照与空间层次，不重算正式成绩。

| 机位 | X / Y | 偏好 | 理由 | 主要问题 |
| --- | --- | --- | --- | --- |
| 阶地住宅近景 | R112 / R111 | 持平 | 屋顶明暗、石砖质感和路灯投影看不出明显优劣。 | 草丛轮廓尖硬，远处草叶像零散的碎点。 |
| 河谷中景 | R111 / R112 | 持平 | 两图都能看清多层瀑布、河底光纹和树影，远景层次相近。 | 远处草地和浅滩交界生硬，细草显杂。 |
| 池畔聚落近景 | R111 / R112 | 持平 | 粉色树冠的花簇、瀑布水线与落水白沫在两图中观感接近。 | 瀑布水帘偏糊，和两侧清晰的直边反差较大。 |
| 溪谷栈桥近景 | R111 / R112 | 持平 | 近处桥面、岸边阴影和水面反光的表现相当。 | 桥板上的条纹重复明显，缺少木纹变化。 |
| 庭院玩家构图 | R111 / R112 | 持平 | 屋瓦高光、门前暖光和花草投影均无明显品质差异。 | 卵石路面有明显的方格接缝，边缘像被齐切。 |
| 密林玩家构图 | R112 / R111 | 持平 | 两图的叶簇细节和树冠明暗层次接近，密林整体观感没有明显差别。 | 金色树冠分层过于规整，绿树暗部的叶簇容易连成一团。 |
| 海岸步行 | R112 / R111 | 持平 | 近岸浪线、沙地光影和远山的雾感相当。 | 远山轮廓棱角突出，海面有明显的平行色带。 |
| 溪谷栈桥步行 | R111 / R112 | 持平 | 桥栏受光与两侧树冠暗部的可读性相近，整体没有明显优劣。 | 近处桥面纹理被拉成横条，树冠底部偏暗。 |

## 三、原始材质与存档

图鉴及原资产对照 17e7b239 与 R51。十二份公开测试存档有 170 种条目、7,224 个放置项，其中有 3,908 个道路格、3,316 个模型实例。核对加载、Classic、高清、恢复 Classic 的记录，规范化临时 UUID 后保留引用关系。未将私人蓝图纳入公开测试证据。

核对 325 组模型、56 组树木数据、169 组受光绑定和 15 批道路，包含材质和纹理引用、模型顶点及法线、涂装、道路 UV、物件摆放和恢复状态。R111 与 R112 各 32 张固定机位 Classic 合计 64 张与 R51 的 PNG 字节一致。复算还校验 R51 的原始像素、相机和旧版资产绑定的固定摘要，避免两版一起改动仍被判为一致。

[水面属性](../../scripts/rendering/verify-wake-streams107.mjs)沿用 R111 的独立重建摘要。两版高清逐景核对归一化单字节波纹流、分块清单、顶点几何与流向。十二份结果与本轮重新复算的 R111 水面摘要一致。树皮标记只在着色器的插值通道中携带额外光照信息。测试遍历图鉴两档树木，要求每个三角形的原始树皮标记一致。

逐格核对 283,920 格地形，14 批地表被完全遮盖，3 批为大型街区的底层补面。每个存档按原版和高清两组进行核对，24 组地块检查各拒绝两项异常。下表中的高清变化像素是逐景所有正式机位的总数。它反映画面差异，资产身份由上述记录和原始摘要单独检查。

| 场景 | 物件组 | 树木流 | 受光绑定 | 道路批次 | 高清变化像素 | 最大差值 |
| --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 15 | 5 | 9 | 1 | 108,933 | 33 |
| 庭院 | 15 | 3 | 10 | 1 | 43,092 | 21 |
| 密林 | 12 | 5 | 9 | 1 | 353,090 | 33 |
| 海岸 | 8 | 1 | 5 | 0 | 38,124 | 19 |
| 阶地住宅 | 16 | 0 | 13 | 1 | 0 | 0 |
| 大型街区 | 151 | 12 | 37 | 5 | 84,201 | 33 |
| 果园步道 | 15 | 6 | 11 | 1 | 545,976 | 34 |
| 池畔聚落 | 16 | 5 | 12 | 1 | 157,380 | 28 |
| 林间营地 | 16 | 3 | 12 | 1 | 129,992 | 33 |
| 花市广场 | 25 | 5 | 21 | 1 | 69,375 | 31 |
| 溪谷栈桥 | 16 | 5 | 13 | 1 | 111,562 | 34 |
| 海滨花街 | 20 | 6 | 17 | 1 | 140,888 | 33 |

### J 花市广场

三个机位各三个铺装检查框合计 99,274 个像素，R112 高清与 R111 高清相差 0 个。近景另取门面、柜台、招牌、花坛、横路和路口六框，每种模式检查 131,309 个位置。两套区域有重叠，不能直接相加。各框均检查零差异，整帧变化点单列。

| 模式 | 全帧变化点 | 门面 | 柜台 | 招牌 | 花坛 | 横路 | 路口 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| night | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| sunset | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| snow | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ungraded | 29686 | 0 | 0 | 0 | 0 | 0 | 0 |
| hq | 29659 | 0 | 0 | 0 | 0 | 0 | 0 |

## 四、附加视角与固定区域测量

### 庭院与果园的 Play 视角

[原尺寸滑动对比](../../artifacts/PetitMaker-R112-lens.html) · [庭院门廊](../../artifacts/PetitMaker-R112-B.webp) · [果园人物尺度](../../artifacts/PetitMaker-R112-G.webp) · [果园双树间距](../../artifacts/PetitMaker-R112-G-wide.webp)

三张附加图板使用玩家参考原图和两版各自进入 Play 后的实拍，分别校验同一机位的相机矩阵与存档摘要。本轮三处的两版 Classic 图像逐字节相同，合并展示。高清对照分别保留两版原图。附加机位不参与盲评。

### 密林、果园与栈桥的冠层受光

[原尺寸裁片](../../artifacts/PetitMaker-R112-crowns.png)左为 R111，右为 R112。密林取玩家构图，果园与栈桥取步行构图。以 R111 画面固定[七处取样区域](../../scripts/rendering/crowns112.mjs)，在两版 1280 × 720 高清原帧上核对相机、时钟、绘制次数和三角形。下表每格先列旧版，再列本版，范围含左上端点，不含右下端点。亮度以 0.299 R、0.587 G、0.114 B 加权，在编码值上计算。P05 和 P95 取升序数组中向下取整的分位索引。水平差取同一行相隔八像素的平均绝对亮度差。

| 区域 | 范围 | 平均亮度 | P05 | P95 | 水平差 |
| --- | --- | ---: | ---: | ---: | ---: |
| C 银杏 | (536, 424) 至 (662, 499) | 178.222 / 176.956 | 120.542 / 118.141 | 221.216 / 221.102 | 18.441 / 18.686 |
| C 果树 | (730, 390) 至 (818, 480) | 92.959 / 91.639 | 30.411 / 29.639 | 142.538 / 142.054 | 13.952 / 13.721 |
| C 花树 | (760, 112) 至 (898, 166) | 157.648 / 157.056 | 85.306 / 85.306 | 209.465 / 209.052 | 22.817 / 22.921 |
| G 左上果树 | (0, 18) 至 (365, 145) | 41.688 / 41.872 | 19.244 / 19.244 | 102.984 / 102.700 | 6.809 / 6.969 |
| G 树干对照 | (108, 241) 至 (170, 343) | 82.452 / 82.452 | 56.911 / 56.911 | 152.483 / 152.483 | 17.221 / 17.221 |
| K 银杏下缘 | (74, 233) 至 (302, 285) | 66.068 / 66.638 | 52.144 / 54.040 | 83.491 / 84.377 | 4.809 / 4.822 |
| K 树干对照 | (155, 341) 至 (221, 450) | 84.393 / 84.393 | 71.594 / 71.594 | 96.302 / 96.302 | 7.367 / 7.367 |

密林三块叶冠的平均亮度下降，其中果树的水平差也下降，不能将压暗等同于细节增加。栈桥银杏的暗部略有回升。两个树干窗口的四项统计未变。对照图仍有相似的银杏层圈，近处果树也保留了重复挂果和轮廓。统计仅解释局部差异，不计入评分。

### 同机位的整帧绘制量

从证据包 audit111 和 audit112 的逐帧记录中，对比 32 个高清机位的绘制调用、三角形、几何体和纹理数量。四项均相同的有 32 个机位，存在变化的有 0 个机位。整帧还包括地面和建筑。资源计数不能证明原资产身份，因此另行检查绑定。

### 树木间遮光

[遮光表校验](../../scripts/rendering/verify-grove97.mjs)逐一核对原模型顶点、变换摘要、采样器、绑定对象和已链接的着色器。通过独立的邻树配对算法复算每个字节，并校验 R92 保留的资产摘要。共 11 张表，1,096,128 字节，2,567 个方向通道非零。树木顶点共有 21 处绑定。

### 局部变化

下表沿用既有七个 400 × 200 像素观察窗，及[机位清单](../../scripts/rendering/details104.mjs)中的庭院玩家构图的门前石路和路口，左上角坐标为 (456, 286)。八处窗口均沿用 R111 机位与坐标。果园近景和花市侧景继续用于局部观察。明度按 RGB 三通道乘以 0.2126、0.7152、0.0722 求和。离线页的差异图从无损 PNG 取每 2 × 2 区域的最大通道差，WebP 只用作查看。

| 机位 | 变化点 | 通道差至少 8 | 最大通道差 | 明度均值变化 |
| --- | --- | --- | --- | --- |
| B-player | 0 | 0 | 0 | +0.000 |
| E-focus | 0 | 0 | 0 | +0.000 |
| A-medium | 5013 | 345 | 15 | -0.126 |
| H-focus | 0 | 0 | 0 | +0.000 |
| K-focus | 0 | 0 | 0 | +0.000 |
| G-focus | 14383 | 649 | 13 | -0.404 |
| C-player | 25390 | 2523 | 33 | -0.755 |
| J-side | 0 | 0 | 0 | +0.000 |

### 同机位画面统计

逐帧从无损 PNG 计算，结果 JSON 中的 metrics 包含 36 个机位、三版共 108 帧。每帧提供 RGB、明度、HSV 饱和度的 16 档直方图。下表只对正式机位求等权平均，同一格按 R111 / R112 排列。局部对比为水平和竖直两侧邻点的平均绝对明度差。边缘指横纵两侧差构成的向量长度至少 24。高频残差是中心与上下左右均值的绝对差。绿色占比指 G 同时高出 R、B 超过 8 的像素比例，无法直接换算植被覆盖。未按画面明暗推断实际阴影覆盖，也未对不同存档的玩家图套用像素相似度评分。

| 场景 | 平均明度 | 平均饱和度 % | 局部对比 | 边缘 % | 高频残差 | 绿色 % |
| --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 138.437 / 138.327 | 45.545 / 45.555 | 5.589 / 5.585 | 10.055 / 10.036 | 1.813 / 1.809 | 73.714 / 73.689 |
| 庭院 | 150.952 / 150.899 | 40.917 / 40.916 | 5.960 / 5.959 | 12.314 / 12.306 | 1.924 / 1.923 | 68.946 / 68.936 |
| 密林 | 126.452 / 126.063 | 44.818 / 44.820 | 7.071 / 7.064 | 12.576 / 12.529 | 2.445 / 2.435 | 53.617 / 53.419 |
| 海岸 | 161.602 / 161.568 | 41.817 / 41.824 | 4.184 / 4.182 | 6.323 / 6.316 | 1.328 / 1.326 | 42.969 / 42.860 |
| 阶地住宅 | 146.871 / 146.871 | 40.067 / 40.067 | 4.874 / 4.874 | 8.869 / 8.869 | 1.656 / 1.656 | 64.001 / 64.001 |
| 大型街区 | 140.541 / 140.480 | 47.003 / 47.009 | 6.366 / 6.367 | 12.286 / 12.289 | 2.232 / 2.231 | 52.103 / 52.101 |
| 果园步道 | 115.862 / 115.455 | 44.100 / 44.097 | 5.537 / 5.524 | 8.657 / 8.615 | 1.860 / 1.851 | 63.792 / 63.565 |
| 池畔聚落 | 138.140 / 138.010 | 43.838 / 43.845 | 5.575 / 5.572 | 9.862 / 9.842 | 1.772 / 1.769 | 72.325 / 72.323 |
| 林间营地 | 128.114 / 128.054 | 46.437 / 46.437 | 5.635 / 5.638 | 9.594 / 9.601 | 1.950 / 1.949 | 70.262 / 70.219 |
| 花市广场 | 145.910 / 145.858 | 38.137 / 38.135 | 8.551 / 8.551 | 18.378 / 18.374 | 2.714 / 2.712 | 47.695 / 47.694 |
| 溪谷栈桥 | 137.810 / 137.759 | 43.825 / 43.829 | 5.708 / 5.709 | 10.101 / 10.108 | 1.926 / 1.925 | 66.359 / 66.315 |
| 海滨花街 | 151.950 / 151.831 | 37.738 / 37.742 | 6.455 / 6.453 | 12.510 / 12.489 | 2.125 / 2.122 | 44.182 / 44.146 |

## 五、完整档性能

Chromium 的 ANGLE Vulkan SwiftShader 软件光栅化，1280 × 720，时钟固定为 2 秒，完整档，Ultra 关闭。渲染后同步读回一个像素，单位为毫秒，越短越好。Classic 为上版恢复原版后采样，并与 R51 对照。读回等待包含队列与驱动成本，不能代表实体显卡帧率。

### 计时口径与对照

首测与换序复测各有 96 对高清和 96 个 Classic 样本。另对阶地住宅、大型街区、密林、海岸各做六对 R32 对照，共 624 次计时。保留慢样本，逐景检查两个方向。R112 同时改了树冠和高光计算，时间差只能解释组合效果。低于 0.75 的快速路径有可能减少片元计算，但同一执行组内的分支和树木顶点的额外计算会影响净收益。

### R112 与 R111 交替采样

每景停稳后采八对高清，再采八次 Classic，首轮共 288 个计时。第二轮交换浏览器启动顺序和每景首对的测量次序。换序首批为大型街区、密林、海岸与果园，共 96 次。另八景也预先安排复测，共 192 次，两批各含 192 次高清和 96 次 Classic 计时，另有 48 次 R32 历史复测，共 624 次。花市的同版本对照另计 32 次。首轮十二景的中位耗时之和变化 -0.08%，96 对中有 43 对更快。换序复测十二景变化 +0.36%，96 对中有 49 对更快。

上述四景首轮与换序的中位耗时之和变化分别为 -0.23% 和 -0.07%。另八景变化为 +0.03% 和 +0.67%。后八景使用独立进程复测，结果见 followup。合并的复测数据见 allReverse。

首测 Classic、R111、R112 的场景中位耗时之和分别为 10,205.10、17,057.60、17,044.20 毫秒。十二景换序复测分别为 10,489.90、17,733.85、17,798.45 毫秒。首测中位耗时下降的有大型街区、果园步道、池畔聚落、林间营地、海滨花街。增加的有河谷、庭院、密林、海岸、阶地住宅、花市广场、溪谷栈桥。“去一对范围”逐一去掉一对再重算变化率。若范围不跨零，表示这批数据的变化方向对单个样本不敏感，不能排除跨批次调度波动。

| 场景 | Classic | R111 | R112 | 变化 | 更快对数 | 去一对范围 | 复测 R111 | 复测 R112 | 复测变化 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A 河谷 | 644.05 | 1,241.25 | 1,265.10 | +1.92% | 4/8 | +1.43% 至 +2.41% | 1,281.00 | 1,335.00 | +4.22% |
| B 庭院 | 440.20 | 887.20 | 891.20 | +0.45% | 2/8 | -0.25% 至 +1.15% | 917.70 | 907.25 | -1.14% |
| C 密林 | 1,538.30 | 2,429.25 | 2,456.90 | +1.14% | 1/8 | +1.06% 至 +1.22% | 2,588.80 | 2,564.35 | -0.94% |
| D 海岸 | 440.20 | 895.10 | 896.10 | +0.11% | 4/8 | -0.31% 至 +0.54% | 902.95 | 909.85 | +0.76% |
| E 阶地住宅 | 600.85 | 1,276.55 | 1,307.55 | +2.43% | 1/8 | +1.60% 至 +3.27% | 1,340.40 | 1,347.60 | +0.54% |
| F 大型街区 | 1,859.75 | 1,979.75 | 1,948.70 | -1.57% | 4/8 | -2.50% 至 -0.62% | 1,969.75 | 2,090.85 | +6.15% |
| G 果园步道 | 1,040.95 | 1,708.25 | 1,694.30 | -0.82% | 5/8 | -1.27% 至 -0.36% | 1,894.65 | 1,786.25 | -5.72% |
| H 池畔聚落 | 596.30 | 1,185.15 | 1,141.85 | -3.65% | 5/8 | -4.41% 至 -2.90% | 1,152.00 | 1,153.05 | +0.09% |
| I 林间营地 | 791.55 | 1,366.30 | 1,351.85 | -1.06% | 6/8 | -1.99% 至 -0.10% | 1,497.60 | 1,464.45 | -2.21% |
| J 花市广场 | 722.55 | 1,269.50 | 1,272.80 | +0.26% | 4/8 | -1.21% 至 +1.74% | 1,274.80 | 1,287.80 | +1.02% |
| K 溪谷栈桥 | 819.95 | 1,448.05 | 1,460.50 | +0.86% | 2/8 | +0.39% 至 +1.33% | 1,488.45 | 1,508.80 | +1.37% |
| L 海滨花街 | 710.45 | 1,371.25 | 1,357.35 | -1.01% | 5/8 | -1.63% 至 -0.39% | 1,425.75 | 1,443.20 | +1.22% |

按变化率保留两位小数判断方向。全部十二景中，两次均快的有 G 果园步道、I 林间营地。两次均慢的有 D 海岸、A 河谷、E 阶地住宅、J 花市广场、K 溪谷栈桥。结果方向改变或至少一次持平的有大型街区、密林、庭院、海滨花街、池畔聚落。

### 两批合并的完整档耗时

各景合并两批后，十二景中位耗时之和从 17,290.00 ms 到 17,401.10 ms，变化 +0.64%，R112 在 92/192 对中更快。 每景每版合并 16 次读数后取中位数。单位为毫秒。先算百分比，再做显示舍入。

两批的中位耗时都下降的场景为果园步道、林间营地。两批都上升的场景为河谷、海岸、阶地住宅、花市广场、溪谷栈桥。其余场景随测量顺序改变了方向。

| 场景 | Classic | R111 | R112 | 变化 | 更快 |
| --- | ---: | ---: | ---: | ---: | ---: |
| A 河谷 | 655.6 | 1,262.9 | 1,305.3 | +3.36% | 7/16 |
| B 庭院 | 456.6 | 915.0 | 895.3 | -2.16% | 9/16 |
| C 密林 | 1,559.7 | 2,468.1 | 2,496.3 | +1.14% | 5/16 |
| D 海岸 | 438.8 | 895.1 | 902.0 | +0.78% | 7/16 |
| E 阶地住宅 | 614.5 | 1,296.8 | 1,311.8 | +1.16% | 4/16 |
| F 大型街区 | 1,868.9 | 1,974.3 | 1,991.5 | +0.87% | 5/16 |
| G 果园步道 | 1,053.3 | 1,754.2 | 1,767.2 | +0.74% | 12/16 |
| H 池畔聚落 | 599.1 | 1,156.8 | 1,149.8 | -0.60% | 10/16 |
| I 林间营地 | 830.0 | 1,413.3 | 1,404.8 | -0.61% | 11/16 |
| J 花市广场 | 710.2 | 1,269.5 | 1,285.7 | +1.28% | 9/16 |
| K 溪谷栈桥 | 839.5 | 1,478.5 | 1,492.7 | +0.96% | 5/16 |
| L 海滨花街 | 719.7 | 1,405.5 | 1,398.7 | -0.49% | 8/16 |

密林、大型街区的两轮结果方向相反。两个八次样本的中位数与合并十六次的中位数并不等价。不能将某一轮的变化归因于高光提前返回或树冠计算中的某一项。

最初启动基准检出时缺少编辑器引用的许可文档，旧版没有完成加载。当时没有任何成对读数。补回六份文档并逐一核对版本后，重新启动两端，按原定顺序从河谷开始计时。

### 与 R32 同机交替实测

[四景历史基线对照](../../artifacts/PetitMaker-R112-history.webp)

两版均固定同一份存档、相机与时钟，晴天中景 1280 × 720。每景六对，合计 48 次。R112 相对 R32 的四景中位耗时之和变化 -15.32%，17/24 对更快。表中耗时单位为毫秒，负变化表示更快。此结论只覆盖这四个机位与本机的软件渲染。

| 场景 | R32 | R112 | 变化 | 更快 | 逐对中位变化 | 去一对范围 | 绘制次数 | 三角形 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| E 阶地住宅 | 1,626.80 | 1,359.70 | -16.42% | 5/6 | -13.52% | -18.59% 至 -14.13% | 79 / 65 | 146,597 / 95,179 |
| F 大型街区 | 3,094.35 | 1,938.85 | -37.34% | 6/6 | -35.33% | -38.05% 至 -36.61% | 279 / 157 | 2,181,441 / 327,794 |
| C 密林 | 2,284.75 | 2,658.05 | +16.34% | 0/6 | +16.55% | +13.63% 至 +19.08% | 64 / 52 | 444,483 / 321,679 |
| D 海岸 | 1,265.20 | 1,047.50 | -17.21% | 6/6 | -11.08% | -25.61% 至 -7.09% | 45 / 36 | 84,600 / 48,933 |

绘制次数与三角形各按 R32 / R112 排列。R32 海岸使用替代苔石模型，R112 保留存档原模型。另三景两端的替换记录均为空。旧版没有 remodel 开关，日照和天空填充参数也不同。两端地图和镜头一致，几何与受光工作量不同。所有 R112 对照帧均与正式高清中景 PNG 逐字节相同。

### 每对内的耗时变化

另外按每对中的先后顺序分开检查，降低批内运行时长漂移对判断的影响。每对先用 R112 耗时除以该对 R111 耗时，再减一并转为百分数。合并两批后按 R112 先画和后画各取八对，报告各自中位数，并列出全部十六对中位数与获胜对数。此表与十二景两版各自取中位数再相除的口径不同。两组同向也无法排除系统负载波动。

| 场景 | R112 先画 | R112 后画 | 十六对中位变化 | 更快对数 |
| --- | --- | --- | --- | --- |
| A 河谷 | -0.43% | +3.23% | +0.23% | 7/16 |
| B 庭院 | -1.59% | -0.44% | -0.66% | 9/16 |
| C 密林 | +0.04% | +1.47% | +0.91% | 5/16 |
| D 海岸 | +1.41% | -0.22% | +0.36% | 7/16 |
| E 阶地住宅 | +1.03% | +2.76% | +2.02% | 4/16 |
| F 大型街区 | +1.30% | +1.21% | +1.21% | 5/16 |
| G 果园步道 | -2.30% | -1.41% | -1.64% | 12/16 |
| H 池畔聚落 | -2.20% | -1.03% | -2.02% | 10/16 |
| I 林间营地 | -1.78% | -0.43% | -1.04% | 11/16 |
| J 花市广场 | +1.00% | -1.97% | -0.86% | 9/16 |
| K 溪谷栈桥 | +0.88% | +1.32% | +0.88% | 5/16 |
| L 海滨花街 | -0.53% | +0.72% | +0.11% | 8/16 |

### 分解首测的平均时间

提交阶段可能因驱动阻塞而延长，不能当成纯 JavaScript 耗时。时间单位均为毫秒。

| 场景 | R111 提交 | R112 提交 | R111 等待读回 | R112 等待读回 |
| --- | --- | --- | --- | --- |
| 河谷 | 7.89 | 8.04 | 1,293.80 | 1,309.91 |
| 庭院 | 4.43 | 3.46 | 887.02 | 902.06 |
| 密林 | 3.54 | 4.02 | 2,429.04 | 2,451.19 |
| 海岸 | 2.41 | 2.86 | 904.57 | 896.21 |
| 阶地住宅 | 4.89 | 7.41 | 1,283.56 | 1,310.96 |
| 大型街区 | 16.60 | 16.44 | 1,995.91 | 2,064.68 |
| 果园步道 | 4.34 | 4.81 | 1,710.04 | 1,720.91 |
| 池畔聚落 | 4.98 | 5.25 | 1,182.21 | 1,151.41 |
| 林间营地 | 4.89 | 8.21 | 1,385.47 | 1,352.31 |
| 花市广场 | 8.70 | 8.43 | 1,262.00 | 1,279.41 |
| 溪谷栈桥 | 3.99 | 3.91 | 1,450.76 | 1,464.55 |
| 海滨花街 | 3.86 | 3.75 | 1,366.45 | 1,362.26 |

### R112 尾部时间和资源

每组只有八次采样，最近秩的 P95 和 P99 均为该组最大值。吞吐为 1000 除以同步读回的平均毫秒数。加载和切换为单次观察，未隔离初次着色器编译。资源列为 Three.js 计数，不代表显存字节。未在真实显卡、手机或频繁编辑过程中测试。

| 场景 | 均值 ms | P95/P99 ms | 读回帧/秒 | 绘制调用 | 三角形 | 几何体 | 纹理 | 加载 ms | 切换 ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 1,317.95 | 1,636.50 | 0.76 | 71 | 126011 | 160 | 13 | 9860 | 390 |
| 庭院 | 905.52 | 974.60 | 1.10 | 55 | 72381 | 164 | 12 | 9395 | 21 |
| 密林 | 2,455.21 | 2,506.50 | 0.41 | 52 | 321679 | 161 | 12 | 26885 | 6 |
| 海岸 | 899.07 | 925.60 | 1.11 | 36 | 48933 | 126 | 11 | 6301 | 17 |
| 阶地住宅 | 1,318.37 | 1,405.90 | 0.76 | 65 | 95179 | 146 | 10 | 9558 | 16 |
| 大型街区 | 2,081.11 | 2,890.30 | 0.48 | 157 | 327794 | 371 | 15 | 23897 | 14 |
| 果园步道 | 1,725.73 | 1,862.30 | 0.58 | 54 | 139425 | 136 | 12 | 9755 | 22 |
| 池畔聚落 | 1,156.66 | 1,245.90 | 0.86 | 69 | 98186 | 153 | 12 | 9376 | 62 |
| 林间营地 | 1,360.52 | 1,452.40 | 0.74 | 80 | 119210 | 160 | 12 | 11185 | 23 |
| 花市广场 | 1,287.84 | 1,380.30 | 0.78 | 67 | 125445 | 147 | 12 | 10048 | 9 |
| 溪谷栈桥 | 1,468.46 | 1,541.40 | 0.68 | 82 | 147987 | 192 | 12 | 16516 | 15 |
| 海滨花街 | 1,366.01 | 1,411.10 | 0.73 | 49 | 100288 | 169 | 12 | 20015 | 11 |

## 六、工程验证与复现

固定帧与计时使用下列提交。拍摄脚本从编辑器工作树读取提交号。验证和归档脚本使用 aea0172d2d76d277431188b44d81d7cb7b93bdc5。多智能体并行开展树木及海岸着色开发、证据整理和独立评审。另用本轮脚本复算 R111，结果 JSON 与已发布版本逐字节一致。增量包的基底与跨版本往返测试通过，十种异常输入均被拒绝。

| 用途 | 提交 |
| --- | --- |
| R51 Classic | e2a582f64681765fe6d34721b9de4ef37b0a43ae |
| R95 步行参考脚本 | bf787bf4d88289d8a371f60094aa9524104a827f |
| R32 历史对照 | c01fcff4de2ded228a35bcd7c82b1e838f383f8e |
| R111 对照 | 395f01bad1add08b7d3bb15130c0c59308081569 |
| R111 评审脚本 | 067b0f70be894a1092041f6885d662f5709a58f6 |
| 树木修改 | 4479f129 |
| R112 渲染候选 | e4c0d1aa1102ceb7b90a1fbe72b9bf08af258f9e |

76 个测试文件中 528 项通过。另有两项树冠测量测试通过，覆盖取样范围、分位数、通道差和跨行边界。类型检查、改动的 src 文件 ESLint 和生产构建通过。构建仍提示部分压缩后代码块超过 500 kB。评审页在 1350 × 880 和 375 × 770 两种视口下各验证 36 个机位、24 组滑动对比。同步转镜为 1920 × 1080，共 54 秒、216 帧。生产界面检查覆盖 22 个预设，按 Classic、HQ、Ultra、Classic 的顺序切换，四次都检查正面细节、步行入口和街景退出恢复。编辑器中的庭院和果园分别前进约 0.8 格和 1.2 格，退出相机误差为零。另有 25 种异常注入全部被拒绝，包括改动树种原顶点、种植矩阵、遮光表尺寸、像素、采样方式、片元程序和额外绑定。

### 恢复证据与复算

将 [R92 基底](../../artifacts/PetitMaker-R92-data.zip)、[R93 增量](../../artifacts/PetitMaker-R93-delta.zip)、[R94 增量](../../artifacts/PetitMaker-R94-delta.zip)、[R95 增量](../../artifacts/PetitMaker-R95-delta.zip)、[R96 增量](../../artifacts/PetitMaker-R96-delta.zip)、[R97 增量](../../artifacts/PetitMaker-R97-delta.zip)、[R98 增量](../../artifacts/PetitMaker-R98-delta.zip)、[R99 增量](../../artifacts/PetitMaker-R99-delta.zip)、[R100 增量](../../artifacts/PetitMaker-R100-delta.zip)、[R101 增量](../../artifacts/PetitMaker-R101-delta.zip)、[R102 增量](../../artifacts/PetitMaker-R102-delta.zip)、[R103 增量](../../artifacts/PetitMaker-R103-delta.zip)、[R104 增量](../../artifacts/PetitMaker-R104-delta.zip)、[R105 增量](../../artifacts/PetitMaker-R105-delta.zip)、[R106 增量](../../artifacts/PetitMaker-R106-delta.zip)、[R107 增量](../../artifacts/PetitMaker-R107-delta.zip)、[R108 增量](../../artifacts/PetitMaker-R108-delta.zip)、[R109 增量](../../artifacts/PetitMaker-R109-delta.zip)、[R110 增量](../../artifacts/PetitMaker-R110-delta.zip)、[R111 增量](../../artifacts/PetitMaker-R111-delta.zip)、[R112 增量](../../artifacts/PetitMaker-R112-delta.zip) 和[结果 JSON](../../artifacts/PetitMaker-R112-results.json)放入仓库的 artifacts 目录。以下 Bash 代码段在同一个 shell 中按顺序执行，从包含本报告的仓库根目录开始。使用 Python 3、Node 24、FFmpeg、ffprobe、项目依赖和支持硬链接的临时目录。复算只依赖归档和脚本，无需启动编辑器或重新评分。

归档有 776 个路径、602 份不同内容，其中 297 份复用旧包。复算结果与原 JSON 逐字节一致。重新生成 12 张图板及盲评材料，核对 24 段转镜摘要、四张步行图板和原尺寸补充观察的 24 张输入图片。附加的三个机位各含两版 Classic 和高清原图及相机记录。P7 和 P10 的原尺寸参考另存在 lens/refs 目录中，供附加图板复算。

~~~bash
set -eu
repo=$PWD
s="$repo/scripts/rendering"
a="$repo/artifacts"
base="$a/PetitMaker-R92-data.zip"
delta="$a/PetitMaker-R112-delta.zip"
previous=()
for n in {93..111}; do
  previous+=(--previous "$a/PetitMaker-R$n-delta.zip")
done
work=$(mktemp -d)
evidence="$work/evidence"
export REVIEW_ROOT="$evidence" SCENES="$evidence/twelve"
python3 "$s/check-review-delta.py"
python3 "$s/review-delta.py" verify "$base" "$delta" "${previous[@]}"
python3 "$s/review-delta.py" restore "$base" "$delta" "$evidence" "${previous[@]}"
node "$s/challenge-originals.mjs" "$evidence" 112
node "$s/verify-round112.mjs" "$evidence" >"$work/recompute.json"
cmp "$work/recompute.json" "$a/PetitMaker-R112-results.json"
for k in B G G-wide; do
  node "$s/lens102/check-pair.mjs" "$evidence/lens/"{111,112}"-$k-"{classic,hq}
  node "$s/lens102/board.mjs" "$k" 111 112 "$evidence/lens" "$evidence/lens/refs" "$work/$k.webp"
done
node "$s/verify-history102.mjs" "$evidence" "e4c0d1aa1102ceb7b90a1fbe72b9bf08af258f9e" EFCD 112 >"$work/history.json"
python3 -B - "$work" <<'PYDATA'
import json, sys
from pathlib import Path
folder = Path(sys.argv[1])
result = json.loads((folder / "recompute.json").read_text())
assert result["history"] == json.loads((folder / "history.json").read_text())
PYDATA
mkdir "$work/artifacts"
(cd "$work" && node "$s/audit-lighting90.mjs" 112)
~~~

庭院和果园的附加观察窗的统计另外使用 NumPy 和 Pillow。以下命令仅在临时目录中链接归档内的全尺寸玩家参考。

~~~bash
mkdir -p "$work/stats/artifacts"
ln -s "$evidence/lens/refs" "$work/stats/artifacts/visual-regression"
OPENBLAS_NUM_THREADS=1 python3 -B "$s/lens102/lens_stats.py" "$work/stats" "$evidence/lens" 111 112 >"$work/play.json"
~~~

### 重建图板、盲评材料、视频与交互页

在新目录中重建，保留最初的证据。参考列使用归档的 640 × 360 单格。盲评图板的字节摘要依赖字体与图像库，本轮使用 Noto Sans CJK SC。视频需要 ffmpeg 和 ffprobe，交互检查需要 Playwright 与 Chromium。交互页支持四图、两种滑动对照、像素差定位和同步放大。

~~~bash
set -eu
rebuilt="$work/rebuilt"
mkdir "$rebuilt"
for name in audit51 audit111 audit112 audit-pairs112 audit-pairs112-reverse history112 players extra-refs ratings twelve lens; do
  ln -s "$evidence/$name" "$rebuilt/$name"
done
for name in order blind-hashes native-order; do
  ln -s "$evidence/$name.json" "$rebuilt/$name.json"
done
mkdir -p "$rebuilt/trials112/probes/lens"
for n in 51 111 112; do
  ln -s "$evidence/trials112/probes/lens/$n" "$rebuilt/trials112/probes/lens/$n"
done
export REVIEW_ROOT="$rebuilt"
node "$s/audit-board.mjs" 112
node --test "$s/crowns112.test.mjs"
node "$s/crowns112.mjs" "$evidence" "$work/crowns.png"
cmp "$work/crowns.png" "$a/PetitMaker-R112-crowns.png"
node "$s/audit-board.mjs" 112 CDGK --close
for k in {A..L}; do
  cmp "$rebuilt/audit-board112/$k.json" "$evidence/audit-board112/$k.json"
done
CHECK_BLIND_HASHES=1 node "$s/blind-review.mjs" "$rebuilt" 112 "$work/blind" "$rebuilt/order.json"
node "$s/review95.mjs" --round=112 "$rebuilt" "$work/recompute.json" "$work/site"
node "$s/check-review95.mjs" --round=112 "$work/site/PetitMaker-R112-review.html"
node "$s/native-pairs112.mjs" "$rebuilt" "$work/native"
node "$s/lens-compare.mjs" "$evidence" 112 "$work/lens.html"
node "$s/check-lens-compare.mjs" "$work/lens.html" 112
node "$s/history-board102.mjs" "$rebuilt" "e4c0d1aa1102ceb7b90a1fbe72b9bf08af258f9e" "$work/history.webp" 112
node "$s/audit-reel.mjs" 112 ABCDEFGHIJKL "$work/reel.mp4"
~~~

### 从归档重新整理公开证据

这一步可选。从还原目录按清单选取固定帧、原始计时、额外机位和遮光记录，再从重建图板提取玩家参考单格。ZIP 时间戳可能不同，以下核对归档成员的内容。

~~~bash
set -eu
python3 -B "$s/stage-round112.py" "$evidence" "$work/public"
node "$s/stage-reference112.mjs" "$rebuilt" "$work/public"
diff -qr "$evidence" "$work/public"
python3 "$s/review-delta.py" pack "$base" "$work/new-delta.zip" "$work/public" "${previous[@]}"
~~~

### 再次拍摄和正式计时

复拍需要两个已安装依赖的独立工作树。将绝对路径变量 prev 和 next 分别指向 395f01ba 和 e4c0d1aa。在两个终端依次运行 npm run dev -- --host 127.0.0.1 --strictPort --port 5370 和 npm run dev -- --host 127.0.0.1 --strictPort --port 5371。拍摄脚本使用包含本报告的版本。历史对照另从渲染工作树读取固定摘要的 capture.mjs。复拍会产生新的计时与评审顺序，不能与归档原件混用。计时期间停下其他渲染、构建和测试。

~~~bash
set -eu
test "$(git -C "$prev" rev-parse HEAD)" = 395f01bad1add08b7d3bb15130c0c59308081569
test "$(git -C "$next" rev-parse HEAD)" = e4c0d1aa1102ceb7b90a1fbe72b9bf08af258f9e
out="$work/recapture"
mkdir -p "$out/twelve"
for name in players extra-refs audit51 audit111; do
  ln -s "$evidence/$name" "$out/$name"
done
cp "$evidence"/twelve/?.json "$out/twelve/"
cp "$s/twelve-views.json" "$out/twelve/views.json"
export REVIEW_ROOT="$out" SCENES="$out/twelve"
export PREVIOUS_URL=http://127.0.0.1:5370 EDITOR_URL=http://127.0.0.1:5371
export NODE_DISABLE_COMPILE_CACHE=1 WIDTH=1280 HEIGHT=720 QUALITY=full WARM_SMALL=1 START_POSED=1 SAMPLES=1
t="$out/trials112"
mkdir -p "$t/source" "$t/probes/weather/112" "$t/probes/lens"
ln -s "$evidence/trials112/probes/weather/111" "$t/probes/weather/111"
for n in 51 111; do
  ln -s "$evidence/trials112/probes/lens/$n" "$t/probes/lens/$n"
done
cd "$next"
git diff --exit-code HEAD -- src public
git diff --exit-code 17e7b239 HEAD -- src/assets public src/config/catalog
node "$s/audit-saves.mjs" "$out/catalog"
for k in G C D K; do
  TRAIL_RENDERER_ROOT="$next" TRAIL_SOURCE="" STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_TRAIL=1 MODES=classic,hq TRAIL_VIEW_JSON="$(node -p "JSON.stringify(require('$s/trail-views95.json')['$k'])")" node "$s/capture.mjs" "$t/probes/lens/112" "$k" trail
done
node "$s/audit-board.mjs" 112 CDGK --close
mkdir -p "$out/lens"
for k in G B G-wide; do
  for mode in hq classic; do
    ln -s "$evidence/lens/111-$k-$mode" "$out/lens/111-$k-$mode"
    MODE="$mode" node "$s/lens102/capture.mjs" "$k" "$out/lens/112-$k-$mode"
  done
  node "$s/lens102/check-pair.mjs" "$out/lens/"{111,112}"-$k-"{classic,hq}
done
STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_SETTLE=1 MODES=classic,hq CHECK_ROADS=1 CHECK_LOD=1 MOVIE_VIEW=medium VIDEO_SECONDS=2 VIDEO_FPS=4 SWEEP=8 node "$s/capture.mjs" "$out/audit112" JBEFCGDKLHIA audit
node "$s/audit-board.mjs" 112
node "$s/audit-tree-geometry.mjs" --captures="$out/audit112" >"$out/trees.json"
STRICT_CATALOG=1 STRICT_NORMALS=1 MODES=classic,hq CHECK_SOURCE=1 node "$s/capture.mjs" "$out/first" EFBGACJKDLIH medium
cp "$out/first/"?-sources.json "$t/source/"
node "$s/audit-buried-batches.mjs" "$t/source"
node "$s/audit-local-terrain.mjs" "$t/source" >"$t/source/local.json"
node "$s/audit-margin-terrain.mjs" "$t/source" >"$t/source/margin.json"
STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_SETTLE=1 MODES=night,sunset,snow,ungraded,hq node "$s/capture.mjs" "$t/probes/weather/112" J focus
node "$s/audit-market-weather.mjs" "$t/probes/weather" 112
node "$s/blind-review.mjs" "$out" 112 "$out/blinded" "$out/order.json"
node "$s/native-pairs112.mjs" "$out" "$out/native"
node "$s/check-photo-walk.mjs"
TRAIL_UI=1 TRAIL_MAP=G TRAIL_VIEW_JSON="$(node -p "JSON.stringify(require('$s/trail-views95.json').G)")" node "$s/check-photo-walk.mjs"
CHECK_SETTLE=1 CHECK_ROADS=1 PAIRS=8 node "$s/audit-pairs.mjs" 112 "$prev" AFEGIBDJLKHC
CHECK_SETTLE=1 REVERSE_CLIENTS=1 PAIRS=8 node "$s/audit-pairs.mjs" 112 "$prev" FCDG
~~~

在相同端口重新启动两端服务后，按同一换序设置测余下八景。

~~~bash
cd "$next"
CHECK_SETTLE=1 REVERSE_CLIENTS=1 PAIRS=8 node "$s/audit-pairs.mjs" 112 "$prev" AEIBJLKH
~~~

### 复拍历史对照

正式计时结束后，在 5373 端口启动 R32 的干净工作树，绝对路径记为 OLD32。R112 保持使用 5371 端口。历史复测复用上面新拍的 R112 中景做校验，运行期间暂停其他渲染和构建。

~~~bash
set -eu
test "$(git -C "$OLD32" rev-parse HEAD)" = c01fcff4de2ded228a35bcd7c82b1e838f383f8e
node "$s/history-pairs102.mjs" "$out" "$OLD32" "$next" EFCD 112
node "$s/verify-history102.mjs" "$out" "e4c0d1aa1102ceb7b90a1fbe72b9bf08af258f9e" EFCD 112 >"$out/history.json"
~~~

另在干净的 R112 渲染工作树运行测试和生产构建。界面检查需要将生产构建通过 Vite preview 运行在 127.0.0.1 的 5187 端口，检查脚本从包含本报告的工作树读取。

~~~bash
cd "$next"
npm run test:run -- --fsModuleCache=false --maxWorkers=1 --testTimeout=180000 --hookTimeout=180000 src/__tests__/view/map3d src/__tests__/spec/interface/{one-view.test.tsx,scene-views.test.ts,scene-chrome.test.tsx}
node_modules/.bin/tsc -p src/__tests__/tsconfig.json
git diff --name-only -z 434a27b2 HEAD -- 'src/*.ts' 'src/*.tsx' | xargs -0 node_modules/.bin/eslint
npm run build
~~~

另开终端，在 next 工作树运行 npm run preview -- --host 127.0.0.1 --port 5187 --strictPort。回到原 shell 后执行以下检查。

~~~bash
cd "$next"
PROD_ROUND=112 node "$s/check-street-production.mjs"
cd "$repo"
~~~

本轮候选图板、视频、交互页、构建差分、结果和增量证据在当前云端工作区可用。候选网页 ZIP 在内存中打包并与撤回前的候选 dist 逐文件验证，SHA-256 为 819fe09eedfa596970c1e1e4973884eadc4f476dfdff2ba47e335ae7534a41a0。可从 [R92 构建基底](../../artifacts/PetitMaker-R92-web.zip) 和 [R112 构建差分](../../artifacts/PetitMaker-R112-web.zip.zst) 恢复，构建差分的校验值见下表。本轮通过硬链接复用了 408 个相同静态资源和 168 个相同的临时采集文件。本轮交互页、视频、增量证据、图板、生产检查截图等通过工作区链接指向临时卷。迁移时须复制链接指向的实际内容并收齐此前的基底及差分。卷释放后链接将失效。本地工作副本的恢复命令见 /workspace/scratch/r112/recovery.md。未删除旧版正式交付包。

~~~bash
set -eu
cd "$repo"
zstd -d --long=28 --patch-from=artifacts/PetitMaker-R92-web.zip artifacts/PetitMaker-R112-web.zip.zst -o "$work/PetitMaker-R112-web.zip"
sha256sum "$work/PetitMaker-R112-web.zip"
~~~

## 七、交付文件

| 文件 | MiB | SHA-256 |
| --- | --- | --- |
| PetitMaker-R112-B.webp | 0.68 | `4d39a943d0841a3021736341fce5819e64eaeeec0c6d7d2de163c5430895d103` |
| PetitMaker-R112-G-wide.webp | 0.50 | `ad365e3303459aef5b5e2fa06308507d0c0f73d731f4105dda4f93f27a630090` |
| PetitMaker-R112-G.webp | 0.45 | `106e404443ab0e74aa49ce82236d706b59c5b784f25ac3d04e3e36789a0d7c99` |
| PetitMaker-R112-crowns.png | 1.31 | `ec85c201b0f40f937dc36b955f87d4e6472989e3766c8a1d71356deef6f37707` |
| PetitMaker-R112-delta.zip | 60.58 | `9cd625eeb5215b03d292dff5b9ab2c8e1672d63f68d40aaadf100548b124f616` |
| PetitMaker-R112-history.webp | 1.50 | `b82ac194d051ce3d25aae96a0d3687bf629d99d8f569b20d5bd3c2cc68027292` |
| PetitMaker-R112-lens.html | 8.43 | `4f80ade88c44a94a8c389fbeeae10cc5201244f464d0038ce5d196a2715f1c90` |
| PetitMaker-R112-lighting.png | 1.48 | `d3860661aa077b0fcb3930685cbea33ee0e005839cf97e0ee7d3d0786f42e495` |
| PetitMaker-R112-reel.mp4 | 20.50 | `7188a04b5820b217e42602adc4bb4fc669909dc60e49f518ebcaee529b094ffe` |
| PetitMaker-R112-results.json | 0.27 | `f6af0617f63827ebbeffe76abd4dde575ba669dc46748cf79dc690822cf533a9` |
| PetitMaker-R112-review.html | 15.69 | `e9e58ba23916c4ce75ea6223b0c1ff109dd342b8dda2fc6d3ce3f2945e5427f5` |
| PetitMaker-R112-web.zip.zst | 2.32 | `0b48549226d2c757f091787a21ec07cad39346d4e9306ad92f9ef8ea8aeda7f0` |

## 后续验证

密林在本次复评中最低。下一轮先检查树冠外轮廓、树根与草面的衔接，以及同种树重复的明暗分布。保留原模型和放置数据，用密林玩家构图、栈桥银杏和果园逆光做对照。先核对哪些顶点的全部受光输入确实相同，再决定能否复用光照结果。对候选单独测时，保持完整档画质和材料审计。
