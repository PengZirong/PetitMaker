# R111　树冠计算、黄叶背光与海岸波形

独立盲评中，R110 均分 63.59，R111 均分 63.85。2 景上升，0 景下降，10 景同分。最高为溪谷栈桥 66.86，最低为果园步道 58.83。0/12 达到 95 分。完整档首轮十二景的中位耗时之和变化 -0.28%，96 对中有 48 对更快。换序复测十二景变化 -1.57%，96 对中有 54 对更快。

各景合并两批后，十二景中位耗时之和从 18,224.15 ms 到 18,212.10 ms，变化 -0.07%，R111 在 102/192 对中更快。

日间岛脚的强白带明显减弱，近浪仍有一段过直。栈桥黄叶背阴面恢复部分暖色。树木片元着色改为复用树皮标记通道和已有间接光，减少一个插值标量和五处片元平滑过渡。海面反射与卷浪共享两道低频波的相位，原水面采样、地形和交互边界不变。

[交互评审页](../../artifacts/PetitMaker-R111-review.html) · [转镜对照](../../artifacts/PetitMaker-R111-reel.mp4) · [局部差异图](../../artifacts/PetitMaker-R111-lighting.png) · [实测数据](../../artifacts/PetitMaker-R111-results.json) · [构建差分](../../artifacts/PetitMaker-R111-web.zip.zst)

## 一、十二景独立复评

四列依次为其他存档的玩家实机、R51 Classic、R110 高清、R111 高清。后三列固定同一存档、相机与时钟，渲染尺寸 1280 × 720。A 至 D 每景两机位，其余每景三机位，共 32 组。玩家图用来判断空间尺度、配色和质感，无法做逐像素配准。

正式评审材料将两版静图和对应转镜逐景随机分配到 X、Y 列，图板固定保留实机和原版两列。每景一张图板，每格 640 × 360，转镜每版两秒，每秒四帧，合计 24 段、192 帧。评审前未提供版本对应关系与历史分数。保留所有分项与文字理由。两版在本轮重评，不能与上一轮不同评审直接相减。四处沿用的步行视角单独列示，不纳入固定场景评分。

| 机位对照 | R110 | R111 | 分差 | R111 匿名列 | 评审首项建议 |
| --- | --- | --- | --- | --- | --- |
| [A 河谷](../../artifacts/visual-regression/audit-board111/A.webp) | 66.13 | 66.13 | +0.00 | X | 加强桥下阴影和河底卵石的层次 |
| [B 庭院](../../artifacts/visual-regression/audit-board111/B.webp) | 60.85 | 60.85 | +0.00 | X | 减弱果树暗部的黑色，补出枝叶轮廓 |
| [C 密林](../../artifacts/visual-regression/audit-board111/C.webp) | 60.26 | 60.26 | +0.00 | X | 调整树冠边缘叶片的朝向与伸出长度，留出细小透光缝 |
| [D 海岸](../../artifacts/visual-regression/audit-board111/D.webp) | 63.96 | 65.60 | +1.64 | X | 强化浅水折射和湿沙颗粒，避免亮沙发白 |
| [E 阶地住宅](../../artifacts/visual-regression/audit-board111/E.webp) | 61.91 | 61.91 | +0.00 | X | 细化草皮与土壁交界的草叶层次 |
| [F 大型街区](../../artifacts/visual-regression/audit-board111/F.webp) | 64.70 | 64.70 | +0.00 | X | 给直干树添加分叉与根部扩张并细化树冠外缘 |
| [G 果园步道](../../artifacts/visual-regression/audit-board111/G.webp) | 58.83 | 58.83 | +0.00 | X | 增加果树根部和分支造型，让叶簇局部遮住果柄 |
| [H 池畔聚落](../../artifacts/visual-regression/audit-board111/H.webp) | 65.36 | 65.36 | +0.00 | Y | 给花团补出可辨的边缘花瓣与细枝 |
| [I 林间营地](../../artifacts/visual-regression/audit-board111/I.webp) | 65.21 | 65.21 | +0.00 | Y | 软化土路边界并增加踩踏纹理 |
| [J 花市广场](../../artifacts/visual-regression/audit-board111/J.webp) | 63.65 | 63.65 | +0.00 | Y | 给花冠边缘增加散开的花瓣和叶片 |
| [K 溪谷栈桥](../../artifacts/visual-regression/audit-board111/K.webp) | 66.86 | 66.86 | +0.00 | Y | 让岸缘草皮更厚并减少等距折角 |
| [L 海滨花街](../../artifacts/visual-regression/audit-board111/L.webp) | 65.33 | 66.81 | +1.48 | X | 让树冠外围花簇更松散并补出枝条 |

按九项指标加权，单项满分 10 分。每列分别排除不可见项，再以可见项的加权平均乘以 10，四舍五入到百分制小数点后两位。下表仅在两版均可见的场景内取分项平均。Classic 作为原始资产和构图基线，未参加匿名版本评分。

| 指标 | 权重 | 可见景数 | R110 | R111 |
| --- | --- | --- | --- | --- |
| 地形与草皮 | 15% | 12 | 6.47 | 6.47 |
| 植被与树木 | 20% | 12 | 6.05 | 6.05 |
| 水体与瀑布 | 15% | 12 | 5.97 | 6.09 |
| 建筑与物体 | 15% | 11 | 6.45 | 6.45 |
| 光照与阴影 | 15% | 12 | 6.67 | 6.67 |
| 色彩与材质 | 8% | 12 | 6.48 | 6.50 |
| 相机与空间 | 5% | 12 | 7.20 | 7.25 |
| 环境氛围 | 4% | 12 | 6.58 | 6.64 |
| 动态表现 | 3% | 12 | 5.93 | 6.00 |

海岸从 63.96 分提高至 65.60，海滨花街从 65.33 提高至 66.81。固定机位与转镜的评审认为，两景的远海波纹与岛岸衔接更自然。原尺寸评审也偏好新版海岸步行机位，认为中景反射增加了水面的纵深。另七组原尺寸观察均为平手。近岸还有平行亮带，树冠成团、树根生硬、路岸切边和植被动态偏弱的问题仍然可见。栈桥黄叶的通道差已变化，但未获得额外偏好票。

## 二、沿用四处步行机位

从 3D 自由视角将画心对准路面、桥面或近岸水面，从“标定”选择“从这里逛”。R111 使用与 R110 相同的[起始视角](../../scripts/rendering/trail-views95.json)，独立选择落脚点。对照使用 R110 已归档的实拍，另保留 R51 在同一落脚点回放的原版照片。

逐项核对三版的投影和视图矩阵、存档物件数、镜头方向、时钟及落脚方案。眼高为站立面上方 1.3 格。R111 的两种模式共八次退出相机记录均还原，两版 Classic 在四处机位与 R51 的 PNG 逐字节相同。下表记录 R111 的三次选点查询，单位为毫秒，可能包含首次碰撞索引构建，不含绘制。像素差取 R110 和 R111 高清画面。

| 步行机位 | 眼位 x、y、z | 俯角 | Classic 三次 | 高清三次 | 变化像素 | 最大通道差 |
| --- | --- | --- | --- | --- | --- | --- |
| [C 密林](../../artifacts/visual-regression/audit-board111/C-trail.webp) | -23.24 / 1.38 / -19.72 | 6.40° | 71.70 / 2.80 / 1.80 | 1.80 / 6.10 / 2.00 | 476,051 | 70 |
| [D 海岸](../../artifacts/visual-regression/audit-board111/D-trail.webp) | -14.82 / 1.38 / 56.37 | 3.42° | 33.30 / 2.20 / 1.40 | 1.80 / 1.50 / 1.00 | 107,909 | 91 |
| [G 果园步道](../../artifacts/visual-regression/audit-board111/G-trail.webp) | -25.70 / 1.38 / -22.45 | 6.40° | 24.30 / 1.10 / 0.70 | 1.20 / 0.60 / 0.60 | 334,309 | 73 |
| [K 溪谷栈桥](../../artifacts/visual-regression/audit-board111/K-trail.webp) | -21.28 / 1.38 / -23.00 | 0.74° | 18.10 / 2.10 / 2.10 | 2.20 / 1.20 / 1.20 | 218,347 | 69 |

### 原尺寸补充观察

另一位独立评审查看八组原尺寸静帧。沿用阶地住宅、池畔聚落、溪谷栈桥近景，河谷中景，密林玩家构图，海岸与溪谷栈桥步行镜头。另保留庭院玩家构图，观察门前台阶和路口。八处均与 R110 的补充观察机位一致。每组含一张玩家参考和两版各自的高清画面。评审前分别打乱两版的顺序。这项观察只用于判断局部水体、光照与空间层次，不重算正式成绩。

| 机位 | X / Y | 偏好 | 理由 | 主要问题 |
| --- | --- | --- | --- | --- |
| 阶地住宅近景 | R110 / R111 | 持平 | 屋顶明暗、石路质感和右侧水纹都很接近。 | 草丛边缘有碎点，台地侧壁的纹理重复明显。 |
| 河谷中景 | R110 / R111 | 持平 | 远岸亮边略有差别，河面、瀑布与林地的整体观感相当。 | 远处草地发糊，草簇却很锐利，显得零碎。 |
| 池畔聚落近景 | R110 / R111 | 持平 | 两级水帘的明暗、水面光纹和树影看不出明显优劣。 | 下层瀑布两端切边生硬，水帘竖纹偏糊。 |
| 溪谷栈桥近景 | R111 / R110 | 持平 | 桥面光影、岸边水色和瀑布白沫的表现相近。 | 上游水面细节很少，与下游密集的光纹衔接突兀。 |
| 庭院玩家构图 | R110 / R111 | 持平 | 门廊暖光、瓦片阴影和路面细节没有明显差别。 | 卵石纹样重复，路边石块被直线截断。 |
| 密林玩家构图 | R111 / R110 | 持平 | 金色树冠的高光与绿树背阴面的层次相当。 | 金色树冠的叠层轮廓过于雷同，近处果实棱角明显。 |
| 海岸步行 | R111 / R110 | R111 | X 的中景海面有可辨的明暗波纹，水面纵深更清楚，Y 显得平。 | 海浪仍呈平行色带，近岸白沫缺少破碎细节。 |
| 溪谷栈桥步行 | R111 / R110 | 持平 | 近处木桥、两侧树冠与水面反光的观感相近。 | 近景桥板纹理模糊，栏杆和树冠轮廓有细锯齿。 |

## 三、原始材质与存档

图鉴及原资产对照 17e7b239 与 R51。十二份公开测试存档有 170 种条目、7,224 个放置项，其中有 3,908 个道路格、3,316 个模型实例。核对加载、Classic、高清、恢复 Classic 的记录，规范化临时 UUID 后保留引用关系。未将私人蓝图纳入公开测试证据。

核对 325 组模型、56 组树木数据、169 组受光绑定和 15 批道路，包含材质和纹理引用、模型顶点及法线、涂装、道路 UV、物件摆放和恢复状态。R110 与 R111 各 32 张固定机位 Classic 合计 64 张与 R51 的 PNG 字节一致。复算还校验 R51 的原始像素、相机和旧版资产绑定的固定摘要，避免两版一起改动仍被判为一致。

[水面属性](../../scripts/rendering/verify-wake-streams107.mjs)沿用 R110 的独立重建摘要。两版高清逐景核对归一化单字节波纹流、分块清单、顶点几何与流向。十二份结果与本轮重新复算的 R110 水面摘要一致。树皮标记只在着色器的插值通道中携带额外光照信息。测试遍历图鉴两档树木，要求每个三角形的原始树皮标记一致。

逐格核对 283,920 格地形，14 批地表被完全遮盖，3 批为大型街区的底层补面。每个存档按原版和高清两组进行核对，24 组地块检查各拒绝两项异常。下表中的高清变化像素是逐景所有正式机位的总数。它反映画面差异，资产身份由上述记录和原始摘要单独检查。

| 场景 | 物件组 | 树木流 | 受光绑定 | 道路批次 | 高清变化像素 | 最大差值 |
| --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 15 | 5 | 9 | 1 | 349,301 | 99 |
| 庭院 | 15 | 3 | 10 | 1 | 156,913 | 64 |
| 密林 | 12 | 5 | 9 | 1 | 1,026,870 | 64 |
| 海岸 | 8 | 1 | 5 | 0 | 398,187 | 117 |
| 阶地住宅 | 16 | 0 | 13 | 1 | 48,567 | 64 |
| 大型街区 | 151 | 12 | 37 | 5 | 510,928 | 108 |
| 果园步道 | 15 | 6 | 11 | 1 | 1,577,250 | 74 |
| 池畔聚落 | 16 | 5 | 12 | 1 | 353,210 | 74 |
| 林间营地 | 16 | 3 | 12 | 1 | 883,378 | 68 |
| 花市广场 | 25 | 5 | 21 | 1 | 199,691 | 74 |
| 溪谷栈桥 | 16 | 5 | 13 | 1 | 484,214 | 72 |
| 海滨花街 | 20 | 6 | 17 | 1 | 511,487 | 101 |

### J 花市广场

三个机位各三个铺装检查框合计 99,274 个像素，R111 高清与 R110 高清相差 0 个。近景另取门面、柜台、招牌、花坛、横路和路口六框，每种模式检查 131,309 个位置。两套区域有重叠，不能直接相加。各框均检查零差异，整帧变化点单列。

| 模式 | 全帧变化点 | 门面 | 柜台 | 招牌 | 花坛 | 横路 | 路口 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| night | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| sunset | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| snow | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ungraded | 69370 | 0 | 0 | 0 | 0 | 0 | 0 |
| hq | 76077 | 0 | 0 | 0 | 0 | 0 | 0 |

## 四、附加视角与固定区域测量

### 庭院与果园的 Play 视角

[原尺寸滑动对比](../../artifacts/PetitMaker-R111-lens.html) · [庭院门廊](../../artifacts/PetitMaker-R111-B.webp) · [果园人物尺度](../../artifacts/PetitMaker-R111-G.webp) · [果园双树间距](../../artifacts/PetitMaker-R111-G-wide.webp)

三张附加图板使用玩家参考原图和两版各自进入 Play 后的实拍，分别校验同一机位的相机矩阵与存档摘要。本轮三处的两版 Classic 图像逐字节相同，合并展示。高清对照分别保留两版原图。附加机位不参与盲评。

### 海岸白带与栈桥黄叶

[原尺寸裁片](../../artifacts/PetitMaker-R111-coast.png)取自 2 秒时的步行镜头，两组均复核存档、矩阵、投影、绘制量与基准图。坐标取左上含、右下不含。使用 8 位 sRGB 通道加权值 Y = 0.299R + 0.587G + 0.114B。先逐列取最大值，再找跨过固定阈值的最长连续段。海面纹理用同一行相隔 8 像素的 Y 绝对差均值衡量。[测量脚本](../../scripts/rendering/coast111.mjs)从原始 PNG 复算并逐格核对裁片。

| 检查区 | 指标 | R110 | R111 |
| --- | --- | ---: | ---: |
| 海岸岛脚 (32,319) 至 (900,354) | Y 超过 215 的最长连续列数 | 868 | 0 |
| 同上 | 各列峰值的 P90 减 P10 | 2.484 | 25.095 |
| 海面 (80,355) 至 (860,374) | 间隔 8 像素的平均差 | 0.193 | 1.206 |
| 同上 | 平均 Y | 159.749 | 149.659 |
| 近浪 (160,389) 至 (490,406) | Y 超过 209 的最长连续列数 | 223 | 176 |
| 同上 | 峰值超过 193 的总列数 | 255 | 215 |
| 同上 | 像素 Y 的 P95 | 219.129 | 215.830 |
| 栈桥黄叶下层 (74,233) 至 (302,285) | 红减绿的平均值 | −0.612 | 7.169 |
| 栈桥树干 (155,341) 至 (221,450) | 平均 Y | 81.874 | 84.393 |

远岛脚仍存在浅色边缘，只有最亮的连续白带消失。海面纹理增强的同时，平均亮度下降约 10。近浪亮段缩短 47 列，但离试验预设的 170 列上限还差 6 列。浪峰覆盖也变窄了，不能把所有亮度下降都视为改进。黄叶暗部恢复暖色，栈桥树干亮度也略高。以上检查不能代替整景评分或动态观察。

### 同机位的整帧绘制量

从证据包 audit110 和 audit111 的逐帧记录中，对比 32 个高清机位的绘制调用、三角形、几何体和纹理数量。四项均相同的有 32 个机位，存在变化的有 0 个机位。整帧还包括地面和建筑。资源计数不能证明原资产身份，因此另行检查绑定。

### 树木间遮光

[遮光表校验](../../scripts/rendering/verify-grove97.mjs)逐一核对原模型顶点、变换摘要、采样器、绑定对象和已链接的着色器。通过独立的邻树配对算法复算每个字节，并校验 R92 保留的资产摘要。共 11 张表，1,096,128 字节，2,567 个方向通道非零。树木顶点共有 21 处绑定。

### 局部变化

下表沿用既有七个 400 × 200 像素观察窗，及[机位清单](../../scripts/rendering/details104.mjs)中的庭院玩家构图的门前石路和路口，左上角坐标为 (456, 286)。八处窗口均沿用 R110 机位与坐标。果园近景和花市侧景继续用于局部观察。明度按 RGB 三通道乘以 0.2126、0.7152、0.0722 求和。离线页的差异图从无损 PNG 取每 2 × 2 区域的最大通道差，WebP 只用作查看。

| 机位 | 变化点 | 通道差至少 8 | 最大通道差 | 明度均值变化 |
| --- | --- | --- | --- | --- |
| B-player | 0 | 0 | 0 | +0.000 |
| E-focus | 0 | 0 | 0 | +0.000 |
| A-medium | 27423 | 2384 | 19 | +0.295 |
| H-focus | 0 | 0 | 0 | +0.000 |
| K-focus | 0 | 0 | 0 | +0.000 |
| G-focus | 58425 | 8356 | 17 | +0.706 |
| C-player | 60394 | 6041 | 16 | +0.460 |
| J-side | 0 | 0 | 0 | +0.000 |

### 同机位画面统计

逐帧从无损 PNG 计算，结果 JSON 中的 metrics 包含 36 个机位、三版共 108 帧。每帧提供 RGB、明度、HSV 饱和度的 16 档直方图。下表只对正式机位求等权平均，同一格按 R110 / R111 排列。局部对比为水平和竖直两侧邻点的平均绝对明度差。边缘指横纵两侧差构成的向量长度至少 24。高频残差是中心与上下左右均值的绝对差。绿色占比指 G 同时高出 R、B 超过 8 的像素比例，无法直接换算植被覆盖。未按画面明暗推断实际阴影覆盖，也未对不同存档的玩家图套用像素相似度评分。

| 场景 | 平均明度 | 平均饱和度 % | 局部对比 | 边缘 % | 高频残差 | 绿色 % |
| --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 138.317 / 138.437 | 45.670 / 45.545 | 5.611 / 5.589 | 10.083 / 10.055 | 1.818 / 1.813 | 73.896 / 73.714 |
| 庭院 | 150.988 / 150.952 | 40.941 / 40.917 | 5.967 / 5.960 | 12.308 / 12.314 | 1.925 / 1.924 | 68.992 / 68.946 |
| 密林 | 126.155 / 126.452 | 45.066 / 44.818 | 7.123 / 7.071 | 12.726 / 12.576 | 2.461 / 2.445 | 54.330 / 53.617 |
| 海岸 | 161.846 / 161.602 | 41.816 / 41.817 | 4.190 / 4.184 | 6.331 / 6.323 | 1.327 / 1.328 | 43.024 / 42.969 |
| 阶地住宅 | 146.949 / 146.871 | 40.027 / 40.067 | 4.868 / 4.874 | 8.841 / 8.869 | 1.654 / 1.656 | 63.983 / 64.001 |
| 大型街区 | 140.580 / 140.541 | 46.870 / 47.003 | 6.361 / 6.366 | 12.272 / 12.286 | 2.230 / 2.232 | 52.062 / 52.103 |
| 果园步道 | 115.420 / 115.862 | 44.604 / 44.100 | 5.607 / 5.537 | 8.813 / 8.657 | 1.881 / 1.860 | 64.452 / 63.792 |
| 池畔聚落 | 138.091 / 138.140 | 43.868 / 43.838 | 5.577 / 5.575 | 9.848 / 9.862 | 1.772 / 1.772 | 72.409 / 72.325 |
| 林间营地 | 128.003 / 128.114 | 46.452 / 46.437 | 5.638 / 5.635 | 9.610 / 9.594 | 1.952 / 1.950 | 70.738 / 70.262 |
| 花市广场 | 145.950 / 145.910 | 38.108 / 38.137 | 8.557 / 8.551 | 18.366 / 18.378 | 2.714 / 2.714 | 47.746 / 47.695 |
| 溪谷栈桥 | 137.651 / 137.810 | 43.818 / 43.825 | 5.711 / 5.708 | 10.092 / 10.101 | 1.927 / 1.926 | 66.659 / 66.359 |
| 海滨花街 | 152.058 / 151.950 | 37.666 / 37.738 | 6.457 / 6.455 | 12.514 / 12.510 | 2.124 / 2.125 | 44.237 / 44.182 |

## 五、完整档性能

Chromium 的 ANGLE Vulkan SwiftShader 软件光栅化，1280 × 720，时钟固定为 2 秒，完整档，Ultra 关闭。渲染后同步读回一个像素，单位为毫秒，越短越好。Classic 为上版恢复原版后采样，并与 R51 对照。读回等待包含队列与驱动成本，不能代表实体显卡帧率。

### 计时口径与对照

本轮完整档先正序、再换序，记录每次耗时与两版在每对中的次序。共 576 次当轮对照，另与 R32 测 48 次，合计 624 次。R110 的花市同版本对照已展示两个相同进程的中位耗时可随启动次序变化。本轮不扣除旧版测得的偏差，不排除慢样本，也不套用固定误差率。建议优先看两批方向是否一致、逐对变化和更快对数。

### R111 与 R110 交替采样

每景停稳后采八对高清，再采八次 Classic，首轮共 288 个计时。第二轮交换浏览器启动顺序和每景首对的测量次序。换序首批为大型街区、密林、海岸与果园，共 96 次。另八景也预先安排复测，共 192 次，两批各含 192 次高清和 96 次 Classic 计时，另有 48 次 R32 历史复测，共 624 次。花市的同版本对照另计 32 次。首轮十二景的中位耗时之和变化 -0.28%，96 对中有 48 对更快。换序复测十二景变化 -1.57%，96 对中有 54 对更快。

上述四景首轮与换序的中位耗时之和变化分别为 -0.39% 和 -2.04%。另八景变化为 -0.22% 和 -1.26%。后八景使用独立进程复测，结果见 followup。合并的复测数据见 allReverse。

首测 Classic、R110、R111 的场景中位耗时之和分别为 10,854.95、18,109.05、18,057.50 毫秒。十二景换序复测分别为 11,845.65、19,396.75、19,091.80 毫秒。首测中位耗时下降的有庭院、密林、海岸、池畔聚落。增加的有河谷、阶地住宅、大型街区、果园步道、林间营地、花市广场、溪谷栈桥、海滨花街。“去一对范围”逐一去掉一对再重算变化率。若范围不跨零，表示这批数据的变化方向对单个样本不敏感，不能排除跨批次调度波动。

| 场景 | Classic | R110 | R111 | 变化 | 更快对数 | 去一对范围 | 复测 R110 | 复测 R111 | 复测变化 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A 河谷 | 673.05 | 1,306.60 | 1,374.90 | +5.23% | 2/8 | +4.31% 至 +6.16% | 1,339.00 | 1,327.10 | -0.89% |
| B 庭院 | 445.25 | 889.00 | 859.60 | -3.31% | 7/8 | -3.62% 至 -2.99% | 1,075.55 | 1,070.90 | -0.43% |
| C 密林 | 1,628.80 | 2,535.45 | 2,496.15 | -1.55% | 5/8 | -1.75% 至 -1.35% | 2,539.60 | 2,510.40 | -1.15% |
| D 海岸 | 459.05 | 918.50 | 900.55 | -1.95% | 5/8 | -2.82% 至 -1.08% | 1,048.75 | 1,048.50 | -0.02% |
| E 阶地住宅 | 650.20 | 1,307.75 | 1,341.15 | +2.55% | 2/8 | +2.25% 至 +2.85% | 1,578.95 | 1,610.90 | +2.02% |
| F 大型街区 | 1,864.05 | 1,952.75 | 1,975.45 | +1.16% | 3/8 | -1.44% 至 +3.78% | 2,113.05 | 2,108.35 | -0.22% |
| G 果园步道 | 1,019.85 | 1,737.00 | 1,743.75 | +0.39% | 4/8 | +0.06% 至 +0.72% | 2,019.80 | 1,896.15 | -6.12% |
| H 池畔聚落 | 681.30 | 1,665.20 | 1,301.10 | -21.87% | 5/8 | -27.63% 至 -15.27% | 1,126.70 | 1,136.35 | +0.86% |
| I 林间营地 | 769.90 | 1,335.30 | 1,336.45 | +0.09% | 4/8 | -0.21% 至 +0.38% | 1,582.40 | 1,765.30 | +11.56% |
| J 花市广场 | 685.50 | 1,276.20 | 1,278.85 | +0.21% | 4/8 | -0.70% 至 +1.09% | 1,667.20 | 1,531.15 | -8.16% |
| K 溪谷栈桥 | 807.25 | 1,531.40 | 1,717.15 | +12.13% | 3/8 | +10.75% 至 +13.52% | 1,468.20 | 1,453.55 | -1.00% |
| L 海滨花街 | 1,170.75 | 1,653.90 | 1,732.40 | +4.75% | 4/8 | -14.11% 至 +23.98% | 1,837.55 | 1,633.15 | -11.12% |

按变化率保留两位小数判断方向。全部十二景中，两次均快的有 C 密林、D 海岸、B 庭院。两次均慢的有 E 阶地住宅、I 林间营地。结果方向改变或至少一次持平的有大型街区、果园步道、河谷、花市广场、海滨花街、溪谷栈桥、池畔聚落。

### 两批合并的完整档耗时

各景合并两批后，十二景中位耗时之和从 18,224.15 ms 到 18,212.10 ms，变化 -0.07%，R111 在 102/192 对中更快。每景各版均取 16 次耗时的中位数，先计算变化率再四舍五入。计时单位为毫秒。

两批中位耗时均下降的场景为庭院、密林、海岸。两批均上升的场景为阶地住宅、林间营地。其余场景的方向不稳定。

| 场景 | Classic | R110 | R111 | 变化 | 更快 |
| --- | ---: | ---: | ---: | ---: | ---: |
| A 河谷 | 742.6 | 1,322.5 | 1,340.8 | +1.38% | 6/16 |
| B 庭院 | 484.7 | 959.6 | 910.2 | -5.15% | 11/16 |
| C 密林 | 1,626.3 | 2,535.5 | 2,500.2 | -1.39% | 9/16 |
| D 海岸 | 476.9 | 955.8 | 976.2 | +2.13% | 8/16 |
| E 阶地住宅 | 683.5 | 1,398.3 | 1,482.3 | +6.00% | 5/16 |
| F 大型街区 | 1,928.8 | 1,976.9 | 2,030.6 | +2.72% | 7/16 |
| G 果园步道 | 1,041.0 | 1,817.9 | 1,852.3 | +1.89% | 10/16 |
| H 池畔聚落 | 607.1 | 1,139.5 | 1,143.9 | +0.39% | 9/16 |
| I 林间营地 | 818.6 | 1,468.1 | 1,482.4 | +0.97% | 6/16 |
| J 花市广场 | 827.7 | 1,355.2 | 1,376.9 | +1.60% | 10/16 |
| K 溪谷栈桥 | 808.2 | 1,479.1 | 1,483.1 | +0.27% | 10/16 |
| L 海滨花街 | 897.4 | 1,815.7 | 1,633.2 | -10.05% | 11/16 |
两批中位耗时之和分别降低 0.28% 与 1.57%，合并后只低 0.07%，不能判定整体有稳定加速。以海岸为例，两批中位耗时分别降低 1.95% 和 0.02%，合并后反而增加 2.13%，两版各赢八对。每版合并十六次后，中间两个样本随排序改变，不一定对应两批各自的中间样本。海岸不能据此判定加速或回退。

果园分别变化 +0.39% 与 −6.12%，合并后 +1.89%，逐对变化中位数为 −0.76%，十六对中十对更快。密林两批分别降低 1.55% 和 1.15%，仅九对更快。两景仍需重测。阶地住宅两批中位耗时增加 2.55% 和 2.02%，营地增加 0.09% 和 11.56%。两者是下一轮应复核的回退。栈桥、池畔和海滨花街在首测中有较大的时长波动，换序后方向都反转，全部保留。

### 与 R32 同机交替实测

[四景历史基线对照](../../artifacts/PetitMaker-R111-history.webp)

两版均固定同一份存档、相机与时钟，晴天中景 1280 × 720。每景六对，合计 48 次。R111 相对 R32 的四景中位耗时之和变化 -13.84%，17/24 对更快。表中耗时单位为毫秒，负变化表示更快。此结论只覆盖这四个机位与本机的软件渲染。

| 场景 | R32 | R111 | 变化 | 更快 | 逐对中位变化 | 去一对范围 | 绘制次数 | 三角形 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| E 阶地住宅 | 1,521.35 | 1,292.80 | -15.02% | 6/6 | -15.13% | -16.39% 至 -13.62% | 79 / 65 | 146,597 / 95,179 |
| F 大型街区 | 2,945.80 | 1,952.45 | -33.72% | 6/6 | -32.37% | -34.99% 至 -32.40% | 279 / 157 | 2,181,441 / 327,794 |
| C 密林 | 2,145.20 | 2,458.35 | +14.60% | 0/6 | +15.18% | +13.92% 至 +15.28% | 64 / 52 | 444,483 / 321,679 |
| D 海岸 | 1,055.00 | 902.50 | -14.45% | 5/6 | -14.01% | -15.39% 至 -13.51% | 45 / 36 | 84,600 / 48,933 |

绘制次数与三角形各按 R32 / R111 排列。R32 海岸使用替代苔石模型，R111 保留存档原模型。另三景两端的替换记录均为空。旧版没有 remodel 开关，日照和天空填充参数也不同。两端地图和镜头一致，几何与受光工作量不同。所有 R111 对照帧均与正式高清中景 PNG 逐字节相同。

### 每对内的耗时变化

另外按每对中的先后顺序分开检查，降低批内运行时长漂移对判断的影响。每对先用 R111 耗时除以该对 R110 耗时，再减一并转为百分数。合并两批后按 R111 先画和后画各取八对，报告各自中位数，并列出全部十六对中位数与获胜对数。此表与十二景两版各自取中位数再相除的口径不同。两组同向也无法排除系统负载波动。

| 场景 | R111 先画 | R111 后画 | 十六对中位变化 | 更快对数 |
| --- | --- | --- | --- | --- |
| A 河谷 | +1.76% | +3.53% | +2.60% | 6/16 |
| B 庭院 | -1.11% | -2.39% | -2.12% | 11/16 |
| C 密林 | +0.57% | -1.63% | -0.91% | 9/16 |
| D 海岸 | +4.53% | -2.03% | +0.38% | 8/16 |
| E 阶地住宅 | +2.28% | +3.06% | +2.28% | 5/16 |
| F 大型街区 | +3.26% | +2.64% | +3.26% | 7/16 |
| G 果园步道 | -3.34% | -0.56% | -0.76% | 10/16 |
| H 池畔聚落 | -0.53% | -0.43% | -0.43% | 9/16 |
| I 林间营地 | +1.36% | -0.04% | +1.36% | 6/16 |
| J 花市广场 | -4.14% | -1.33% | -2.40% | 10/16 |
| K 溪谷栈桥 | +0.69% | -0.75% | -0.37% | 10/16 |
| L 海滨花街 | -3.82% | -2.76% | -3.82% | 11/16 |

### 分解首测的平均时间

提交阶段可能因驱动阻塞而延长，不能当成纯 JavaScript 耗时。时间单位均为毫秒。

| 场景 | R110 提交 | R111 提交 | R110 等待读回 | R111 等待读回 |
| --- | --- | --- | --- | --- |
| 河谷 | 6.00 | 8.14 | 1,421.49 | 1,461.08 |
| 庭院 | 9.61 | 3.36 | 886.51 | 860.49 |
| 密林 | 6.79 | 7.64 | 2,576.82 | 2,519.55 |
| 海岸 | 4.97 | 5.10 | 922.21 | 907.11 |
| 阶地住宅 | 8.95 | 10.91 | 1,304.52 | 1,352.80 |
| 大型街区 | 15.33 | 14.15 | 1,931.08 | 1,986.65 |
| 果园步道 | 5.00 | 5.25 | 1,748.79 | 1,744.34 |
| 池畔聚落 | 7.31 | 5.28 | 1,573.69 | 1,500.75 |
| 林间营地 | 5.20 | 4.96 | 1,345.20 | 1,334.49 |
| 花市广场 | 5.05 | 4.44 | 1,370.71 | 1,371.04 |
| 溪谷栈桥 | 7.24 | 6.16 | 1,777.45 | 1,788.31 |
| 海滨花街 | 5.21 | 5.96 | 1,770.20 | 1,878.24 |

### R111 尾部时间和资源

每组只有八次采样，最近秩的 P95 和 P99 均为该组最大值。吞吐为 1000 除以同步读回的平均毫秒数。加载和切换为单次观察，未隔离初次着色器编译。资源列为 Three.js 计数，不代表显存字节。未在真实显卡、手机或频繁编辑过程中测试。

| 场景 | 均值 ms | P95/P99 ms | 读回帧/秒 | 绘制调用 | 三角形 | 几何体 | 纹理 | 加载 ms | 切换 ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 1,469.21 | 1,972.40 | 0.68 | 71 | 126011 | 160 | 13 | 8739 | 306 |
| 庭院 | 863.85 | 893.00 | 1.16 | 55 | 72381 | 164 | 12 | 10268 | 7 |
| 密林 | 2,527.19 | 2,662.70 | 0.40 | 52 | 321679 | 161 | 12 | 21406 | 18 |
| 海岸 | 912.21 | 973.00 | 1.10 | 36 | 48933 | 126 | 11 | 6338 | 22 |
| 阶地住宅 | 1,363.71 | 1,560.80 | 0.73 | 65 | 95179 | 146 | 10 | 9767 | 14 |
| 大型街区 | 2,000.80 | 2,151.10 | 0.50 | 157 | 327794 | 371 | 15 | 33188 | 10 |
| 果园步道 | 1,749.59 | 1,861.60 | 0.57 | 54 | 139425 | 136 | 12 | 12130 | 11 |
| 池畔聚落 | 1,506.03 | 2,586.40 | 0.66 | 69 | 98186 | 153 | 12 | 12638 | 43 |
| 林间营地 | 1,339.45 | 1,383.10 | 0.75 | 80 | 119210 | 160 | 12 | 10861 | 6 |
| 花市广场 | 1,375.47 | 2,019.70 | 0.73 | 67 | 125445 | 147 | 12 | 9134 | 7 |
| 溪谷栈桥 | 1,794.47 | 2,553.80 | 0.56 | 82 | 147987 | 192 | 12 | 20685 | 21 |
| 海滨花街 | 1,884.20 | 3,132.70 | 0.53 | 49 | 100288 | 169 | 12 | 19153 | 11 |

## 六、工程验证与复现

固定帧与计时使用下列提交。拍摄脚本从编辑器工作树读取提交号。验证和归档脚本使用 067b0f70be894a1092041f6885d662f5709a58f6。多智能体并行开展树木及海岸着色开发、证据整理和独立评审。另用本轮脚本复算 R110，结果 JSON 与已发布版本逐字节一致。增量包的基底与跨版本往返测试通过，十种异常输入均被拒绝。

| 用途 | 提交 |
| --- | --- |
| R51 Classic | e2a582f64681765fe6d34721b9de4ef37b0a43ae |
| R95 步行参考脚本 | bf787bf4d88289d8a371f60094aa9524104a827f |
| R32 历史对照 | c01fcff4de2ded228a35bcd7c82b1e838f383f8e |
| R110 对照 | 3c9ac19ac3adca6b751130501001b268946b5345 |
| R110 评审脚本 | f87e7390e16293df22faa6fef3f1777d40defbb8 |
| 树木修改 | 02731cf3 |
| R111 渲染版本 | 395f01bad1add08b7d3bb15130c0c59308081569 |

76 个测试文件中 525 项通过。另有两项海岸测量测试通过，覆盖严格亮度阈值、连续段断点和跨行边界。类型检查、改动的 src 文件 ESLint 和生产构建通过。构建仍提示部分压缩后代码块超过 500 kB。评审页在 1350 × 880 和 375 × 770 两种视口下各验证 36 个机位、24 组滑动对比。同步转镜为 1920 × 1080，共 54 秒、216 帧。生产界面检查覆盖 22 个预设，按 Classic、HQ、Ultra、Classic 的顺序切换，四次都检查正面细节、步行入口和街景退出恢复。编辑器中的庭院和果园分别前进约 1.2 格和 1.2 格，退出相机误差为零。另有 25 种异常注入全部被拒绝，包括改动树种原顶点、种植矩阵、遮光表尺寸、像素、采样方式、片元程序和额外绑定。

### 恢复证据与复算

将 [R92 基底](../../artifacts/PetitMaker-R92-data.zip)、[R93 增量](../../artifacts/PetitMaker-R93-delta.zip)、[R94 增量](../../artifacts/PetitMaker-R94-delta.zip)、[R95 增量](../../artifacts/PetitMaker-R95-delta.zip)、[R96 增量](../../artifacts/PetitMaker-R96-delta.zip)、[R97 增量](../../artifacts/PetitMaker-R97-delta.zip)、[R98 增量](../../artifacts/PetitMaker-R98-delta.zip)、[R99 增量](../../artifacts/PetitMaker-R99-delta.zip)、[R100 增量](../../artifacts/PetitMaker-R100-delta.zip)、[R101 增量](../../artifacts/PetitMaker-R101-delta.zip)、[R102 增量](../../artifacts/PetitMaker-R102-delta.zip)、[R103 增量](../../artifacts/PetitMaker-R103-delta.zip)、[R104 增量](../../artifacts/PetitMaker-R104-delta.zip)、[R105 增量](../../artifacts/PetitMaker-R105-delta.zip)、[R106 增量](../../artifacts/PetitMaker-R106-delta.zip)、[R107 增量](../../artifacts/PetitMaker-R107-delta.zip)、[R108 增量](../../artifacts/PetitMaker-R108-delta.zip)、[R109 增量](../../artifacts/PetitMaker-R109-delta.zip)、[R110 增量](../../artifacts/PetitMaker-R110-delta.zip)、[R111 增量](../../artifacts/PetitMaker-R111-delta.zip) 和[结果 JSON](../../artifacts/PetitMaker-R111-results.json)放入仓库的 artifacts 目录。以下 Bash 代码段在同一个 shell 中按顺序执行，从包含本报告的仓库根目录开始。使用 Python 3、Node 24、FFmpeg、ffprobe、项目依赖和支持硬链接的临时目录。复算只依赖归档和脚本，无需启动编辑器或重新评分。

归档有 776 个路径、608 份不同内容，其中 297 份复用旧包。复算结果与原 JSON 逐字节一致。重新生成 12 张图板及盲评材料，核对 24 段转镜摘要、四张步行图板和原尺寸补充观察的 24 张输入图片。附加的三个机位各含两版 Classic 和高清原图及相机记录。P7 和 P10 的原尺寸参考另存在 lens/refs 目录中，供附加图板复算。

~~~bash
set -eu
repo=$PWD
s="$repo/scripts/rendering"
a="$repo/artifacts"
base="$a/PetitMaker-R92-data.zip"
delta="$a/PetitMaker-R111-delta.zip"
previous=()
for n in {93..110}; do
  previous+=(--previous "$a/PetitMaker-R$n-delta.zip")
done
work=$(mktemp -d)
evidence="$work/evidence"
export REVIEW_ROOT="$evidence" SCENES="$evidence/twelve"
python3 "$s/check-review-delta.py"
python3 "$s/review-delta.py" verify "$base" "$delta" "${previous[@]}"
python3 "$s/review-delta.py" restore "$base" "$delta" "$evidence" "${previous[@]}"
node "$s/challenge-originals.mjs" "$evidence" 111
node "$s/verify-round111.mjs" "$evidence" >"$work/recompute.json"
cmp "$work/recompute.json" "$a/PetitMaker-R111-results.json"
for k in B G G-wide; do
  node "$s/lens102/check-pair.mjs" "$evidence/lens/"{110,111}"-$k-"{classic,hq}
  node "$s/lens102/board.mjs" "$k" 110 111 "$evidence/lens" "$evidence/lens/refs" "$work/$k.webp"
done
node "$s/verify-history102.mjs" "$evidence" "395f01bad1add08b7d3bb15130c0c59308081569" EFCD 111 >"$work/history.json"
python3 -B - "$work" <<'PYDATA'
import json, sys
from pathlib import Path
folder = Path(sys.argv[1])
result = json.loads((folder / "recompute.json").read_text())
assert result["history"] == json.loads((folder / "history.json").read_text())
PYDATA
mkdir "$work/artifacts"
(cd "$work" && node "$s/audit-lighting90.mjs" 111)
~~~

庭院和果园的附加观察窗的统计另外使用 NumPy 和 Pillow。以下命令仅在临时目录中链接归档内的全尺寸玩家参考。

~~~bash
mkdir -p "$work/stats/artifacts"
ln -s "$evidence/lens/refs" "$work/stats/artifacts/visual-regression"
OPENBLAS_NUM_THREADS=1 python3 -B "$s/lens102/lens_stats.py" "$work/stats" "$evidence/lens" 110 111 >"$work/play.json"
~~~

### 重建图板、盲评材料、视频与交互页

在新目录中重建，保留最初的证据。参考列使用归档的 640 × 360 单格。盲评图板的字节摘要依赖字体与图像库，本轮使用 Noto Sans CJK SC。视频需要 ffmpeg 和 ffprobe，交互检查需要 Playwright 与 Chromium。交互页支持四图、两种滑动对照、像素差定位和同步放大。

~~~bash
set -eu
rebuilt="$work/rebuilt"
mkdir "$rebuilt"
for name in audit51 audit110 audit111 audit-pairs111 audit-pairs111-reverse history111 players extra-refs ratings twelve lens; do
  ln -s "$evidence/$name" "$rebuilt/$name"
done
for name in order blind-hashes native-order; do
  ln -s "$evidence/$name.json" "$rebuilt/$name.json"
done
mkdir -p "$rebuilt/trials111/probes/lens"
for n in 51 110 111; do
  ln -s "$evidence/trials111/probes/lens/$n" "$rebuilt/trials111/probes/lens/$n"
done
export REVIEW_ROOT="$rebuilt"
node "$s/audit-board.mjs" 111
node --test "$s/coast111.test.mjs"
node "$s/coast111.mjs" "$evidence" "$work/coast.png"
cmp "$work/coast.png" "$a/PetitMaker-R111-coast.png"
node "$s/audit-board.mjs" 111 CDGK --close
for k in {A..L}; do
  cmp "$rebuilt/audit-board111/$k.json" "$evidence/audit-board111/$k.json"
done
CHECK_BLIND_HASHES=1 node "$s/blind-review.mjs" "$rebuilt" 111 "$work/blind" "$rebuilt/order.json"
node "$s/review95.mjs" --round=111 "$rebuilt" "$work/recompute.json" "$work/site"
node "$s/check-review95.mjs" --round=111 "$work/site/PetitMaker-R111-review.html"
node "$s/native-pairs111.mjs" "$rebuilt" "$work/native"
node "$s/lens-compare.mjs" "$evidence" 111 "$work/lens.html"
node "$s/check-lens-compare.mjs" "$work/lens.html" 111
node "$s/history-board102.mjs" "$rebuilt" "395f01bad1add08b7d3bb15130c0c59308081569" "$work/history.webp" 111
node "$s/audit-reel.mjs" 111 ABCDEFGHIJKL "$work/reel.mp4"
~~~

### 从归档重新整理公开证据

这一步可选。从还原目录按清单选取固定帧、原始计时、额外机位和遮光记录，再从重建图板提取玩家参考单格。ZIP 时间戳可能不同，以下核对归档成员的内容。

~~~bash
set -eu
python3 -B "$s/stage-round111.py" "$evidence" "$work/public"
node "$s/stage-reference111.mjs" "$rebuilt" "$work/public"
diff -qr "$evidence" "$work/public"
python3 "$s/review-delta.py" pack "$base" "$work/new-delta.zip" "$work/public" "${previous[@]}"
~~~

### 再次拍摄和正式计时

复拍需要两个已安装依赖的独立工作树。将绝对路径变量 prev 和 next 分别指向 3c9ac19a 和 395f01ba。在两个终端依次运行 npm run dev -- --host 127.0.0.1 --strictPort --port 5370 和 npm run dev -- --host 127.0.0.1 --strictPort --port 5371。拍摄脚本使用包含本报告的版本。历史对照另从渲染工作树读取固定摘要的 capture.mjs。复拍会产生新的计时与评审顺序，不能与归档原件混用。计时期间停下其他渲染、构建和测试。

~~~bash
set -eu
test "$(git -C "$prev" rev-parse HEAD)" = 3c9ac19ac3adca6b751130501001b268946b5345
test "$(git -C "$next" rev-parse HEAD)" = 395f01bad1add08b7d3bb15130c0c59308081569
out="$work/recapture"
mkdir -p "$out/twelve"
for name in players extra-refs audit51 audit110; do
  ln -s "$evidence/$name" "$out/$name"
done
cp "$evidence"/twelve/?.json "$out/twelve/"
cp "$s/twelve-views.json" "$out/twelve/views.json"
export REVIEW_ROOT="$out" SCENES="$out/twelve"
export PREVIOUS_URL=http://127.0.0.1:5370 EDITOR_URL=http://127.0.0.1:5371
export NODE_DISABLE_COMPILE_CACHE=1 WIDTH=1280 HEIGHT=720 QUALITY=full WARM_SMALL=1 START_POSED=1 SAMPLES=1
t="$out/trials111"
mkdir -p "$t/source" "$t/probes/weather/111" "$t/probes/lens"
ln -s "$evidence/trials111/probes/weather/110" "$t/probes/weather/110"
for n in 51 110; do
  ln -s "$evidence/trials111/probes/lens/$n" "$t/probes/lens/$n"
done
cd "$next"
git diff --exit-code HEAD -- src public
git diff --exit-code 17e7b239 HEAD -- src/assets public src/config/catalog
node "$s/audit-saves.mjs" "$out/catalog"
for k in G C D K; do
  TRAIL_RENDERER_ROOT="$next" TRAIL_SOURCE="" STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_TRAIL=1 MODES=classic,hq TRAIL_VIEW_JSON="$(node -p "JSON.stringify(require('$s/trail-views95.json')['$k'])")" node "$s/capture.mjs" "$t/probes/lens/111" "$k" trail
done
node "$s/audit-board.mjs" 111 CDGK --close
mkdir -p "$out/lens"
for k in G B G-wide; do
  for mode in hq classic; do
    ln -s "$evidence/lens/110-$k-$mode" "$out/lens/110-$k-$mode"
    MODE="$mode" node "$s/lens102/capture.mjs" "$k" "$out/lens/111-$k-$mode"
  done
  node "$s/lens102/check-pair.mjs" "$out/lens/"{110,111}"-$k-"{classic,hq}
done
STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_SETTLE=1 MODES=classic,hq CHECK_ROADS=1 CHECK_LOD=1 MOVIE_VIEW=medium VIDEO_SECONDS=2 VIDEO_FPS=4 SWEEP=8 node "$s/capture.mjs" "$out/audit111" JBEFCGDKLHIA audit
node "$s/audit-board.mjs" 111
node "$s/audit-tree-geometry.mjs" --captures="$out/audit111" >"$out/trees.json"
STRICT_CATALOG=1 STRICT_NORMALS=1 MODES=classic,hq CHECK_SOURCE=1 node "$s/capture.mjs" "$out/first" EFBGACJKDLIH medium
cp "$out/first/"?-sources.json "$t/source/"
node "$s/audit-buried-batches.mjs" "$t/source"
node "$s/audit-local-terrain.mjs" "$t/source" >"$t/source/local.json"
node "$s/audit-margin-terrain.mjs" "$t/source" >"$t/source/margin.json"
STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_SETTLE=1 MODES=night,sunset,snow,ungraded,hq node "$s/capture.mjs" "$t/probes/weather/111" J focus
node "$s/audit-market-weather.mjs" "$t/probes/weather" 111
node "$s/blind-review.mjs" "$out" 111 "$out/blinded" "$out/order.json"
node "$s/native-pairs111.mjs" "$out" "$out/native"
node "$s/check-photo-walk.mjs"
TRAIL_UI=1 TRAIL_MAP=G TRAIL_VIEW_JSON="$(node -p "JSON.stringify(require('$s/trail-views95.json').G)")" node "$s/check-photo-walk.mjs"
CHECK_SETTLE=1 CHECK_ROADS=1 PAIRS=8 node "$s/audit-pairs.mjs" 111 "$prev" AFEGIBDJLKHC
CHECK_SETTLE=1 REVERSE_CLIENTS=1 PAIRS=8 node "$s/audit-pairs.mjs" 111 "$prev" FCDG
~~~

在相同端口重新启动两端服务后，按同一换序设置测余下八景。

~~~bash
cd "$next"
CHECK_SETTLE=1 REVERSE_CLIENTS=1 PAIRS=8 node "$s/audit-pairs.mjs" 111 "$prev" AEIBJLKH
~~~

### 复拍历史对照

正式计时结束后，在 5373 端口启动 R32 的干净工作树，绝对路径记为 OLD32。R111 保持使用 5371 端口。历史复测复用上面新拍的 R111 中景做校验，运行期间暂停其他渲染和构建。

~~~bash
set -eu
test "$(git -C "$OLD32" rev-parse HEAD)" = c01fcff4de2ded228a35bcd7c82b1e838f383f8e
node "$s/history-pairs102.mjs" "$out" "$OLD32" "$next" EFCD 111
node "$s/verify-history102.mjs" "$out" "395f01bad1add08b7d3bb15130c0c59308081569" EFCD 111 >"$out/history.json"
~~~

另在干净的 R111 渲染工作树运行测试和生产构建。界面检查需要将生产构建通过 Vite preview 运行在 127.0.0.1 的 5187 端口，检查脚本从包含本报告的工作树读取。

~~~bash
cd "$next"
npm run test:run -- --fsModuleCache=false --maxWorkers=1 --testTimeout=180000 --hookTimeout=180000 src/__tests__/view/map3d src/__tests__/spec/interface/{one-view.test.tsx,scene-views.test.ts,scene-chrome.test.tsx}
node_modules/.bin/tsc -p src/__tests__/tsconfig.json
git diff --name-only -z eccb367a HEAD -- 'src/*.ts' 'src/*.tsx' | xargs -0 node_modules/.bin/eslint
npm run build
~~~

另开终端，在 next 工作树运行 npm run preview -- --host 127.0.0.1 --port 5187 --strictPort。回到原 shell 后执行以下检查。

~~~bash
cd "$next"
PROD_ROUND=111 node "$s/check-street-production.mjs"
cd "$repo"
~~~

本轮图板、视频、交互页、构建差分、结果和增量证据在当前云端工作区可用。完整网页 ZIP 在内存中打包并与 dist 逐文件验证，SHA-256 为 251c5e7a2580af7c452d7760f5c654dc363cecf6c532e3f56d55a55ff9e26190。可从 [R92 构建基底](../../artifacts/PetitMaker-R92-web.zip) 和 [R111 构建差分](../../artifacts/PetitMaker-R111-web.zip.zst) 恢复，构建差分的校验值见下表。本轮通过硬链接复用了 408 个相同静态资源和 184 个相同的临时采集文件。本轮的评审页、转镜、滑动对比、证据增量及部分既有文件通过工作区链接使用临时卷。保留这些文件时需要一并保存链接目标，卷释放后链接失效。构建差分和独立图板保存在项目目录。本地恢复命令见 /workspace/scratch/r111/recovery.md。未把用户蓝图、玩家截图和构建产物推送到 Git。

~~~bash
set -eu
cd "$repo"
zstd -d --long=28 --patch-from=artifacts/PetitMaker-R92-web.zip artifacts/PetitMaker-R111-web.zip.zst -o "$work/PetitMaker-R111-web.zip"
sha256sum "$work/PetitMaker-R111-web.zip"
~~~

## 七、交付文件

| 文件 | MiB | SHA-256 |
| --- | --- | --- |
| PetitMaker-R111-B.webp | 0.68 | `5a74552ba0a7ea1c32f8efc027e23395abe139678bbbbbd355a0d7a86c896b5f` |
| PetitMaker-R111-G-wide.webp | 0.51 | `5dd43ca7b58f9ada91d40ba4cf682201746db095dde614218e9573adb7eae501` |
| PetitMaker-R111-G.webp | 0.45 | `adaa2205768fc40615b06c10b4ae597abeaa92393f23103dee57ea21c8a2eabf` |
| PetitMaker-R111-coast.png | 0.94 | `13245875df463805c69f8e81af86491d69e64a940b5a99006a3cdb83197772c0` |
| PetitMaker-R111-delta.zip | 67.19 | `747d79165590325b3ba858754978d90c00e084497b1fede2b12927d411d1d138` |
| PetitMaker-R111-history.webp | 1.49 | `f9789ad54d30005925f8de7fd881db3194172413f60bf053a7482ad610de2a02` |
| PetitMaker-R111-lens.html | 9.24 | `a222dbdaed5644952912c777a83a64975caf12f2ed80d6c7c7493ec4d524667e` |
| PetitMaker-R111-lighting.png | 1.68 | `0b4b2832da3eae3c2f2a4e64a8bf652ae16ae958450e3a5fe57fc92cb9bbeff0` |
| PetitMaker-R111-reel.mp4 | 20.52 | `981f5b3242b13d5bd90b9cc8aecc54ea9581326027d2980f24a752d3283d193f` |
| PetitMaker-R111-results.json | 0.27 | `afbd3cb374c9623a4d70a816f0fa99b6df59c1241adc793e77e569ad05472d7d` |
| PetitMaker-R111-review.html | 15.12 | `7df65f294eb5011987270f041f3ebf5c66f4feb64fbdae1b9a965c69d47ed709` |
| PetitMaker-R111-web.zip.zst | 2.30 | `89f6bb677f3d8666d93aed6564e24ed86f455074d870be08e0e28374194600f1` |

## 后续验证

果园仍是最低分。先在原图鉴模型上试算相邻叶片遮挡，核对是否能分开球状树冠的重叠层，避免加重背光面失色。对照密林、果园、栈桥及花市的昼夜、转镜与完整档开销。海岸继续检查近浪最长亮段和海滨花街斜视的平行条带，保护现有海面纵深，不改变滩线位置。性能判断继续同时保留两批和逐对变化。
