# R105　密林绘制、林下光斑与十二景复测

十二景同口径盲评均分从 63.58 到 63.58。提高 0 景，下降 0 景，持平 12 景。最高为河谷 68.77，最低为庭院 57.95。0/12 达到 95 分。完整档首轮十二景的中位耗时之和变化 -1.17%，96 对中有 54 对更快。换序复测十二景变化 -0.50%，96 对中有 50 对更快。

原资产核验通过。R105 调整了树冠投下的光斑和日间远雾，保留存档的模型、材质、纹理和铺装。64 张 Classic 与 R51 一致，21 项故意篡改均被拒绝。九十五分的画面目标和完整档性能目标仍未通过。

十二景各合并两批共 16 对，R105 在 104/192 对中更快。中位耗时之和降低 0.16%，无法认定稳定提速。庭院和阶地住宅两批均慢。密林相对 R104 快 4.91%，相对 R32 仍慢 14.86%，六对全慢。三景树木顶点简化试验没有获得稳定收益，未合入。

[交互评审页](../../artifacts/PetitMaker-R105-review.html) · [转镜对照](../../artifacts/PetitMaker-R105-reel.mp4) · [局部差异图](../../artifacts/PetitMaker-R105-lighting.png) · [实测数据](../../artifacts/PetitMaker-R105-results.json) · [构建](../../artifacts/PetitMaker-R105-web.zip)

## 一、十二景独立复评

四列依次为其他存档的玩家实机、R51 Classic、R104 高清、R105 高清。后三列固定同一存档、相机与时钟，渲染尺寸 1280 × 720。A 至 D 每景两机位，其余每景三机位，共 32 组。玩家图用来判断空间尺度、配色和质感，无法做逐像素配准。

正式评审材料将两版静图和对应转镜逐景随机分配到 X、Y 列，图板固定保留实机和原版两列。每景一张图板，每格 640 × 360，转镜每版两秒，每秒四帧，合计 24 段、192 帧。评审前未提供版本对应关系与历史分数。保留所有分项与文字理由。两版在本轮重评，不能与上一轮不同评审直接相减。四处沿用的步行视角单独列示，不纳入固定场景评分。

| 机位对照 | R104 | R105 | 分差 | R105 匿名列 | 评审首项建议 |
| --- | --- | --- | --- | --- | --- |
| [A 河谷](../../artifacts/visual-regression/audit-board105/A.webp) | 68.77 | 68.77 | +0.00 | X | 增加瀑布落点的波纹变化和桥下遮光，柔化草边与石路接缝。 |
| [B 庭院](../../artifacts/visual-regression/audit-board105/B.webp) | 57.95 | 57.95 | +0.00 | X | 加强门前暖光的渐变与接触阴影，为石路收边并细化花叶。 |
| [C 密林](../../artifacts/visual-regression/audit-board105/C.webp) | 58.59 | 58.59 | +0.00 | Y | 打破黄树等距分层，用外缘叶片、分枝与透光孔隙丰富树冠。 |
| [D 海岸](../../artifacts/visual-regression/audit-board105/D.webp) | 66.14 | 66.14 | +0.00 | Y | 加强浅滩流动的水底亮纹和浪花退去后的湿沙变化，细化码头板缝与立柱。 |
| [E 阶地住宅](../../artifacts/visual-regression/audit-board105/E.webp) | 62.16 | 62.16 | +0.00 | X | 加厚台地的草皮边缘，打破草簇重复，减轻河岸黑边。 |
| [F 大型街区](../../artifacts/visual-regression/audit-board105/F.webp) | 64.13 | 64.13 | +0.00 | X | 先给树干增加根部和分枝变化，再细化岸缘草丝与落水处水花。 |
| [G 果园步道](../../artifacts/visual-regression/audit-board105/G.webp) | 60.63 | 60.63 | +0.00 | Y | 给树干基部增加根结，让果实从叶间自然垂落，并柔化路边。 |
| [H 池畔聚落](../../artifacts/visual-regression/audit-board105/H.webp) | 66.16 | 66.16 | +0.00 | X | 细化粉树枝叶轮廓，给落水点增加向池面展开的涟漪和深浅过渡。 |
| [I 林间营地](../../artifacts/visual-regression/audit-board105/I.webp) | 65.19 | 65.19 | +0.00 | X | 让火焰轮廓随时间起伏并带动周边暖光，补充松枝外缘的细叶。 |
| [J 花市广场](../../artifacts/visual-regression/audit-board105/J.webp) | 61.50 | 61.50 | +0.00 | Y | 给摊棚增加布边厚度和反光，减少石路重复并柔化草石交界。 |
| [K 溪谷栈桥](../../artifacts/visual-regression/audit-board105/K.webp) | 67.71 | 67.71 | +0.00 | X | 完善落水白沫的扩散和消散，在河岸加细碎草缘并弱化规则阶梯。 |
| [L 海滨花街](../../artifacts/visual-regression/audit-board105/L.webp) | 64.00 | 64.00 | +0.00 | Y | 细化粉树外缘花瓣，降低石路纹理对比，并补充码头与摊棚结构。 |

按九项指标加权，单项满分 10 分。每列分别排除不可见项，再以可见项的加权平均乘以 10，四舍五入到百分制小数点后两位。下表仅在两版均可见的场景内取分项平均。Classic 作为原始资产和构图基线，未参加匿名版本评分。

| 指标 | 权重 | 可见景数 | R104 | R105 |
| --- | --- | --- | --- | --- |
| 地形与草皮 | 15% | 12 | 6.47 | 6.47 |
| 植被与树木 | 20% | 12 | 6.07 | 6.07 |
| 水体与瀑布 | 15% | 12 | 6.20 | 6.20 |
| 建筑与物体 | 15% | 11 | 6.45 | 6.45 |
| 光照与阴影 | 15% | 12 | 6.59 | 6.59 |
| 色彩与材质 | 8% | 12 | 6.50 | 6.50 |
| 相机与空间 | 5% | 12 | 7.09 | 7.09 |
| 环境氛围 | 4% | 12 | 6.53 | 6.53 |
| 动态表现 | 3% | 12 | 5.30 | 5.30 |

十二景的两列均未拉开分差。密林两个机位缺少可单独评判的建筑或物件，两版均将该项权重分配给其余可见项目。R104 在上轮为 65.34，本轮重新匿名评分为 63.58。不同评审尺度有波动，本轮只比较同一评审同时看过的两列。

八组原尺寸复查中，池畔聚落与溪谷栈桥近景偏好 R105，河谷中景与密林玩家视角偏好 R104，其他四组持平。部分机位能看到树下透光变化，两版均有受到偏好的机位。尚无稳定的整体提升。


## 二、沿用四处步行机位

从 3D 自由视角将画心对准路面、桥面或近岸水面，从“标定”选择“从这里逛”。R105 使用与 R104 相同的[起始视角](../../scripts/rendering/trail-views95.json)，独立选择落脚点。对照使用 R104 已归档的实拍，另保留 R51 在同一落脚点回放的原版照片。

逐项核对三版的投影和视图矩阵、存档物件数、镜头方向、时钟及落脚方案。眼高为站立面上方 1.3 格。R105 的两种模式共八次退出相机记录均还原，两版 Classic 在四处机位与 R51 的 PNG 逐字节相同。下表记录 R105 的三次选点查询，单位为毫秒，可能包含首次碰撞索引构建，不含绘制。像素差取 R104 和 R105 高清画面。

| 步行机位 | 眼位 x、y、z | 俯角 | Classic 三次 | 高清三次 | 变化像素 | 最大通道差 |
| --- | --- | --- | --- | --- | --- | --- |
| [C 密林](../../artifacts/visual-regression/audit-board105/C-trail.webp) | -23.24 / 1.38 / -19.72 | 6.40° | 58.30 / 2.90 / 2.00 | 1.90 / 2.10 / 1.80 | 66,337 | 122 |
| [D 海岸](../../artifacts/visual-regression/audit-board105/D-trail.webp) | -14.82 / 1.38 / 56.37 | 3.42° | 38.60 / 2.90 / 4.50 | 2.00 / 0.90 / 0.90 | 461 | 1 |
| [G 果园步道](../../artifacts/visual-regression/audit-board105/G-trail.webp) | -25.70 / 1.38 / -22.45 | 6.40° | 43.20 / 1.50 / 1.30 | 1.20 / 0.50 / 0.40 | 85,588 | 116 |
| [K 溪谷栈桥](../../artifacts/visual-regression/audit-board105/K-trail.webp) | -21.28 / 1.38 / -23.00 | 0.74° | 20.00 / 2.10 / 1.20 | 1.40 / 1.30 / 0.70 | 43,989 | 74 |

### 原尺寸补充观察

另一位独立评审查看八组原尺寸静帧。沿用阶地住宅、池畔聚落、溪谷栈桥近景，河谷中景，密林玩家构图，海岸与溪谷栈桥步行镜头。另保留庭院玩家构图，观察门前台阶和路口。八处均与 R104 的补充观察机位一致。每组含一张玩家参考和两版各自的高清画面。评审前分别打乱两版的顺序。这项观察只用于判断局部光照与空间层次，不重算正式成绩。


| 机位 | X / Y | 偏好 | 理由 | 主要问题 |
| --- | --- | --- | --- | --- |
| 阶地住宅近景 | R105 / R104 | 持平 | 台阶、路灯投影和右侧水面观感相近，未见明显差异。 | 草丛的尖片轮廓重复，土坡上下两条锯齿边较抢眼。 |
| 河谷中景 | R104 / R105 | R104 | 上缘海面能看到淡淡的远岛轮廓和水面亮纹，远近层次更清楚。 | 远处草地和水面偏灰，阶地侧面的横纹重复明显。 |
| 池畔聚落近景 | R104 / R105 | R105 | 左侧粉树下透出几处草地亮斑，树影更有层次。 | 下层瀑布底部白沫偏糊，水帘两边与土壁衔接生硬。 |
| 溪谷栈桥近景 | R105 / R104 | R105 | 上游水面和左侧草地上的树影有细碎透光，轮廓更自然。 | 最上层水面较平，和下游清晰的波光反差明显。 |
| 庭院玩家构图 | R105 / R104 | 持平 | 门口暖光、屋瓦和石路质感相近，局部树影变化不显眼。 | 前景石路边缘切得过直，圆石纹理重复感强。 |
| 密林玩家构图 | R105 / R104 | R104 | 右下土路和左下草地露出点状阳光，大片林荫里能看出明暗变化。 | 金色树冠层层堆叠，外形和叶纹过于相似。 |
| 海岸步行 | R104 / R105 | 持平 | 近处礁石、沿岸白浪和远山的观感没有明显差异。 | 海面呈平直色带，远山折角生硬，岸边缺少细碎泡沫。 |
| 溪谷栈桥步行 | R105 / R104 | 持平 | 木桥、灯柱和两侧树冠整体观感相近，局部阴影差别很小。 | 近处桥板纹理拉成长条，扶手转角和树干棱角明显。 |

## 三、原始材质与存档

图鉴及原资产对照 17e7b239 与 R51。十二份公开测试存档有 170 种条目、7,224 个放置项，其中有 3,908 个道路格、3,316 个模型实例。核对加载、Classic、高清、恢复 Classic 的记录，规范化临时 UUID 后保留引用关系。未将私人蓝图纳入公开测试证据。

核对 325 组模型、56 组树木数据、169 组受光绑定和 15 批道路，包含材质和纹理引用、模型顶点及法线、涂装、道路 UV、物件摆放和恢复状态。R104 与 R105 各 32 张固定机位 Classic 合计 64 张与 R51 的 PNG 字节一致。复算还校验 R51 的原始像素、相机和旧版资产绑定的固定摘要，避免两版一起改动仍被判为一致。

逐格核对 283,920 格地形，14 批地表被完全遮盖，3 批为大型街区的底层补面。每个存档按原版和高清两组进行核对，24 组地块检查各拒绝两项异常。下表中的高清变化像素是逐景所有正式机位的总数。它反映画面差异，资产身份由上述记录和原始摘要单独检查。

| 场景 | 物件组 | 树木流 | 受光绑定 | 道路批次 | 高清变化像素 | 最大差值 |
| --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 15 | 5 | 9 | 1 | 120,285 | 104 |
| 庭院 | 15 | 3 | 10 | 1 | 92,029 | 89 |
| 密林 | 12 | 5 | 9 | 1 | 147,787 | 121 |
| 海岸 | 8 | 1 | 5 | 0 | 52,177 | 87 |
| 阶地住宅 | 16 | 0 | 13 | 1 | 96,583 | 9 |
| 大型街区 | 151 | 12 | 37 | 5 | 84,004 | 113 |
| 果园步道 | 15 | 6 | 11 | 1 | 257,559 | 121 |
| 池畔聚落 | 16 | 5 | 12 | 1 | 129,089 | 95 |
| 林间营地 | 16 | 3 | 12 | 1 | 199,810 | 101 |
| 花市广场 | 25 | 5 | 21 | 1 | 78,867 | 71 |
| 溪谷栈桥 | 16 | 5 | 13 | 1 | 115,714 | 115 |
| 海滨花街 | 20 | 6 | 17 | 1 | 151,950 | 103 |

### J 花市广场

三个机位各三个铺装检查框合计 99,274 个像素，R105 高清与 R104 高清相差 0 个。近景另取门面、柜台、招牌、花坛、横路和路口六框，每种模式检查 131,309 个位置。两套区域有重叠，不能直接相加。各框均检查零差异，整帧变化点单列。

| 模式 | 全帧变化点 | 门面 | 柜台 | 招牌 | 花坛 | 横路 | 路口 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| night | 6620 | 0 | 0 | 0 | 0 | 0 | 0 |
| sunset | 7314 | 0 | 0 | 0 | 0 | 0 | 0 |
| snow | 6849 | 0 | 0 | 0 | 0 | 0 | 0 |
| ungraded | 21025 | 0 | 0 | 0 | 0 | 0 | 0 |
| hq | 20943 | 0 | 0 | 0 | 0 | 0 | 0 |

## 四、庭院与果园的 Play 视角

[原尺寸滑动对比](../../artifacts/PetitMaker-R105-lens.html) · [庭院门廊](../../artifacts/PetitMaker-R105-B.webp) · [果园人物尺度](../../artifacts/PetitMaker-R105-G.webp) · [果园双树间距](../../artifacts/PetitMaker-R105-G-wide.webp)

三张附加图板使用玩家参考原图和两版各自进入 Play 后的实拍，分别校验同一机位的相机矩阵与存档摘要。两版 Classic 图像逐字节相同，合并展示。附加机位不参与盲评。

[树影与远景原尺寸对照](../../artifacts/PetitMaker-R105-canopy.png)包含密林、果园步道、海滨花街三组实拍。玩家列保留异图全景，后三列各取 448 × 252 的同坐标窗口。生成器检查相机、存档、时间和裁片 RGB。以下只量化变化幅度。

| 取景 | 变化像素 | 全窗平均差 | 最大差 |
| --- | ---: | ---: | ---: |
| C 密林中景，林下草坪和道路交界 | 5,607 | 0.66 | 120 |
| G 果园步道中景，路面树影 | 12,017 | 1.79 | 118 |
| L 海滨花街中景，远岛与码头 | 14,033 | 0.42 | 36 |

逐像素取 RGB 三通道绝对差的最大值，范围为 0 到 255。海滨变化像素最多，幅度却最小。密林和果园改变树冠投影的透光分布，沿用两次采样，将采样坐标缩为 68%，通过阈值从 0.65 调至 0.66。树冠可见几何与贴图未变。日间雾因子超过 0.50 后才增加透光，输入 0.75 时输出从 0.671 降至 0.592。远岛略清楚，岸外仍有大面积空白。

Play 机位下，果园路中央光斑较容易辨认。左下、中左和右侧树冠三个窗口的明度中位数两版均为 47.04、60.39、40.89。玩家 P10 对应观察窗分别为 47.47、67.18、54.76。右侧树冠暗部仍连成一片。初版对照页默认停在庭院门口，两版该处没有差异。现将默认观察点移到右上树影，仍保留门前石路作不变对照。自动化检验同时要求上沿树影存在差异、门前石路保持一致。

### 仍可见的问题与检查方向

- B 门前的石路与台阶之间露出一线草色。先查台阶投影和路面边界，保留原铺装范围。
- C 林冠轮廓呈多层圆团，林下明暗接近整片切换。用同一批原树的冠层法线和受光对照定位原因。
- E 中景平台草沿近乎一条直线，坡面缺乏明暗变化。用近景和侧景共同复核坡脚遮光，保留原地形高度和碰撞。
- G 人物尺度下，树干轮廓偏直，路口草地与道路的分界硬。先检查树根接触阴影和原道路边缘采样。
- K 步行视角近处栏杆棱角明显、板面纹理重复。核对原法线和粗糙度响应。
- L 中景码头后方远岛缺少层次。先看远处水面反光与雾的衔接，避免添加存档外的物件。



### 同机位的整帧绘制量

从证据包 audit104 和 audit105 的逐帧记录中，对比 32 个高清机位的绘制调用、三角形、几何体和纹理数量。四项均相同的有 32 个机位，存在变化的有 0 个机位。整帧还包括地面和建筑。资源计数不能证明原资产身份，因此另行检查绑定。


### 树木间遮光

[遮光表校验](../../scripts/rendering/verify-grove97.mjs)逐一核对原模型顶点、变换摘要、采样器、绑定对象和已链接的着色器。通过独立的邻树配对算法复算每个字节，并校验 R92 保留的资产摘要。共 11 张表，1,096,128 字节，2,567 个方向通道非零。树木顶点共有 21 处绑定。


### 局部变化

下表沿用既有七个 400 × 200 像素观察窗，及[机位清单](../../scripts/rendering/details104.mjs)中的庭院玩家构图的门前石路和路口，左上角坐标为 (456, 286)。八处窗口均沿用 R104 机位与坐标。果园近景和花市侧景继续用于局部观察。明度按 RGB 三通道乘以 0.2126、0.7152、0.0722 求和。离线页的差异图从无损 PNG 取每 2 × 2 区域的最大通道差，WebP 只用作查看。

| 机位 | 变化点 | 通道差至少 8 | 最大通道差 | 明度均值变化 |
| --- | --- | --- | --- | --- |
| B-player | 0 | 0 | 0 | +0.000 |
| E-focus | 0 | 0 | 0 | +0.000 |
| A-medium | 1827 | 623 | 71 | -0.066 |
| H-focus | 4537 | 2346 | 56 | +0.167 |
| K-focus | 0 | 0 | 0 | +0.000 |
| G-focus | 7611 | 3384 | 61 | +0.689 |
| C-player | 2274 | 930 | 121 | -0.119 |
| J-side | 0 | 0 | 0 | +0.000 |

### 同机位画面统计

逐帧从无损 PNG 计算，结果 JSON 中的 metrics 包含 36 个机位、三版共 108 帧。每帧提供 RGB、明度、HSV 饱和度的 16 档直方图。下表只对正式机位求等权平均，同一格按 R104 / R105 排列。局部对比为水平和竖直两侧邻点的平均绝对明度差。边缘指横纵两侧差构成的向量长度至少 24。高频残差是中心与上下左右均值的绝对差。绿色占比指 G 同时高出 R、B 超过 8 的像素比例，无法直接换算植被覆盖。未按画面明暗推断实际阴影覆盖，也未对不同存档的玩家图套用像素相似度评分。

| 场景 | 平均明度 | 平均饱和度 % | 局部对比 | 边缘 % | 高频残差 | 绿色 % |
| --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 138.288 / 138.348 | 46.513 / 46.533 | 5.539 / 5.546 | 9.850 / 9.851 | 1.809 / 1.812 | 74.469 / 74.654 |
| 庭院 | 151.108 / 151.043 | 41.183 / 41.200 | 5.963 / 5.969 | 12.308 / 12.308 | 1.928 / 1.929 | 69.245 / 69.408 |
| 密林 | 124.780 / 124.598 | 47.305 / 47.301 | 7.186 / 7.161 | 12.801 / 12.726 | 2.508 / 2.505 | 55.581 / 55.761 |
| 海岸 | 162.215 / 162.112 | 41.955 / 41.962 | 4.232 / 4.216 | 6.404 / 6.379 | 1.342 / 1.340 | 43.931 / 43.896 |
| 阶地住宅 | 146.995 / 146.949 | 40.016 / 40.027 | 4.863 / 4.868 | 8.839 / 8.841 | 1.653 / 1.654 | 63.870 / 63.983 |
| 大型街区 | 140.696 / 140.691 | 47.367 / 47.377 | 6.343 / 6.346 | 12.185 / 12.196 | 2.233 / 2.234 | 52.064 / 52.088 |
| 果园步道 | 113.179 / 113.370 | 46.978 / 46.914 | 5.671 / 5.693 | 8.973 / 8.993 | 1.917 / 1.922 | 66.542 / 66.858 |
| 池畔聚落 | 138.520 / 138.518 | 44.290 / 44.297 | 5.515 / 5.516 | 9.684 / 9.680 | 1.766 / 1.766 | 72.695 / 72.788 |
| 林间营地 | 127.808 / 127.866 | 47.258 / 47.284 | 5.557 / 5.562 | 9.249 / 9.239 | 1.939 / 1.940 | 72.176 / 72.227 |
| 花市广场 | 145.894 / 145.860 | 38.252 / 38.261 | 8.544 / 8.549 | 18.342 / 18.347 | 2.713 / 2.714 | 47.667 / 47.810 |
| 溪谷栈桥 | 137.943 / 137.996 | 44.656 / 44.665 | 5.629 / 5.638 | 9.746 / 9.776 | 1.918 / 1.920 | 67.167 / 67.185 |
| 海滨花街 | 152.438 / 152.365 | 38.076 / 38.083 | 6.463 / 6.461 | 12.518 / 12.505 | 2.131 / 2.132 | 44.401 / 44.554 |

## 五、完整档性能

Chromium 的 ANGLE Vulkan SwiftShader 软件光栅化，1280 × 720，时钟固定为 2 秒，完整档，Ultra 关闭。渲染后同步读回一个像素，单位为毫秒，越短越好。Classic 为上版恢复原版后采样，并与 R51 对照。读回等待包含队列与驱动成本，不能代表实体显卡帧率。

### 密林的分组诊断

两版均为同一存档、时间和机位。保持树木、材质和原资产绑定，逐次拦截指定分组的绘制调用。每组六个样本，各组占据每个顺序位置一次，均衡相邻顺序。每次渲染后同步读回。最后恢复绘制，核对原始 PNG。跳过某组也会改变后续遮挡和像素覆盖，不能将节省时间相加，也不能用跳过分组的结果代替正式计时。

| 对照 | 完整 ms | 跳过树木 | 跳过地形 | 跳过其他模型 | 跳过道路 | 跳过接触阴影 | 树木相关耗时差 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| R32 | 2,219.80 | 998.10 | 1,799.15 | 2,038.35 | 2,269.30 | 2,218.75 | 1,221.70 |
| R104 单独复测 | 2,858.35 | 1,053.25 | 2,492.00 | 2,577.05 | 2,790.10 | 2,797.50 | 1,805.10 |
| R104 首批，负载重合 | 3,190.95 | 964.55 | 2,431.35 | 2,637.25 | 2,814.10 | 3,161.95 | 2,226.40 |

R104 首批与一次磁盘盘点重合约 20 秒，单列保留。比较使用单独复测的结果。两版都是五个树木批次、160 株树。R32 与 R104 的树木几何存在差异，整帧三角形从 444,483 减少到 321,679。单独复测时，保留全部内容的两版相差约 639 ms。跳过树木后只差约 55 ms。这将排查范围缩小到树木本身及其引起的遮挡变化，尚不能把差额归因到某条着色指令。

R32 独立冷启动时，前两次尝试中的首帧未稳定，均未计入。改为先绘制一帧、再取两帧后使用最后一帧作为基准。分组运行前后的实际 PNG 均与历史对照同字节。R104 单独复测执行相邻两帧一致性检查。另有 R32 与 R105 的同机交替计时，见下文。

复拍时使用报告第六节的环境变量与工作树，分别启动对应的开发服务。每次只运行一条命令。分组脚本在 `capture.mjs` 生成基准图后运行。

~~~bash
cd "$OLD32"
EDITOR_URL=http://127.0.0.1:5373 MODES=hq PROBE_GROUPS=1 SAMPLES=2 node "$s/capture.mjs" "$work/cost32" C medium
cd "$prev"
EDITOR_URL=http://127.0.0.1:5370 MODES=hq PROBE_GROUPS=1 CHECK_SETTLE=1 SAMPLES=1 node "$s/capture.mjs" "$work/cost104" C medium
~~~
### R104 的太阳阴影与门前受光分项

复测上轮两批均变慢的河谷、阶地住宅和大型街区，另比较密林。单改阴影的补丁随证据包保存在 `patches/solar.patch`，以 R103 为基底。三个版本从左至右依次为 R103（813835ff）、仅改变太阳阴影通道选择（4c285295）、再加入门前受光的 R104（f3fc8e38）。四景中景这三版的 PNG 均逐字节相同。R104 仅在住宅附近满足条件时有门前光照。第二步计时包含启用相应着色程序的开销。

河谷和阶地用三个浏览器轮换六种顺序。切换大型街区时浏览器崩溃，该景当时尚未开始计时，已完成的两景保留。密林用三个新浏览器单独运行六种顺序。大型街区分为两批，每批两个浏览器，交换先后各三次，两次单项版结果分别报告。下表各版均为六个样本的中位数，单位毫秒，括号内是相对左列更快的次数。不同批次的绝对值不能直接相减。

| 场景 | R103 | 仅改阴影 | R104 | 阴影变化 | 再加门前着色 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 河谷 | 1,376.25 | 1,414.25 | 1,370.50 | +2.76%（2/6） | -3.09%（4/6） |
| 阶地住宅 | 1,469.60 | 1,528.80 | 1,469.00 | +4.03%（2/6） | -3.91%（4/6） |
| 大型街区首批 | 2,147.35 | 2,069.70 | — | -3.62%（6/6） | — |
| 大型街区次批 | — | 2,035.80 | 1,990.05 | — | -2.25%（5/6） |
| 密林 | 2,773.05 | 2,636.95 | 2,678.10 | -4.91%（6/6） | +1.56%（3/6） |

分项时使用与正式计时相同的 `audit-pairs.mjs`。三版运行时将 PREVIOUS_URL 设为 R103、EDITOR_URL 设为 R104，再将 INTERMEDIATE_DIR 和 INTERMEDIATE_URL 指向阴影单项试验的工作树与服务。分别以 AE 和 C 为选景，使用 CHECK_SETTLE=1 和 PAIRS=6。大型街区不设中间工作树，分别运行 R103 对阴影、阴影对 R104 两组 F。两个子目录中的 R103 与 R104 仅为左右槽名，按原始采集记录的提交号核对实际版本。还原核验代码见 [分组和分项校验](../../scripts/rendering/verify-crown-cost105.mjs)。

### 树冠顶点着色单项试验

在 R104 上应用 `patches/simple.patch`，保持图鉴网格、原材质和纹理绑定不变。预先检查树种标记，无需果树与银杏折叠投影时由编译器省去相应顶点计算。自定义涂装的果树仍可回退到完整程序。候选补丁的 SHA-256 为 `f1129fe85aac77527b7f98781737ff9d8de776b34a07ff77f40c102e6f01ae01`。

密林、果园、营地和花市分别实拍高清中景，四张 PNG 与 R104 对应机位逐字节相同。密林、果园、营地各计八对高清和八次 Classic，共 72 次。花市仅用于检查画面。三景高清中位耗时之和变化 +0.58%，10/24 对更快。单项试验独立计时，不计入后面的十二景正式统计。

| 场景 | Classic | R104 | 候选 | 变化 | 更快对数 | 去一对范围 |
| --- | --- | --- | --- | --- | --- | --- |
| C 密林 | 1,662.05 | 2,634.30 | 2,638.90 | +0.17% | 3/8 | -0.38% 至 +0.74% |
| G 果园步道 | 1,152.10 | 1,922.45 | 1,935.90 | +0.70% | 3/8 | -0.30% 至 +1.71% |
| I 林间营地 | 848.80 | 1,408.05 | 1,424.35 | +1.16% | 4/8 | +0.40% 至 +1.92% |

顶点简化候选未采用。密林、果园步道、林间营地中位耗时分别上升 0.2%、0.7% 和 1.2%，更快的仅 10/24 对。前两景的去一对范围跨零，营地每次去一对后仍较慢。保留原树木顶点程序。


### R105 与 R104 交替采样

每景停稳后采八对高清，再采八次 Classic，首轮共 288 个计时。第二轮交换浏览器启动顺序和每景首对的测量次序。换序首批为大型街区、密林、海岸与果园，共 96 次。另八景也预先安排复测，共 192 次，全部正式计时共 576 次。首轮十二景的中位耗时之和变化 -1.17%，96 对中有 54 对更快。换序复测十二景变化 -0.50%，96 对中有 50 对更快。

第一批四景中位耗时之和变化为 -2.94% 和 -0.44%。另八景变化为 +0.18% 和 -0.53%。后八景使用独立进程复测，结果见 followup。合并的复测数据见 allReverse。

首测 Classic、R104、R105 的场景中位耗时之和分别为 11,399.40、19,262.95、19,038.15 毫秒。十二景换序复测分别为 12,760.00、21,722.95、21,614.60 毫秒。首测中位耗时下降的有 密林、大型街区、池畔聚落、花市广场、溪谷栈桥、海滨花街。增加的有 河谷、庭院、海岸、阶地住宅、果园步道、林间营地。“去一对范围”逐一去掉一对再重算变化率。若范围不跨零，表示这批数据的变化方向对单个样本不敏感，不能排除跨批次调度波动。

| 场景 | Classic | R104 | R105 | 变化 | 更快对数 | 去一对范围 | 复测 R104 | 复测 R105 | 复测变化 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A 河谷 | 713.70 | 1,406.35 | 1,410.55 | +0.30% | 4/8 | -0.81% 至 +1.42% | 1,576.15 | 1,576.15 | +0.00% |
| B 庭院 | 478.15 | 937.50 | 959.55 | +2.35% | 2/8 | +0.71% 至 +4.01% | 972.65 | 985.15 | +1.29% |
| C 密林 | 1,818.20 | 3,250.25 | 2,982.40 | -8.24% | 6/8 | -8.46% 至 -8.00% | 2,958.05 | 2,913.65 | -1.50% |
| D 海岸 | 475.30 | 939.90 | 946.50 | +0.70% | 5/8 | -0.38% 至 +1.81% | 1,059.40 | 1,049.70 | -0.92% |
| E 阶地住宅 | 681.05 | 1,492.90 | 1,544.85 | +3.48% | 4/8 | +1.52% 至 +5.45% | 1,492.60 | 1,517.65 | +1.68% |
| F 大型街区 | 2,167.75 | 2,188.25 | 2,115.20 | -3.34% | 6/8 | -4.10% 至 -2.57% | 2,298.05 | 2,323.10 | +1.09% |
| G 果园步道 | 1,149.55 | 1,945.30 | 2,034.75 | +4.60% | 3/8 | +0.78% 至 +8.45% | 1,958.75 | 1,951.35 | -0.38% |
| H 池畔聚落 | 740.10 | 1,234.95 | 1,234.05 | -0.07% | 6/8 | -1.08% 至 +0.93% | 1,323.75 | 1,342.50 | +1.42% |
| I 林间营地 | 806.40 | 1,467.35 | 1,472.05 | +0.32% | 4/8 | -0.18% 至 +0.83% | 1,503.30 | 1,498.50 | -0.32% |
| J 花市广场 | 747.05 | 1,328.85 | 1,322.65 | -0.47% | 6/8 | -0.68% 至 -0.25% | 2,322.55 | 2,346.75 | +1.04% |
| K 溪谷栈桥 | 823.85 | 1,561.15 | 1,550.80 | -0.66% | 4/8 | -1.17% 至 -0.15% | 1,699.65 | 1,707.55 | +0.46% |
| L 海滨花街 | 798.30 | 1,510.20 | 1,464.80 | -3.01% | 4/8 | -3.83% 至 -2.17% | 2,558.05 | 2,402.55 | -6.08% |

按变化率保留两位小数判断方向。全部十二景中，两次均快的有 C 密林、L 海滨花街。两次均慢的有 E 阶地住宅、B 庭院。结果方向改变或至少一次持平的有 大型街区、海岸、果园步道、河谷、林间营地、花市广场、溪谷栈桥、池畔聚落。

### 两批合并的完整档耗时

各景合并两批后，十二景中位耗时之和从 19,845.60 ms 到 19,813.65 ms，变化 -0.16%，R105 在 104/192 对中更快。每景各版均取 16 次耗时的中位数，先计算变化率再四舍五入。计时单位为毫秒。

两批中位耗时均下降的场景为密林、海滨花街。庭院与阶地住宅两批均上升。河谷复测两版均为 1,576.15 ms，仅有计时器浮点误差。其余场景的方向不稳定。

| 场景 | Classic | R104 | R105 | 变化 | 更快 |
| --- | ---: | ---: | ---: | ---: | ---: |
| A 河谷 | 764.7 | 1,525.8 | 1,520.8 | -0.32% | 7/16 |
| B 庭院 | 492.8 | 964.4 | 972.8 | +0.87% | 5/16 |
| C 密林 | 1,888.5 | 3,069.9 | 2,919.3 | -4.91% | 9/16 |
| D 海岸 | 507.5 | 987.9 | 964.4 | -2.37% | 11/16 |
| E 阶地住宅 | 683.3 | 1,492.9 | 1,526.9 | +2.28% | 7/16 |
| F 大型街区 | 2,215.1 | 2,237.6 | 2,210.4 | -1.22% | 11/16 |
| G 果园步道 | 1,170.9 | 1,955.7 | 1,972.5 | +0.86% | 8/16 |
| H 池畔聚落 | 698.5 | 1,299.6 | 1,308.3 | +0.68% | 10/16 |
| I 林间营地 | 831.1 | 1,486.2 | 1,478.5 | -0.52% | 9/16 |
| J 花市广场 | 843.0 | 1,580.6 | 1,684.6 | +6.57% | 9/16 |
| K 溪谷栈桥 | 881.7 | 1,647.0 | 1,658.4 | +0.69% | 8/16 |
| L 海滨花街 | 815.1 | 1,598.0 | 1,596.9 | -0.08% | 10/16 |

花市是合并值最容易误读的一景。首批 R104 / R105 的中位数为 1,328.85 / 1,322.65 ms，复测为 2,322.55 / 2,346.75 ms。同版两批样本区间完全分离。合并 16 个数后，中位数取首批最大值与复测最小值的平均，因而出现 +6.57%。逐对计算变化率的中位数为 −0.41%，且两批方向相反。保留全部观测，无法据此认定花市存在稳定的 6.57% 回退。海滨花街同样有批间漂移。

优先复查庭院与阶地住宅，两版逐对耗时变化中位数分别为 +2.77% 与 +1.96%。密林两批中位耗时均下降，合并后快 4.91%，但 16 对中只赢 9 对。与 R32 的历史对照另行检验。

### 与 R32 同机交替实测

[四景历史基线对照](../../artifacts/PetitMaker-R105-history.webp)

两版均固定同一份存档、相机与时钟，晴天中景 1280 × 720。每景六对，合计 48 次。R105 相对 R32 的四景中位耗时之和变化 -11.05%，16/24 对更快。表中耗时单位为毫秒，负变化表示更快。此结论只覆盖这四个机位与本机的软件渲染。

| 场景 | R32 | R105 | 变化 | 更快 | 逐对中位变化 | 去一对范围 | 绘制次数 | 三角形 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| E 阶地住宅 | 1,718.40 | 1,533.45 | -10.76% | 5/6 | -12.38% | -12.69% 至 -8.78% | 79 / 65 | 146,597 / 95,179 |
| F 大型街区 | 3,153.30 | 2,124.60 | -32.62% | 6/6 | -32.57% | -33.49% 至 -31.74% | 279 / 157 | 2,181,441 / 327,794 |
| C 密林 | 2,369.65 | 2,721.80 | +14.86% | 0/6 | +16.29% | +14.20% 至 +15.52% | 64 / 52 | 444,483 / 321,679 |
| D 海岸 | 1,228.75 | 1,153.95 | -6.09% | 5/6 | -8.18% | -7.14% 至 -5.02% | 45 / 36 | 84,600 / 48,933 |

绘制次数与三角形各按 R32 / R105 排列。R32 海岸使用替代苔石模型，R105 保留存档原模型。另三景两端的替换记录均为空。旧版没有 remodel 开关，日照和天空填充参数也不同。两端地图和镜头一致，几何与受光工作量不同。所有 R105 对照帧均与正式高清中景 PNG 逐字节相同。


### 每对内的耗时变化

另外按每对中的先后顺序分开检查，降低批内运行时长漂移对判断的影响。每对先用 R105 耗时除以该对 R104 耗时，再减一并转为百分数。合并两批后按 R105 先画和后画各取八对，报告各自中位数，并列出全部十六对中位数与获胜对数。此表与十二景两版各自取中位数再相除的口径不同。两组同向也无法排除系统负载波动。

| 场景 | R105 先画 | R105 后画 | 十六对中位变化 | 更快对数 |
| --- | --- | --- | --- | --- |
| A 河谷 | -1.94% | +3.68% | +1.61% | 7/16 |
| B 庭院 | +2.38% | +3.17% | +2.77% | 5/16 |
| C 密林 | -5.75% | +0.92% | -2.29% | 9/16 |
| D 海岸 | +1.26% | -2.88% | -1.77% | 11/16 |
| E 阶地住宅 | +3.07% | +0.66% | +1.96% | 7/16 |
| F 大型街区 | -3.20% | -1.38% | -2.35% | 11/16 |
| G 果园步道 | +0.60% | -0.53% | -0.53% | 8/16 |
| H 池畔聚落 | -0.39% | -0.84% | -0.39% | 10/16 |
| I 林间营地 | +0.81% | -1.68% | -1.12% | 9/16 |
| J 花市广场 | +1.62% | -2.00% | -0.41% | 9/16 |
| K 溪谷栈桥 | +0.37% | -0.47% | +0.08% | 8/16 |
| L 海滨花街 | -3.71% | -2.30% | -2.89% | 10/16 |

### 分解首测的平均时间

提交阶段可能因驱动阻塞而延长，不能当成纯 JavaScript 耗时。时间单位均为毫秒。

| 场景 | R104 提交 | R105 提交 | R104 等待读回 | R105 等待读回 |
| --- | --- | --- | --- | --- |
| 河谷 | 7.74 | 10.24 | 1,493.15 | 1,428.23 |
| 庭院 | 3.71 | 6.26 | 946.15 | 953.54 |
| 密林 | 7.50 | 6.31 | 3,456.99 | 3,003.85 |
| 海岸 | 3.23 | 2.90 | 935.94 | 936.69 |
| 阶地住宅 | 5.39 | 7.77 | 1,508.51 | 1,545.88 |
| 大型街区 | 12.53 | 13.77 | 2,176.96 | 2,131.76 |
| 果园步道 | 7.60 | 7.20 | 2,036.01 | 2,031.85 |
| 池畔聚落 | 4.88 | 3.61 | 1,254.49 | 1,246.24 |
| 林间营地 | 11.30 | 7.21 | 1,472.69 | 1,463.45 |
| 花市广场 | 3.39 | 5.41 | 1,332.36 | 1,317.40 |
| 溪谷栈桥 | 4.65 | 3.78 | 1,563.38 | 1,562.05 |
| 海滨花街 | 5.43 | 5.18 | 1,497.26 | 1,463.61 |

### R105 尾部时间和资源

每组只有八次采样，最近秩的 P95 和 P99 均为该组最大值。吞吐为 1000 除以同步读回的平均毫秒数。加载和切换为单次观察，未隔离初次着色器编译。资源列为 Three.js 计数，不代表显存字节。未在真实显卡、手机或频繁编辑过程中测试。

| 场景 | 均值 ms | P95/P99 ms | 读回帧/秒 | 绘制调用 | 三角形 | 几何体 | 纹理 | 加载 ms | 切换 ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 1,438.46 | 1,545.70 | 0.70 | 71 | 126011 | 160 | 13 | 9448 | 425 |
| 庭院 | 959.80 | 1,003.10 | 1.04 | 55 | 72381 | 164 | 12 | 11353 | 7 |
| 密林 | 3,010.16 | 3,330.30 | 0.33 | 52 | 321679 | 161 | 12 | 34648 | 29 |
| 海岸 | 939.59 | 957.60 | 1.06 | 36 | 48933 | 126 | 11 | 6103 | 12 |
| 阶地住宅 | 1,553.65 | 1,750.80 | 0.64 | 65 | 95179 | 146 | 10 | 12651 | 15 |
| 大型街区 | 2,145.54 | 2,262.40 | 0.47 | 157 | 327794 | 371 | 15 | 44018 | 15 |
| 果园步道 | 2,039.05 | 2,184.20 | 0.49 | 54 | 139425 | 136 | 12 | 11505 | 9 |
| 池畔聚落 | 1,249.85 | 1,339.40 | 0.80 | 69 | 98186 | 153 | 12 | 8560 | 10 |
| 林间营地 | 1,470.66 | 1,490.30 | 0.68 | 80 | 119210 | 160 | 12 | 11875 | 28 |
| 花市广场 | 1,322.81 | 1,355.50 | 0.76 | 67 | 125445 | 147 | 12 | 9954 | 9 |
| 溪谷栈桥 | 1,565.83 | 1,637.30 | 0.64 | 82 | 147987 | 192 | 12 | 15981 | 16 |
| 海滨花街 | 1,468.79 | 1,523.30 | 0.68 | 49 | 100288 | 169 | 12 | 21985 | 20 |

## 六、工程验证与复现

固定帧与计时使用下列提交。拍摄脚本从编辑器工作树读取提交号。验证和归档脚本使用 721775b1919b6e599aedf8a989df554e3aa866e1。多智能体并行开展单项试验、证据整理和独立评审。另用本轮脚本复算 R104，结果 JSON 与已发布版本逐字节一致。增量包的基底与跨版本往返测试通过，十种异常输入均被拒绝。

| 用途 | 提交 |
| --- | --- |
| R51 Classic | e2a582f64681765fe6d34721b9de4ef37b0a43ae |
| R95 步行参考脚本 | bf787bf4d88289d8a371f60094aa9524104a827f |
| R32 历史对照 | c01fcff4de2ded228a35bcd7c82b1e838f383f8e |
| R104 对照 | f3fc8e3812db6c9f30a0641fa199087663e4991e |
| R104 评审脚本 | 571cccc3b84195bfcf5569d2785bbac4cb0d8279 |
| 树冠顶点着色单项试验 | 58b7f76814a3c30bca7abcf931dc351b1024377e |
| R105 渲染版本 | 2dfa4b5ce14febcbb2ab5efce91c6ed67562ee95 |

73 个测试文件中 504 项通过。类型检查、改动文件的 ESLint 和生产构建通过。构建仍提示部分压缩后代码块超过 500 kB。评审页在 1350 × 880 和 375 × 770 两种视口下各验证 36 个机位、24 组滑动对比。同步转镜为 1920 × 1080，共 54 秒、216 帧。生产界面检查覆盖 22 个预设，按 Classic、HQ、Ultra、Classic 的顺序切换，四次都检查正面细节、步行入口和街景退出恢复。编辑器中的庭院和果园分别前进约 1.2 格和 1.2 格，退出相机误差为零。另有 21 种异常注入全部被拒绝，包括改动树种原顶点、种植矩阵、遮光表尺寸、像素、采样方式、片元程序和额外绑定。

### 恢复证据与复算

将 [R92 基底](../../artifacts/PetitMaker-R92-data.zip)、[R93 增量](../../artifacts/PetitMaker-R93-delta.zip)、[R94 增量](../../artifacts/PetitMaker-R94-delta.zip)、[R95 增量](../../artifacts/PetitMaker-R95-delta.zip)、[R96 增量](../../artifacts/PetitMaker-R96-delta.zip)、[R97 增量](../../artifacts/PetitMaker-R97-delta.zip)、[R98 增量](../../artifacts/PetitMaker-R98-delta.zip)、[R99 增量](../../artifacts/PetitMaker-R99-delta.zip)、[R100 增量](../../artifacts/PetitMaker-R100-delta.zip)、[R101 增量](../../artifacts/PetitMaker-R101-delta.zip)、[R102 增量](../../artifacts/PetitMaker-R102-delta.zip)、[R103 增量](../../artifacts/PetitMaker-R103-delta.zip)、[R104 增量](../../artifacts/PetitMaker-R104-delta.zip)、[R105 增量](../../artifacts/PetitMaker-R105-delta.zip) 和[结果 JSON](../../artifacts/PetitMaker-R105-results.json)放入仓库的 artifacts 目录。以下 Bash 代码段在同一个 shell 中按顺序执行，从包含本报告的仓库根目录开始。使用 Python 3、Node 24、项目依赖和支持硬链接的临时目录。复算只依赖归档和脚本，无需启动编辑器或重新评分。

归档有 857 个路径、653 份不同内容，其中 299 份复用旧包。复算结果与原 JSON 逐字节一致。重新生成 12 张图板及盲评材料，核对 24 段转镜摘要、四张步行图板和原尺寸补充观察的 24 张输入图片。附加的三个机位各含两版 Classic 和高清原图及相机记录。P7 和 P10 的原尺寸参考另存在 lens/refs 目录中，供附加图板复算。

~~~bash
set -eu
repo=$PWD
s="$repo/scripts/rendering"
a="$repo/artifacts"
base="$a/PetitMaker-R92-data.zip"
delta="$a/PetitMaker-R105-delta.zip"
previous=()
for n in {93..104}; do
  previous+=(--previous "$a/PetitMaker-R$n-delta.zip")
done
work=$(mktemp -d)
evidence="$work/evidence"
export REVIEW_ROOT="$evidence" SCENES="$evidence/twelve"
python3 "$s/check-review-delta.py"
python3 "$s/review-delta.py" verify "$base" "$delta" "${previous[@]}"
python3 "$s/review-delta.py" restore "$base" "$delta" "$evidence" "${previous[@]}"
node "$s/challenge-originals.mjs" "$evidence" 105
node "$s/verify-round105.mjs" "$evidence" >"$work/recompute.json"
cmp "$work/recompute.json" "$a/PetitMaker-R105-results.json"
for k in B G G-wide; do
  node "$s/lens102/check-pair.mjs" "$evidence/lens/"{104,105}"-$k-"{classic,hq}
  node "$s/lens102/board.mjs" "$k" 104 105 "$evidence/lens" "$evidence/lens/refs" "$work/$k.webp"
done
for k in C G I J; do
  cmp "$evidence/audit104/$k-medium-hq.png" "$evidence/isolated/check/$k-medium-hq.png"
done
node "$s/verify-history102.mjs" "$evidence" "2dfa4b5ce14febcbb2ab5efce91c6ed67562ee95" EFCD 105 >"$work/history.json"
python3 -B - "$work" <<'PYDATA'
import json, sys
from pathlib import Path
folder = Path(sys.argv[1])
result = json.loads((folder / "recompute.json").read_text())
assert result["history"] == json.loads((folder / "history.json").read_text())
PYDATA
mkdir "$work/artifacts"
(cd "$work" && node "$s/audit-lighting90.mjs" 105)
~~~

果园三处观察窗的统计另外使用 NumPy 和 Pillow。以下命令仅在临时目录中链接归档内的全尺寸玩家参考。

~~~bash
mkdir -p "$work/stats/artifacts"
ln -s "$evidence/lens/refs" "$work/stats/artifacts/visual-regression"
OPENBLAS_NUM_THREADS=1 python3 -B "$s/lens102/lens_stats.py" "$work/stats" "$evidence/lens" 104 105 >"$work/play.json"
~~~

### 重建图板、盲评材料、视频与交互页

在新目录中重建，保留最初的证据。参考列使用归档的 640 × 360 单格。盲评图板的字节摘要依赖字体与图像库，本轮使用 Noto Sans CJK SC。视频需要 ffmpeg 和 ffprobe，交互检查需要 Playwright 与 Chromium。交互页支持四图、两种滑动对照、像素差定位和同步放大。

~~~bash
set -eu
rebuilt="$work/rebuilt"
mkdir "$rebuilt"
for name in audit51 audit104 audit105 audit-pairs105 audit-pairs105-reverse history105 players extra-refs ratings twelve lens; do
  ln -s "$evidence/$name" "$rebuilt/$name"
done
for name in order blind-hashes native-order; do
  ln -s "$evidence/$name.json" "$rebuilt/$name.json"
done
mkdir -p "$rebuilt/trials105/probes/lens"
for n in 51 104 105; do
  ln -s "$evidence/trials105/probes/lens/$n" "$rebuilt/trials105/probes/lens/$n"
done
export REVIEW_ROOT="$rebuilt"
node "$s/audit-board.mjs" 105
node "$s/canopy-board105.mjs" "$rebuilt" "2dfa4b5ce14febcbb2ab5efce91c6ed67562ee95" "$work/canopy.png"
cmp "$work/canopy.png" "$a/PetitMaker-R105-canopy.png"
node "$s/audit-board.mjs" 105 CDGK --close
for k in {A..L}; do
  cmp "$rebuilt/audit-board105/$k.json" "$evidence/audit-board105/$k.json"
done
CHECK_BLIND_HASHES=1 node "$s/blind-review.mjs" "$rebuilt" 105 "$work/blind" "$rebuilt/order.json"
node "$s/review95.mjs" --round=105 "$rebuilt" "$work/recompute.json" "$work/site"
node "$s/check-review95.mjs" --round=105 "$work/site/PetitMaker-R105-review.html"
node "$s/native-pairs105.mjs" "$rebuilt" "$work/native"
node "$s/lens-compare.mjs" "$evidence" 105 "$work/lens.html"
node "$s/check-lens-compare.mjs" "$work/lens.html" 105
node "$s/history-board102.mjs" "$rebuilt" "2dfa4b5ce14febcbb2ab5efce91c6ed67562ee95" "$work/history.webp" 105
node "$s/audit-reel.mjs" 105 ABCDEFGHIJKL "$work/reel.mp4"
~~~

### 从归档重新整理公开证据

这一步可选。从还原目录按清单选取固定帧、原始计时、额外机位、补丁和遮光记录，再从重建图板提取玩家参考单格。ZIP 时间戳可能不同，以下核对归档成员的内容。

~~~bash
set -eu
python3 -B "$s/stage-round105.py" "$evidence" "$work/public"
node "$s/stage-reference105.mjs" "$rebuilt" "$work/public"
diff -qr "$evidence" "$work/public"
python3 "$s/review-delta.py" pack "$base" "$work/new-delta.zip" "$work/public" "${previous[@]}"
~~~

### 再次拍摄和正式计时

复拍需要两个已安装依赖的独立工作树。将绝对路径变量 prev 和 next 分别指向 f3fc8e38 和 2dfa4b5c。在两个终端依次运行 npm run dev -- --host 127.0.0.1 --strictPort --port 5370 和 npm run dev -- --host 127.0.0.1 --strictPort --port 5371。拍摄脚本使用包含本报告的版本。历史对照另从渲染工作树读取固定摘要的 capture.mjs。复拍会产生新的计时与评审顺序，不能与归档原件混用。计时期间停下其他渲染、构建和测试。

~~~bash
set -eu
test "$(git -C "$prev" rev-parse HEAD)" = f3fc8e3812db6c9f30a0641fa199087663e4991e
test "$(git -C "$next" rev-parse HEAD)" = 2dfa4b5ce14febcbb2ab5efce91c6ed67562ee95
out="$work/recapture"
mkdir -p "$out/twelve"
for name in players extra-refs audit51 audit104; do
  ln -s "$evidence/$name" "$out/$name"
done
cp "$evidence"/twelve/?.json "$out/twelve/"
cp "$s/twelve-views.json" "$out/twelve/views.json"
export REVIEW_ROOT="$out" SCENES="$out/twelve"
export PREVIOUS_URL=http://127.0.0.1:5370 EDITOR_URL=http://127.0.0.1:5371
export NODE_DISABLE_COMPILE_CACHE=1 WIDTH=1280 HEIGHT=720 QUALITY=full WARM_SMALL=1 START_POSED=1 SAMPLES=1
t="$out/trials105"
mkdir -p "$t/source" "$t/probes/weather/105" "$t/probes/lens"
ln -s "$evidence/trials105/probes/weather/104" "$t/probes/weather/104"
for n in 51 104; do
  ln -s "$evidence/trials105/probes/lens/$n" "$t/probes/lens/$n"
done
cd "$next"
git diff --exit-code HEAD -- src public
git diff --exit-code 17e7b239 HEAD -- src/assets public src/config/catalog
node "$s/audit-saves.mjs" "$out/catalog"
for k in G C D K; do
  TRAIL_RENDERER_ROOT="$next" TRAIL_SOURCE="" STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_TRAIL=1 MODES=classic,hq TRAIL_VIEW_JSON="$(node -p "JSON.stringify(require('$s/trail-views95.json')['$k'])")" node "$s/capture.mjs" "$t/probes/lens/105" "$k" trail
done
node "$s/audit-board.mjs" 105 CDGK --close
mkdir -p "$out/lens"
for k in G B G-wide; do
  for mode in hq classic; do
    ln -s "$evidence/lens/104-$k-$mode" "$out/lens/104-$k-$mode"
    MODE="$mode" node "$s/lens102/capture.mjs" "$k" "$out/lens/105-$k-$mode"
  done
  node "$s/lens102/check-pair.mjs" "$out/lens/"{104,105}"-$k-"{classic,hq}
done
STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_SETTLE=1 MODES=classic,hq CHECK_ROADS=1 CHECK_LOD=1 MOVIE_VIEW=medium VIDEO_SECONDS=2 VIDEO_FPS=4 SWEEP=8 node "$s/capture.mjs" "$out/audit105" JBEFCGDKLHIA audit
node "$s/audit-board.mjs" 105
node "$s/audit-tree-geometry.mjs" --captures="$out/audit105" >"$out/trees.json"
STRICT_CATALOG=1 STRICT_NORMALS=1 MODES=classic,hq CHECK_SOURCE=1 node "$s/capture.mjs" "$out/first" EFBGACJKDLIH medium
cp "$out/first/"?-sources.json "$t/source/"
node "$s/audit-buried-batches.mjs" "$t/source"
node "$s/audit-local-terrain.mjs" "$t/source" >"$t/source/local.json"
node "$s/audit-margin-terrain.mjs" "$t/source" >"$t/source/margin.json"
STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_SETTLE=1 MODES=night,sunset,snow,ungraded,hq node "$s/capture.mjs" "$t/probes/weather/105" J focus
node "$s/audit-market-weather.mjs" "$t/probes/weather" 105
node "$s/blind-review.mjs" "$out" 105 "$out/blinded" "$out/order.json"
node "$s/native-pairs105.mjs" "$out" "$out/native"
node "$s/check-photo-walk.mjs"
TRAIL_UI=1 TRAIL_MAP=G TRAIL_VIEW_JSON="$(node -p "JSON.stringify(require('$s/trail-views95.json').G)")" node "$s/check-photo-walk.mjs"
CHECK_SETTLE=1 CHECK_ROADS=1 PAIRS=8 node "$s/audit-pairs.mjs" 105 "$prev" AFEGIBDJLKHC
CHECK_SETTLE=1 REVERSE_CLIENTS=1 PAIRS=8 node "$s/audit-pairs.mjs" 105 "$prev" FCDG
~~~

在相同端口重新启动两端服务后，按同一换序设置测余下八景。

~~~bash
cd "$next"
CHECK_SETTLE=1 REVERSE_CLIENTS=1 PAIRS=8 node "$s/audit-pairs.mjs" 105 "$prev" AEIBJLKH
~~~

### 复拍历史对照

正式计时结束后，在 5373 端口启动 R32 的干净工作树，绝对路径记为 OLD32。R105 保持使用 5371 端口。历史复测复用上面新拍的 R105 中景做校验，运行期间暂停其他渲染和构建。

~~~bash
set -eu
test "$(git -C "$OLD32" rev-parse HEAD)" = c01fcff4de2ded228a35bcd7c82b1e838f383f8e
node "$s/history-pairs102.mjs" "$out" "$OLD32" "$next" EFCD 105
node "$s/verify-history102.mjs" "$out" "2dfa4b5ce14febcbb2ab5efce91c6ed67562ee95" EFCD 105 >"$out/history.json"
~~~

### 单项试验复拍

保留 R104 服务。在另一份 R104 干净工作树 trial 中应用证据包内的 patches/simple.patch，提交后在端口 5374 启动 Vite。应用命令为 git apply "$evidence/patches/simple.patch"，只提交这一份补丁。重新提交会产生不同的 Git 版本号，归档校验仍固定原提交。

~~~bash
set -eu
cd "$trial"
test "$(git rev-parse HEAD^)" = f3fc8e3812db6c9f30a0641fa199087663e4991e
git diff --quiet HEAD -- src
git show --format= HEAD | cmp "$evidence/patches/simple.patch" -
export REVIEW_ROOT="$work/isolated" EDITOR_URL=http://127.0.0.1:5374 SCENES="$evidence/twelve"
mkdir -p "$REVIEW_ROOT/check"
for k in 51 104; do ln -s "$evidence/audit$k" "$REVIEW_ROOT/audit$k"; done
selection=CGI
MODES=hq CHECK_SETTLE=1 STRICT_CATALOG=1 STRICT_NORMALS=1 node "$s/capture.mjs" "$REVIEW_ROOT/check" CGIJ medium
for k in C G I J; do
  cmp "$REVIEW_ROOT/audit104/$k-medium-hq.png" "$REVIEW_ROOT/check/$k-medium-hq.png"
done
ln -s "$REVIEW_ROOT/check" "$REVIEW_ROOT/audit105"
CHECK_SETTLE=1 PAIRS=8 node "$s/audit-pairs.mjs" 105 "$prev" "$selection"
~~~

### 工程测试和构建恢复

另在干净的 R105 渲染工作树运行测试和生产构建。界面检查需要将生产构建通过 Vite preview 运行在 127.0.0.1 的 5187 端口，检查脚本从包含本报告的工作树读取。

~~~bash
cd "$next"
npm run test:run -- --fsModuleCache=false --maxWorkers=1 --testTimeout=180000 --hookTimeout=180000 src/__tests__/view/map3d src/__tests__/spec/interface/{one-view.test.tsx,scene-views.test.ts,scene-chrome.test.tsx}
node_modules/.bin/tsc -p src/__tests__/tsconfig.json
git diff --name-only -z 1984825b HEAD -- 'src/*.ts' 'src/*.tsx' | xargs -0 node_modules/.bin/eslint
npm run build
~~~

另开终端，在 next 工作树运行 npm run preview -- --host 127.0.0.1 --port 5187 --strictPort。回到原 shell 后执行以下检查。

~~~bash
cd "$next"
PROD_ROUND=105 node "$s/check-street-production.mjs"
cd "$repo"
~~~

本轮图板、视频、交互页、构建差分、结果和增量证据保存在工作区。完整网页 ZIP 通过临时卷提供，可从 [R92 构建基底](../../artifacts/PetitMaker-R92-web.zip) 和 [R105 构建差分](../../artifacts/PetitMaker-R105-web.zip.zst) 恢复，校验值见下表。本轮通过硬链接复用了 408 个相同静态资源和 185 个相同的临时采集文件。工作区持久卷空间不足，已将 R42 源码压缩包的原路径指向临时卷的相同内容。持久卷仍保存以 R50 包为基底的差分，原包 SHA-256 为 `c9e5fdb2bb3c1cfbbee3e202b0803f9a62bdd86d634514abc7bedbcdca8b72d9`。可用 `python3 -B /workspace/scratch/r105/sources.py offload 42` 重建，或用 restore 42 恢复为普通文件。

逐字节核验 287 份早期单帧、录像和试验解包副本，回收其临时文件及链接，已保留持久 ZIP、路径清单和恢复脚本。原临时路径现需在仓库根目录执行 `python3 -B /workspace/scratch/r105/storage/cold105.py restore --confirm 584df3552745f27604627c08f3dfde59c05f8fb58e434f5f301531f97eb91326` 才能使用。

分项实测结束后回收三个无修改工作树与对应的 5374 开发缓存。保留三条分支，可用 /workspace/scratch/r105/restore.sh 重建。

另对 R104 未采用方案目录中 120 份内容与权限均相同的临时文件改用硬链接，保留全部路径与校验记录，节省约 115 MiB。

~~~bash
set -eu
cd "$repo"
zstd -d --long=28 --patch-from=artifacts/PetitMaker-R92-web.zip artifacts/PetitMaker-R105-web.zip.zst -o "$work/PetitMaker-R105-web.zip"
sha256sum "$work/PetitMaker-R105-web.zip"
~~~

## 七、交付文件

| 文件 | MiB | SHA-256 |
| --- | --- | --- |
| PetitMaker-R105-B.webp | 0.68 | `a75b5c7cdc76f9b3090cccc2736a4718194baaef9df48ba011e01bf50bec7468` |
| PetitMaker-R105-G-wide.webp | 0.51 | `4f7aa9f9a14b12b75a52a8a67058a96866de43e9126a7488bb45b88a895a3795` |
| PetitMaker-R105-G.webp | 0.45 | `74d227b4c6c8f8a3442cb9e593d07b074348214181c4d376f88262ae0c1d9bee` |
| PetitMaker-R105-canopy.png | 1.68 | `720fd8bfca3a84a9b5d19c5bd81ad983e8b8d320486fa43abf50da15838993d2` |
| PetitMaker-R105-delta.zip | 70.41 | `6da993cce5b309fe3404b23e5ddd4c4a21c5fe5b6f7937d0ffa2de83dfc21aa2` |
| PetitMaker-R105-history.webp | 1.50 | `72178ee88c4b900063d4c3f54d612bcff74006dae362230bfc68ff8e41228b9f` |
| PetitMaker-R105-lens.html | 9.25 | `1d586a72442018ed1373b78eb548df838d72d88350bce797bb6184d1d49a48e8` |
| PetitMaker-R105-lighting.png | 1.39 | `011aa4dc0c75189c270269f16067540510bd045af606414a640d603537cf0d48` |
| PetitMaker-R105-reel.mp4 | 20.47 | `5869e0c8c6169a454eb9921d5ec78563372ddcb71dcfd4c7140bd1152d3e97fa` |
| PetitMaker-R105-results.json | 0.27 | `638fbfe20d638d832dc62d286dcb011998a32f0ba54cfb1791d172b6acbd0121` |
| PetitMaker-R105-review.html | 15.85 | `604b46fe512d262253acb879f2c6ec50e3d6d1dfbcff7c461aea54d04c3cf21b` |
| PetitMaker-R105-web.zip | 113.41 | `0ba49426aa42fa45361b9e003d4596beab5a6f25641e1528586e84b0923f8408` |
| PetitMaker-R105-web.zip.zst | 2.41 | `9957d7e3154d5738d011ce6cac0954aa883a3c548ea0e0e6e4facb5995a474a0` |

## 后续验证

下轮先在固定机位验证两项独立候选。密林尝试先写入不透明树冠的深度，再绘制颜色，逐帧核对原始图像、风动、阴影和额外几何开销。光照试验用云影分开重复树列和建筑立面的明暗，保持原材质绑定。两项均未进入 R105。庭院、阶地与花市需缩短两批的间隔，再核对同一时间段内的成对变化。继续保留十二景、两版同批盲评与原尺寸复查。
