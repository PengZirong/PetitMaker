# R115　银杏与花树受光、针叶投影和顶点着色开销

独立盲评中，R114 均分 64.68，R115 均分 64.68。0 景上升，0 景下降，12 景同分。最高为河谷 69.22，最低为果园步道 59.40。0/12 达到 95 分。完整档首轮十二景的中位耗时之和变化 +0.77%，96 对中有 38 对更快。换序复测十二景变化 +0.79%，96 对中有 51 对更快。

各景合并两批后，十二景中位耗时之和从 18,163.55 ms 到 18,107.30 ms，变化 -0.31%，R115 在 89/192 对中更快。

R115 沿用存档中的模型、纹理和坐标。银杏和花树的叶层交界改为随植株位置变化的弧形受光，针叶树的透光程度也随植株变化。仅在投影中调整针叶间的小孔，树干和可见网格保持完整。另在编译阶段省去部分树木用不到的顶点计算。保留这组改动的依据是栈桥叶纹和营地部分机位的透光有局部改善，十二景的正式评分没有上升。营地近景出现反向偏好，需单独跟进。

性能判断以两批独立复测和逐对结果为主。两批都略慢，合并读数后出现反向的微小变化，不能认定有整体提速。

[树木渲染代码](../../src/view/map3d/vegetation/layer.ts)先检查整批顶点的树种和受光数据。只有全部满足专用程序条件时才启用简化路径，混合数据走通用程序，花瓣的透光衰减仍保留。相关断言见[树木图鉴测试](../../src/__tests__/view/map3d/catalog-tree.test.ts)和[枝叶受光测试](../../src/__tests__/view/map3d/branch-relief.test.ts)。

[交互评审页](../../artifacts/PetitMaker-R115-review.html) · [转镜对照](../../artifacts/PetitMaker-R115-reel.mp4) · [局部差异图](../../artifacts/PetitMaker-R115-lighting.png) · [实测数据](../../artifacts/PetitMaker-R115-results.json) · [构建差分](../../artifacts/PetitMaker-R115-web.zip.zst)

## 一、十二景独立复评

四列依次为其他存档的玩家实机、R51 Classic、R114 高清、R115 高清。后三列固定同一存档、相机与时钟，渲染尺寸 1280 × 720。A 至 D 每景两机位，其余每景三机位，共 32 组。玩家图用来判断空间尺度、配色和质感，无法做逐像素配准。

正式评审材料将两版静图和对应转镜逐景随机分配到 X、Y 列，图板固定保留实机和原版两列。每景一张图板，每格 640 × 360，转镜每版两秒，每秒四帧，合计 24 段、192 帧。评审前未提供版本对应关系与历史分数。保留所有分项与文字理由。两版在本轮重评，不能与上一轮不同评审直接相减。四处沿用的步行视角单独列示，不纳入固定场景评分。

| 机位对照 | R114 | R115 | 分差 | R115 匿名列 | 评审首项建议 |
| --- | --- | --- | --- | --- | --- |
| [A 河谷](../../artifacts/visual-regression/audit-board115/A.webp) | 69.22 | 69.22 | +0.00 | X | 让各级瀑布的泡沫宽度和流纹各有变化，细化圆木端面及岸边草缘。 |
| [B 庭院](../../artifacts/visual-regression/audit-board115/B.webp) | 59.67 | 59.67 | +0.00 | Y | 柔化路石与草地的直角接缝，让门廊光照延伸至台阶和路面。 |
| [C 密林](../../artifacts/visual-regression/audit-board115/C.webp) | 60.74 | 60.74 | +0.00 | Y | 先在树冠边缘增加独立叶簇和空隙，调整黄树分层形状，补林下漏光。 |
| [D 海岸](../../artifacts/visual-regression/audit-board115/D.webp) | 65.23 | 65.23 | +0.00 | X | 增加浅水透底与湿沙反光，细化码头板缝、支撑和岸边接缝。 |
| [E 阶地住宅](../../artifacts/visual-regression/audit-board115/E.webp) | 63.94 | 63.94 | +0.00 | X | 加厚草皮边缘，让泥层更自然，减轻河岸黑线并增加水面反光。 |
| [F 大型街区](../../artifacts/visual-regression/audit-board115/F.webp) | 66.21 | 66.21 | +0.00 | X | 加强树干根部与分枝造型，打破树冠平顶轮廓，丰富步道边缘。 |
| [G 果园步道](../../artifacts/visual-regression/audit-board115/G.webp) | 59.40 | 59.40 | +0.00 | X | 丰富树干分叉与根部形状，给挂果增加枝梗遮挡和柔和高光。 |
| [H 池畔聚落](../../artifacts/visual-regression/audit-board115/H.webp) | 67.63 | 67.63 | +0.00 | X | 给花簇增加可辨的花瓣和零散叶缘，丰富入池处向外扩散的波纹。 |
| [I 林间营地](../../artifacts/visual-regression/audit-board115/I.webp) | 66.13 | 66.13 | +0.00 | X | 加强火焰明暗与轮廓变化，并让附近木料和地面受光随之改变。 |
| [J 花市广场](../../artifacts/visual-regression/audit-board115/J.webp) | 63.23 | 63.23 | +0.00 | Y | 让石路沿单块石头收边，补足摊面材质和花树轮廓。 |
| [K 溪谷栈桥](../../artifacts/visual-regression/audit-board115/K.webp) | 69.18 | 69.18 | +0.00 | Y | 扩展瀑布下方泡沫和涟漪的变化范围，让草岸在转折处保持厚度。 |
| [L 海滨花街](../../artifacts/visual-regression/audit-board115/L.webp) | 65.53 | 65.53 | +0.00 | X | 减少石路纹理被截断的情况，给码头增加木板结构和水面反光。 |

按九项指标加权，单项满分 10 分。每列分别排除不可见项，再以可见项的加权平均乘以 10，四舍五入到百分制小数点后两位。下表仅在两版均可见的场景内取分项平均。Classic 作为原始资产和构图基线，未参加匿名版本评分。

| 指标 | 权重 | 可见景数 | R114 | R115 |
| --- | --- | --- | --- | --- |
| 地形与草皮 | 15% | 12 | 6.46 | 6.46 |
| 植被与树木 | 20% | 12 | 6.18 | 6.18 |
| 水体与瀑布 | 15% | 12 | 6.19 | 6.19 |
| 建筑与物体 | 15% | 11 | 6.50 | 6.50 |
| 光照与阴影 | 15% | 12 | 6.88 | 6.88 |
| 色彩与材质 | 8% | 12 | 6.64 | 6.64 |
| 相机与空间 | 5% | 12 | 7.08 | 7.08 |
| 环境氛围 | 4% | 12 | 6.77 | 6.77 |
| 动态表现 | 3% | 12 | 5.85 | 5.85 |

十二景的正式评分全部持平，常规八组原尺寸复核也都未选出优胜版。另请独立评审查看大型街区和林间营地的全部六个固定机位，街区三处持平，营地中景与侧景选 R115，近景选 R114。两组补充观察均不计入正式分数。

## 二、沿用四处步行机位

从 3D 自由视角将画心对准路面、桥面或近岸水面，从“标定”选择“从这里逛”。R115 使用与 R114 相同的[起始视角](../../scripts/rendering/trail-views95.json)，独立选择落脚点。对照使用 R114 已归档的实拍，另保留 R51 在同一落脚点回放的原版照片。

逐项核对三版的投影和视图矩阵、存档物件数、镜头方向、时钟及落脚方案。眼高为站立面上方 1.3 格。R115 的两种模式共八次退出相机记录均还原，两版 Classic 在四处机位与 R51 的 PNG 逐字节相同。下表记录 R115 的三次选点查询，单位为毫秒，可能包含首次碰撞索引构建，不含绘制。像素差取 R114 和 R115 高清画面。

| 步行机位 | 眼位 x、y、z | 俯角 | Classic 三次 | 高清三次 | 变化像素 | 最大通道差 |
| --- | --- | --- | --- | --- | --- | --- |
| [C 密林](../../artifacts/visual-regression/audit-board115/C-trail.webp) | -23.24 / 1.38 / -19.72 | 6.40° | 80.20 / 1.60 / 1.10 | 7.10 / 18.80 / 6.20 | 106,096 | 84 |
| [D 海岸](../../artifacts/visual-regression/audit-board115/D-trail.webp) | -14.82 / 1.38 / 56.37 | 3.42° | 25.30 / 2.00 / 0.80 | 4.20 / 1.80 / 1.20 | 0 | 0 |
| [G 果园步道](../../artifacts/visual-regression/audit-board115/G-trail.webp) | -25.70 / 1.38 / -22.45 | 6.40° | 61.30 / 2.10 / 1.20 | 2.00 / 1.00 / 0.80 | 26,801 | 57 |
| [K 溪谷栈桥](../../artifacts/visual-regression/audit-board115/K-trail.webp) | -21.28 / 1.38 / -23.00 | 0.74° | 16.80 / 1.20 / 1.00 | 1.00 / 0.50 / 0.60 | 77,186 | 69 |

### 原尺寸补充观察

另一位独立评审查看八组原尺寸静帧。沿用阶地住宅、池畔聚落、溪谷栈桥近景，河谷中景，密林玩家构图，海岸与溪谷栈桥步行镜头。另保留庭院玩家构图，观察门前台阶和路口。八处均与 R114 的补充观察机位一致。每组含一张玩家参考和两版各自的高清画面。评审前分别打乱两版的顺序。这项观察只用于判断局部水体、光照与空间层次，不重算正式成绩。

| 机位 | X / Y | 偏好 | 理由 | 主要问题 |
| --- | --- | --- | --- | --- |
| 阶地住宅近景 | R115 / R114 | 持平 | 两图的草坡明暗、石路纹理和屋檐阴影都很接近。 | 远处草丛呈细碎尖点，草地与坡面交界略显生硬。 |
| 河谷中景 | R115 / R114 | 持平 | 两图的瀑布白沫、水面透光感和林间阴影相近。 | 远处台地侧壁的明暗条纹重复明显。 |
| 池畔聚落近景 | R114 / R115 | 持平 | 两图的花冠层次、落水亮度与池底光纹难分优劣。 | 瀑布水帘有些模糊，边缘像整齐的切面。 |
| 溪谷栈桥近景 | R115 / R114 | 持平 | 两图的水纹清晰度、岸边阴影和桥面质感相当。 | 近景木板的明暗条纹过于均匀，木纹细节偏少。 |
| 庭院玩家构图 | R114 / R115 | 持平 | 两图的门廊暖光、屋顶高光与小径质感接近。 | 石子路边缘笔直切断石块，和草地的过渡较硬。 |
| 密林玩家构图 | R115 / R114 | 持平 | 两图都能分清树冠前后层次，叶片明暗的细微变化未明显影响观感。 | 金黄树冠的层叠形状重复，近处果实棱角较明显。 |
| 海岸步行 | R114 / R115 | 持平 | 两图沙地亮度、礁石阴影和远景雾感相当。 | 海面横向色带明显，岸边白浪缺少泡沫细节。 |
| 溪谷栈桥步行 | R115 / R114 | 持平 | 两图树冠局部明暗略有差别，桥面、栏杆与远景的整体观感相近。 | 近处桥面纹理横向拉伸，树冠底部轮廓较硬。 |

### 街区与营地光影补评

前八组没有覆盖上轮光照失分的大型街区和林间营地。第三位独立评审另看这两景全部六组静帧，使用新的匿名顺序。以下列出所有选择，包括偏好 R114 的机位。

| 机位 | X / Y | 偏好 | 理由 | 主要问题 |
| --- | --- | --- | --- | --- |
| 大型街区中景 | R115 / R114 | 持平 | 前景黄树的层间阴影和左侧粉树的落影都很接近，远看没有明显优劣。 | 左侧几株粉树的投影连成一片，树下少见漏光。 |
| 林间营地近景 | R114 / R115 | R114 | 左前方松树的投影里有几处不规则的亮隙，树影从树根向外散开更自然。 | 近处松树下层枝叶仍大片发暗，层次不易分辨。 |
| 大型街区侧景 | R115 / R114 | 持平 | 左前黄树叶层的明暗和中间两株绿树的投影几乎一样，细小变化不影响观感。 | 中央绿树的冠面偏平，树干上缺少透过枝叶的光斑。 |
| 林间营地中景 | R114 / R115 | R115 | 左侧松林下的亮斑大小错落，树影边缘也有缺口，林下透光更自然。 | 松树各层的明暗分界仍像整圈色带。 |
| 大型街区近景 | R115 / R114 | 持平 | 亭子左侧树影里的光斑和右侧绿树冠的受光都很相似，没有明确优劣。 | 右侧相邻树冠的亮度太接近，重叠处不易看出前后关系。 |
| 林间营地侧景 | R114 / R115 | R115 | 左侧林下和瀑布旁的草地上，几处零散亮斑打破了连片暗影，透光更自然。 | 右下黄树的叶层仍像一叠厚圆盘，层间暗缝过于规整。 |

## 三、原始材质与存档

图鉴及原资产对照 17e7b239 与 R51。十二份公开测试存档有 170 种条目、7,224 个放置项，其中有 3,908 个道路格、3,316 个模型实例。核对加载、Classic、高清、恢复 Classic 的记录，规范化临时 UUID 后保留引用关系。未将私人蓝图纳入公开测试证据。

核对 325 组模型、56 组树木数据、169 组受光绑定和 15 批道路，包含材质和纹理引用、模型顶点及法线、涂装、道路 UV、物件摆放和恢复状态。R114 与 R115 各 32 张固定机位 Classic 合计 64 张与 R51 的 PNG 字节一致。复算还校验 R51 的原始像素、相机和旧版资产绑定的固定摘要，避免两版一起改动仍被判为一致。

[水面属性](../../scripts/rendering/verify-wake-streams107.mjs)沿用 R114 的独立重建摘要。两版高清逐景核对归一化单字节波纹流、分块清单、顶点几何与流向。十二份结果与本轮重新复算的 R114 水面摘要一致。树皮标记只在着色器的插值通道中携带额外光照信息。测试遍历图鉴两档树木，要求每个三角形的原始树皮标记一致。

逐格核对 283,920 格地形，14 批地表被完全遮盖，3 批为大型街区的底层补面。每个存档按原版和高清两组进行核对，24 组地块检查各拒绝两项异常。下表中的高清变化像素是逐景所有正式机位的总数。它反映画面差异，资产身份由上述记录和原始摘要单独检查。

| 场景 | 物件组 | 树木流 | 受光绑定 | 道路批次 | 高清变化像素 | 最大差值 |
| --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 15 | 5 | 9 | 1 | 156,551 | 56 |
| 庭院 | 15 | 3 | 10 | 1 | 48,678 | 62 |
| 密林 | 12 | 5 | 9 | 1 | 488,426 | 72 |
| 海岸 | 8 | 1 | 5 | 0 | 0 | 0 |
| 阶地住宅 | 16 | 0 | 13 | 1 | 0 | 0 |
| 大型街区 | 151 | 12 | 37 | 5 | 260,893 | 62 |
| 果园步道 | 15 | 6 | 11 | 1 | 331,187 | 65 |
| 池畔聚落 | 16 | 5 | 12 | 1 | 279,121 | 56 |
| 林间营地 | 16 | 3 | 12 | 1 | 279,418 | 82 |
| 花市广场 | 25 | 5 | 21 | 1 | 96,157 | 55 |
| 溪谷栈桥 | 16 | 5 | 13 | 1 | 208,565 | 82 |
| 海滨花街 | 20 | 6 | 17 | 1 | 311,866 | 46 |

### J 花市广场

三个机位各三个铺装检查框合计 99,274 个像素，R115 高清与 R114 高清相差 0 个。近景另取门面、柜台、招牌、花坛、横路和路口六框，每种模式检查 131,309 个位置。两套区域有重叠，不能直接相加。各框均检查零差异，整帧变化点单列。

| 模式 | 全帧变化点 | 门面 | 柜台 | 招牌 | 花坛 | 横路 | 路口 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| night | 106 | 0 | 0 | 0 | 0 | 0 | 0 |
| sunset | 113 | 0 | 0 | 0 | 0 | 0 | 0 |
| snow | 90 | 0 | 0 | 0 | 0 | 0 | 0 |
| ungraded | 38245 | 0 | 0 | 0 | 0 | 0 | 0 |
| hq | 38220 | 0 | 0 | 0 | 0 | 0 | 0 |

## 四、附加视角与固定区域测量

### 庭院与果园的 Play 视角

[原尺寸滑动对比](../../artifacts/PetitMaker-R115-lens.html) · [庭院门廊](../../artifacts/PetitMaker-R115-B.webp) · [果园人物尺度](../../artifacts/PetitMaker-R115-G.webp) · [果园双树间距](../../artifacts/PetitMaker-R115-G-wide.webp)

三张附加图板使用玩家参考原图和两版各自进入 Play 后的实拍，分别校验同一机位的相机矩阵与存档摘要。本轮三处的两版 Classic 图像逐字节相同，合并展示。高清对照分别保留两版原图。附加机位不参与盲评。

[原尺寸裁片](../../artifacts/PetitMaker-R115-crowns.png)里，栈桥银杏下缘的八像素间隔亮度差从 7.09 增至 8.93，相邻树干不变。街区银杏从 17.11 增至 17.73，营地树下从 7.20 增至 7.53。帐篷和果园两处对照窗的指标不变。营地中景和侧景的光斑分布获得偏好，近景的亮隙却显得没有上一版自然。街区黄树仍有一圈圈的层叠感，树下也有大块相连的暗影。

### 同机位的整帧绘制量

从证据包 audit114 和 audit115 的逐帧记录中，对比 32 个高清机位的绘制调用、三角形、几何体和纹理数量。四项均相同的有 32 个机位，存在变化的有 0 个机位。整帧还包括地面和建筑。资源计数不能证明原资产身份，因此另行检查绑定。

### 树木间遮光

[遮光表校验](../../scripts/rendering/verify-grove97.mjs)逐一核对原模型顶点、变换摘要、采样器、绑定对象和已链接的着色器。通过独立的邻树配对算法复算每个字节，并校验 R92 保留的资产摘要。共 11 张表，1,096,128 字节，2,567 个方向通道非零。树木顶点共有 21 处绑定。

### 局部变化

下表沿用既有七个 400 × 200 像素观察窗，及[机位清单](../../scripts/rendering/details104.mjs)中的庭院玩家构图的门前石路和路口，左上角坐标为 (456, 286)。八处窗口均沿用 R114 机位与坐标。果园近景和花市侧景继续用于局部观察。明度按 RGB 三通道乘以 0.2126、0.7152、0.0722 求和。离线页的差异图从无损 PNG 取每 2 × 2 区域的最大通道差，WebP 只用作查看。

| 机位 | 变化点 | 通道差至少 8 | 最大通道差 | 明度均值变化 |
| --- | --- | --- | --- | --- |
| B-player | 0 | 0 | 0 | +0.000 |
| E-focus | 0 | 0 | 0 | +0.000 |
| A-medium | 3235 | 999 | 37 | +0.188 |
| H-focus | 0 | 0 | 0 | +0.000 |
| K-focus | 0 | 0 | 0 | +0.000 |
| G-focus | 7211 | 2984 | 65 | +1.001 |
| C-player | 27957 | 11609 | 47 | +1.445 |
| J-side | 0 | 0 | 0 | +0.000 |

### 同机位画面统计

逐帧从无损 PNG 计算，结果 JSON 中的 metrics 包含 36 个机位、三版共 108 帧。每帧提供 RGB、明度、HSV 饱和度的 16 档直方图。下表只对正式机位求等权平均，同一格按 R114 / R115 排列。局部对比为水平和竖直两侧邻点的平均绝对明度差。边缘指横纵两侧差构成的向量长度至少 24。高频残差是中心与上下左右均值的绝对差。绿色占比指 G 同时高出 R、B 超过 8 的像素比例，无法直接换算植被覆盖。未按画面明暗推断实际阴影覆盖，也未对不同存档的玩家图套用像素相似度评分。

| 场景 | 平均明度 | 平均饱和度 % | 局部对比 | 边缘 % | 高频残差 | 绿色 % |
| --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 139.384 / 139.554 | 45.703 / 45.715 | 5.676 / 5.681 | 10.255 / 10.257 | 1.836 / 1.840 | 74.040 / 74.040 |
| 庭院 | 151.107 / 151.077 | 40.934 / 40.929 | 5.981 / 5.982 | 12.358 / 12.348 | 1.928 / 1.928 | 69.006 / 69.019 |
| 密林 | 128.258 / 128.690 | 45.138 / 45.194 | 7.188 / 7.234 | 12.788 / 12.886 | 2.504 / 2.524 | 54.471 / 54.471 |
| 海岸 | 161.749 / 161.749 | 41.822 / 41.822 | 4.200 / 4.200 | 6.355 / 6.355 | 1.329 / 1.329 | 43.261 / 43.261 |
| 阶地住宅 | 146.871 / 146.871 | 40.067 / 40.067 | 4.874 / 4.874 | 8.869 / 8.869 | 1.656 / 1.656 | 64.001 / 64.001 |
| 大型街区 | 140.881 / 141.046 | 47.100 / 47.124 | 6.403 / 6.413 | 12.361 / 12.384 | 2.244 / 2.248 | 52.123 / 52.117 |
| 果园步道 | 117.037 / 117.005 | 44.076 / 44.056 | 5.654 / 5.656 | 8.826 / 8.811 | 1.895 / 1.894 | 65.280 / 65.281 |
| 池畔聚落 | 138.612 / 138.785 | 43.879 / 43.871 | 5.629 / 5.635 | 9.959 / 9.962 | 1.781 / 1.781 | 72.573 / 72.575 |
| 林间营地 | 128.731 / 128.965 | 46.555 / 46.603 | 5.697 / 5.739 | 9.696 / 9.764 | 1.971 / 1.983 | 70.582 / 70.763 |
| 花市广场 | 146.023 / 146.165 | 38.152 / 38.153 | 8.563 / 8.574 | 18.389 / 18.431 | 2.720 / 2.723 | 47.902 / 47.904 |
| 溪谷栈桥 | 138.920 / 139.459 | 44.044 / 44.090 | 5.844 / 5.882 | 10.452 / 10.582 | 1.971 / 1.985 | 66.551 / 66.591 |
| 海滨花街 | 151.644 / 151.621 | 37.823 / 37.856 | 6.462 / 6.462 | 12.494 / 12.473 | 2.128 / 2.129 | 44.319 / 44.318 |

## 五、完整档性能

Chromium 的 ANGLE Vulkan SwiftShader 软件光栅化，1280 × 720，时钟固定为 2 秒，完整档，Ultra 关闭。渲染后同步读回一个像素，单位为毫秒，越短越好。Classic 为上版恢复原版后采样，并与 R51 对照。读回等待包含队列与驱动成本，不能代表实体显卡帧率。

### 计时口径与对照

### 五景固定区域

[五景原尺寸裁片](../../artifacts/PetitMaker-R115-crowns.png)包含 [R112 的七个窗口](../../scripts/rendering/crowns112.mjs)，另加 [R115 预先固定的三个窗口](../../scripts/rendering/crowns115.mjs)。密林取玩家构图，果园与栈桥取步行视角，大型街区和营地取上一轮光影退步的中景和近景。核实提交、相机矩阵、投影、时刻、物件数量、绘制次数、三角形与前版 PNG 摘要。亮度用 8 位图像的 0.299 R + 0.587 G + 0.114 B 表示。相隔八像素的绝对亮度差在同一行计算，均值变大不等于视觉质量提高。

| 位置 | 左上至右下，不含右下 | 平均亮度 R114 / R115 | P05 至 P95，R114 / R115 | 相隔八像素的平均亮度差 R114 / R115 |
|---|---|---:|---:|---:|
| 密林黄叶 | (536,424) 至 (662,499) | 178.52 / 177.11 | 124.0–215.1 / 121.1–215.3 | 18.07 / 18.03 |
| 密林果树 | (730,390) 至 (818,480) | 87.52 / 87.52 | 32.5–134.4 / 32.5–134.4 | 12.62 / 12.62 |
| 密林花树 | (760,112) 至 (898,166) | 154.10 / 151.76 | 84.7–202.2 / 84.6–200.3 | 22.49 / 22.62 |
| 果园侧枝 | (0,18) 至 (365,145) | 44.61 / 44.61 | 21.6–104.5 / 21.6–104.5 | 7.42 / 7.42 |
| 果园林下 | (108,241) 至 (170,343) | 85.15 / 85.15 | 58.8–152.5 / 58.8–152.5 | 17.48 / 17.48 |
| 栈桥黄叶下缘 | (74,233) 至 (302,285) | 84.93 / 96.63 | 64.2–117.1 / 71.8–134.2 | 7.09 / 8.93 |
| 栈桥树干 | (155,341) 至 (221,450) | 84.39 / 84.39 | 71.6–96.3 / 71.6–96.3 | 7.37 / 7.37 |
| 街区银杏 | (293,485) 至 (591,635) | 157.25 / 162.06 | 94.8–208.1 / 98.8–209.1 | 17.11 / 17.73 |
| 营地树下 | (178,389) 至 (356,533) | 78.84 / 79.74 | 34.0–146.1 / 34.6–146.3 | 7.20 / 7.53 |
| 帐篷对照 | (453,269) 至 (526,326) | 109.39 / 109.39 | 71.5–153.0 / 71.5–153.0 | 16.46 / 16.46 |

### 单独测量树木着色分支

在 R114 上单独测量 d2f59119 的顶点计算。只有整株树的每个顶点都不使用银杏和果树的投影时，才在编译时移除这些分支。对没有花瓣的紧凑树木材质，将对应的零值明确交给编译器。所有受测图像与 R114 逐字节一致。两批各六对，启动顺序、场景首对次序均交换。下表的计时未计入正式 192 对。

| 场景 | 首批变化 | 换序变化 | R114 ms | 试验 ms | 合并中位变化 | 逐对中位变化 | 更快 |
|---|---:|---:|---:|---:|---:|---:|---:|
| C | -3.72% | -2.84% | 2779.00 | 2700.20 | -2.84% | +0.96% | 5/12 |
| I | -3.61% | -2.12% | 1445.05 | 1428.85 | -1.12% | +0.46% | 5/12 |
| G | +1.72% | -1.73% | 1897.80 | 1890.90 | -0.36% | -1.09% | 7/12 |

合并后中位耗时之和从 6121.85 ms 到 6019.95 ms，变化 -1.66%，试验在 17/36 对中更快。密林和营地的两批中位耗时均下降，三个场景合并后各自中位耗时也都下降，固定帧和资产检查不变，因此将本项带入正式测试。逐对比较时密林和营地都只有 5/12 更快。结果尚不足以推断设备上有稳定收益。

### R115 与 R114 交替采样

每景停稳后采八对高清，再采八次 Classic，首轮共 288 个计时。第二轮交换浏览器启动顺序和每景首对的测量次序。换序首批为大型街区、密林、海岸与果园，共 96 次。另八景也预先安排复测，共 192 次，两批各含 192 次高清和 96 次 Classic 计时，另有 48 次 R32 历史复测，共 624 次。独立的顶点计算试验另计 36 对高清。首轮十二景的中位耗时之和变化 +0.77%，96 对中有 38 对更快。换序复测十二景变化 +0.79%，96 对中有 51 对更快。

上述四景首轮与换序的中位耗时之和变化分别为 -0.33% 和 +2.05%。另八景变化为 +1.55% 和 -0.14%。后八景使用独立进程复测，结果见 followup。合并的复测数据见 allReverse。

首测 Classic、R114、R115 的场景中位耗时之和分别为 10,620.50、17,852.90、17,990.35 毫秒。十二景换序复测分别为 11,117.20、18,455.70、18,602.00 毫秒。首测中位耗时下降的有密林、大型街区、林间营地、花市广场、海滨花街。增加的有河谷、庭院、海岸、阶地住宅、果园步道、池畔聚落、溪谷栈桥。“去一对范围”逐一去掉一对再重算变化率。若范围不跨零，表示这批数据的变化方向对单个样本不敏感，不能排除跨批次调度波动。

| 场景 | Classic | R114 | R115 | 变化 | 更快对数 | 去一对范围 | 复测 R114 | 复测 R115 | 复测变化 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A 河谷 | 665.25 | 1,310.55 | 1,416.05 | +8.05% | 3/8 | +4.46% 至 +11.74% | 1,325.10 | 1,324.75 | -0.03% |
| B 庭院 | 459.85 | 881.00 | 932.30 | +5.82% | 1/8 | +5.59% 至 +6.05% | 898.80 | 909.95 | +1.24% |
| C 密林 | 1,617.00 | 2,520.50 | 2,520.20 | -0.01% | 4/8 | -1.49% 至 +1.49% | 2,630.15 | 2,619.95 | -0.39% |
| D 海岸 | 452.70 | 937.10 | 952.55 | +1.65% | 3/8 | -0.18% 至 +3.52% | 913.15 | 922.15 | +0.99% |
| E 阶地住宅 | 614.40 | 1,328.60 | 1,357.65 | +2.19% | 1/8 | +1.08% 至 +3.31% | 1,395.50 | 1,354.20 | -2.96% |
| F 大型街区 | 1,986.40 | 2,114.65 | 2,065.80 | -2.31% | 6/8 | -3.84% 至 -0.75% | 2,362.15 | 2,498.20 | +5.76% |
| G 果园步道 | 1,087.35 | 1,799.15 | 1,808.35 | +0.51% | 3/8 | -0.01% 至 +1.03% | 1,967.40 | 1,994.10 | +1.36% |
| H 池畔聚落 | 596.55 | 1,164.60 | 1,184.85 | +1.74% | 2/8 | +0.88% 至 +2.60% | 1,166.40 | 1,192.40 | +2.23% |
| I 林间营地 | 796.45 | 1,419.90 | 1,405.00 | -1.05% | 3/8 | -2.33% 至 +0.24% | 1,466.90 | 1,455.90 | -0.75% |
| J 花市广场 | 732.60 | 1,332.75 | 1,312.80 | -1.50% | 3/8 | -1.84% 至 -1.15% | 1,317.20 | 1,273.90 | -3.29% |
| K 溪谷栈桥 | 857.05 | 1,568.10 | 1,571.35 | +0.21% | 4/8 | -2.78% 至 +3.29% | 1,569.85 | 1,561.70 | -0.52% |
| L 海滨花街 | 754.90 | 1,476.00 | 1,463.45 | -0.85% | 5/8 | -2.44% 至 +0.76% | 1,443.10 | 1,494.80 | +3.58% |

按变化率保留两位小数判断方向。全部十二景中，两次均快的有 C 密林、I 林间营地、J 花市广场。两次均慢的有 D 海岸、G 果园步道、B 庭院、H 池畔聚落。结果方向改变或至少一次持平的有大型街区、河谷、阶地住宅、海滨花街、溪谷栈桥。

### 两批合并的完整档耗时

各景合并两批后，十二景中位耗时之和从 18,163.55 ms 到 18,107.30 ms，变化 -0.31%，R115 在 89/192 对中更快。 每景每版合并 16 次读数后取中位数。单位为毫秒。先算百分比，再做显示舍入。

两批的中位耗时都下降的场景为密林、林间营地、花市广场。两批都上升的场景为庭院、海岸、果园步道、池畔聚落。其余场景随测量顺序改变了方向。

| 场景 | Classic | R114 | R115 | 变化 | 更快 |
| --- | ---: | ---: | ---: | ---: | ---: |
| A 河谷 | 671.7 | 1,310.7 | 1,346.4 | +2.72% | 6/16 |
| B 庭院 | 455.0 | 887.4 | 918.8 | +3.54% | 5/16 |
| C 密林 | 1,601.2 | 2,587.9 | 2,554.9 | -1.27% | 8/16 |
| D 海岸 | 439.0 | 919.1 | 945.0 | +2.81% | 5/16 |
| E 阶地住宅 | 638.8 | 1,371.0 | 1,356.7 | -1.04% | 7/16 |
| F 大型街区 | 2,003.9 | 2,221.3 | 2,162.7 | -2.64% | 10/16 |
| G 果园步道 | 1,088.2 | 1,904.7 | 1,854.2 | -2.65% | 6/16 |
| H 池畔聚落 | 630.5 | 1,164.6 | 1,192.3 | +2.38% | 6/16 |
| I 林间营地 | 796.5 | 1,435.6 | 1,432.7 | -0.21% | 9/16 |
| J 花市广场 | 720.2 | 1,332.8 | 1,296.2 | -2.74% | 9/16 |
| K 溪谷栈桥 | 853.2 | 1,569.8 | 1,566.8 | -0.19% | 9/16 |
| L 海滨花街 | 765.5 | 1,458.6 | 1,480.5 | +1.50% | 9/16 |

分批统计与合并统计的方向相反。两批中位数之和分别增加 0.77% 和 0.79%，合并后减少 0.31%。果园两批分别增加 0.51% 和 1.36%，合并却下降 2.65%，而且十六对里仅六对更快。中位数取决于样本排序，合并后取到的两条记录可能来自不同批次，不能用这个反转证明提速。庭院、海岸、果园和池畔两批都变慢，需继续排查。密林、林间营地和花市两批耗时均下降，但三景分别仅有 8、9 和 9 对更快，整体性能目标仍未达到。

### 与 R32 同机交替实测

[四景历史基线对照](../../artifacts/PetitMaker-R115-history.webp)

两版均固定同一份存档、相机与时钟，晴天中景 1280 × 720。每景六对，合计 48 次。R115 相对 R32 的四景中位耗时之和变化 -12.19%，16/24 对更快。表中耗时单位为毫秒，负变化表示更快。此结论只覆盖这四个机位与本机的软件渲染。

| 场景 | R32 | R115 | 变化 | 更快 | 逐对中位变化 | 去一对范围 | 绘制次数 | 三角形 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| E 阶地住宅 | 1,639.30 | 1,490.95 | -9.05% | 5/6 | -12.91% | -16.47% 至 -1.55% | 79 / 65 | 146,597 / 95,179 |
| F 大型街区 | 3,013.75 | 2,072.35 | -31.24% | 6/6 | -32.35% | -31.35% 至 -31.12% | 279 / 157 | 2,181,441 / 327,794 |
| C 密林 | 2,271.45 | 2,542.00 | +11.91% | 0/6 | +12.87% | +10.56% 至 +13.28% | 64 / 52 | 444,483 / 321,679 |
| D 海岸 | 1,113.80 | 953.25 | -14.41% | 5/6 | -14.78% | -15.12% 至 -13.71% | 45 / 36 | 84,600 / 48,933 |

绘制次数与三角形各按 R32 / R115 排列。R32 海岸使用替代苔石模型，R115 保留存档原模型。另三景两端的替换记录均为空。旧版没有 remodel 开关，日照和天空填充参数也不同。两端地图和镜头一致，几何与受光工作量不同。所有 R115 对照帧均与正式高清中景 PNG 逐字节相同。

### 每对内的耗时变化

另外按每对中的先后顺序分开检查，降低批内运行时长漂移对判断的影响。每对先用 R115 耗时除以该对 R114 耗时，再减一并转为百分数。合并两批后按 R115 先画和后画各取八对，报告各自中位数，并列出全部十六对中位数与获胜对数。此表与十二景两版各自取中位数再相除的口径不同。两组同向也无法排除系统负载波动。

| 场景 | R115 先画 | R115 后画 | 十六对中位变化 | 更快对数 |
| --- | --- | --- | --- | --- |
| A 河谷 | +0.58% | +2.97% | +1.20% | 6/16 |
| B 庭院 | +1.97% | +2.72% | +2.53% | 5/16 |
| C 密林 | -0.05% | -0.06% | -0.06% | 8/16 |
| D 海岸 | +0.69% | +2.57% | +0.90% | 5/16 |
| E 阶地住宅 | +1.44% | +0.63% | +0.96% | 7/16 |
| F 大型街区 | -1.37% | -2.56% | -1.57% | 10/16 |
| G 果园步道 | +1.20% | +0.44% | +0.68% | 6/16 |
| H 池畔聚落 | +1.65% | +2.89% | +2.43% | 6/16 |
| I 林间营地 | -1.94% | +0.13% | -0.13% | 9/16 |
| J 花市广场 | +1.42% | -2.68% | -0.93% | 9/16 |
| K 溪谷栈桥 | +0.46% | -0.89% | -0.89% | 9/16 |
| L 海滨花街 | -1.94% | +4.09% | -1.14% | 9/16 |

### 分解首测的平均时间

提交阶段可能因驱动阻塞而延长，不能当成纯 JavaScript 耗时。时间单位均为毫秒。

| 场景 | R114 提交 | R115 提交 | R114 等待读回 | R115 等待读回 |
| --- | --- | --- | --- | --- |
| 河谷 | 9.05 | 7.81 | 1,343.61 | 1,423.60 |
| 庭院 | 3.60 | 4.35 | 884.50 | 931.21 |
| 密林 | 3.97 | 3.60 | 2,607.85 | 2,618.06 |
| 海岸 | 3.51 | 3.16 | 952.64 | 973.18 |
| 阶地住宅 | 5.10 | 10.78 | 1,331.81 | 1,374.99 |
| 大型街区 | 19.44 | 38.21 | 2,164.14 | 2,019.83 |
| 果园步道 | 4.62 | 4.67 | 1,836.31 | 1,829.86 |
| 池畔聚落 | 4.64 | 5.79 | 1,157.95 | 1,186.47 |
| 林间营地 | 5.18 | 5.96 | 1,417.55 | 1,405.01 |
| 花市广场 | 6.26 | 8.49 | 1,326.80 | 1,345.40 |
| 溪谷栈桥 | 5.14 | 5.03 | 1,659.59 | 1,637.14 |
| 海滨花街 | 4.54 | 5.82 | 1,490.99 | 1,482.94 |

### R115 尾部时间和资源

每组只有八次采样，最近秩的 P95 和 P99 均为该组最大值。吞吐为 1000 除以同步读回的平均毫秒数。加载和切换为单次观察，未隔离初次着色器编译。资源列为 Three.js 计数，不代表显存字节。未在真实显卡、手机或频繁编辑过程中测试。

| 场景 | 均值 ms | P95/P99 ms | 读回帧/秒 | 绘制调用 | 三角形 | 几何体 | 纹理 | 加载 ms | 切换 ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 1,431.41 | 1,662.30 | 0.70 | 71 | 126011 | 160 | 13 | 9604 | 262 |
| 庭院 | 935.56 | 1,047.40 | 1.07 | 55 | 72381 | 164 | 12 | 12983 | 27 |
| 密林 | 2,621.66 | 3,277.30 | 0.38 | 52 | 321679 | 161 | 12 | 35565 | 16 |
| 海岸 | 976.34 | 1,081.80 | 1.02 | 36 | 48933 | 126 | 11 | 6759 | 7 |
| 阶地住宅 | 1,385.76 | 1,533.50 | 0.72 | 65 | 95179 | 146 | 10 | 11190 | 39 |
| 大型街区 | 2,058.04 | 2,229.00 | 0.49 | 157 | 327794 | 371 | 15 | 28567 | 7 |
| 果园步道 | 1,834.54 | 1,945.70 | 0.55 | 54 | 139425 | 136 | 12 | 10657 | 9 |
| 池畔聚落 | 1,192.26 | 1,278.30 | 0.84 | 69 | 98186 | 153 | 12 | 9889 | 130 |
| 林间营地 | 1,410.97 | 1,494.80 | 0.71 | 80 | 119210 | 160 | 12 | 12487 | 10 |
| 花市广场 | 1,353.89 | 1,566.60 | 0.74 | 67 | 125445 | 147 | 12 | 9629 | 7 |
| 溪谷栈桥 | 1,642.16 | 2,130.80 | 0.61 | 82 | 147987 | 192 | 12 | 15546 | 31 |
| 海滨花街 | 1,488.76 | 1,620.60 | 0.67 | 49 | 100288 | 169 | 12 | 21565 | 16 |

## 六、工程验证与复现

固定帧与计时使用下列提交。拍摄脚本从编辑器工作树读取提交号。验证和归档脚本使用 62240905ef84ee7fd726757d3d3663e2d5dd634d。多智能体并行开展受光和树木着色优化、证据整理和独立评审。开工时先复算 R114，结果 JSON 与已发布版本逐字节一致。增量包的基底与跨版本往返测试通过，十种异常输入均被拒绝。

| 用途 | 提交 |
| --- | --- |
| R51 Classic | e2a582f64681765fe6d34721b9de4ef37b0a43ae |
| R95 步行参考脚本 | bf787bf4d88289d8a371f60094aa9524104a827f |
| R32 历史对照 | c01fcff4de2ded228a35bcd7c82b1e838f383f8e |
| R114 对照 | 920905478ec86f51877a7d762885ce8aa4ed8db4 |
| R114 评审脚本 | 0b574e27c4f2b456ef9312c607bcbdae4753c2b9 |
| 着色路径独立试验 | d2f59119e5af1a1d298873cb83b57c32b803fac6 |
| R115 渲染版本 | aa5f8f1e98355118a7a5be8793d945f881499f1d |

77 个测试文件中 528 项通过。另有两项树冠测量测试通过，复核取样边界和亮度差。旧版测量结果逐字节一致。类型检查、改动的 src 文件 ESLint 和生产构建通过。构建仍提示部分压缩后代码块超过 500 kB。评审页在 1350 × 880 和 375 × 770 两种视口下各验证 36 个机位、24 组滑动对比。同步转镜为 1920 × 1080，共 54 秒、216 帧。生产界面检查覆盖 22 个预设，按 Classic、HQ、Ultra、Classic 的顺序切换，四次都检查正面细节、步行入口和街景退出恢复。编辑器中的庭院和果园分别前进约 1.2 格和 1.2 格，退出相机误差为零。另有 25 种异常注入全部被拒绝，包括改动树种原顶点、种植矩阵、遮光表尺寸、像素、采样方式、片元程序和额外绑定。

### 恢复证据与复算

将 [R92 基底](../../artifacts/PetitMaker-R92-data.zip)、[R93 增量](../../artifacts/PetitMaker-R93-delta.zip)、[R94 增量](../../artifacts/PetitMaker-R94-delta.zip)、[R95 增量](../../artifacts/PetitMaker-R95-delta.zip)、[R96 增量](../../artifacts/PetitMaker-R96-delta.zip)、[R97 增量](../../artifacts/PetitMaker-R97-delta.zip)、[R98 增量](../../artifacts/PetitMaker-R98-delta.zip)、[R99 增量](../../artifacts/PetitMaker-R99-delta.zip)、[R100 增量](../../artifacts/PetitMaker-R100-delta.zip)、[R101 增量](../../artifacts/PetitMaker-R101-delta.zip)、[R102 增量](../../artifacts/PetitMaker-R102-delta.zip)、[R103 增量](../../artifacts/PetitMaker-R103-delta.zip)、[R104 增量](../../artifacts/PetitMaker-R104-delta.zip)、[R105 增量](../../artifacts/PetitMaker-R105-delta.zip)、[R106 增量](../../artifacts/PetitMaker-R106-delta.zip)、[R107 增量](../../artifacts/PetitMaker-R107-delta.zip)、[R108 增量](../../artifacts/PetitMaker-R108-delta.zip)、[R109 增量](../../artifacts/PetitMaker-R109-delta.zip)、[R110 增量](../../artifacts/PetitMaker-R110-delta.zip)、[R111 增量](../../artifacts/PetitMaker-R111-delta.zip)、[R112 增量](../../artifacts/PetitMaker-R112-delta.zip)、[R113 增量](../../artifacts/PetitMaker-R113-delta.zip)、[R114 增量](../../artifacts/PetitMaker-R114-delta.zip)、[R115 增量](../../artifacts/PetitMaker-R115-delta.zip) 和[结果 JSON](../../artifacts/PetitMaker-R115-results.json)放入仓库的 artifacts 目录。以下 Bash 代码段在同一个 shell 中按顺序执行，从包含本报告的仓库根目录开始。使用 Python 3、Node 24、FFmpeg、ffprobe、项目依赖和支持硬链接的临时目录。复算只依赖归档和脚本，无需启动编辑器或重新评分。

归档有 820 个路径、623 份不同内容，其中 297 份复用旧包。复算结果与原 JSON 逐字节一致。重新生成 12 张图板及盲评材料，核对 24 段转镜摘要、四张步行图板和两组原尺寸补充观察的 24 与 18 张输入图片。附加的三个机位各含两版 Classic 和高清原图及相机记录。P7 和 P10 的原尺寸参考另存在 lens/refs 目录中，供附加图板复算。

~~~bash
set -eu
repo=$PWD
s="$repo/scripts/rendering"
a="$repo/artifacts"
base="$a/PetitMaker-R92-data.zip"
delta="$a/PetitMaker-R115-delta.zip"
previous=()
for n in {93..114}; do
  previous+=(--previous "$a/PetitMaker-R$n-delta.zip")
done
work=$(mktemp -d)
evidence="$work/evidence"
export REVIEW_ROOT="$evidence" SCENES="$evidence/twelve"
python3 "$s/check-review-delta.py"
python3 "$s/review-delta.py" verify "$base" "$delta" "${previous[@]}"
python3 "$s/review-delta.py" restore "$base" "$delta" "$evidence" "${previous[@]}"
node "$s/challenge-originals.mjs" "$evidence" 115
node "$s/verify-round115.mjs" "$evidence" >"$work/recompute.json"
cmp "$work/recompute.json" "$a/PetitMaker-R115-results.json"
for k in B G G-wide; do
  node "$s/lens102/check-pair.mjs" "$evidence/lens/"{114,115}"-$k-"{classic,hq}
  node "$s/lens102/board.mjs" "$k" 114 115 "$evidence/lens" "$evidence/lens/refs" "$work/$k.webp"
done
node "$s/verify-history102.mjs" "$evidence" "aa5f8f1e98355118a7a5be8793d945f881499f1d" EFCD 115 >"$work/history.json"
python3 -B - "$work" <<'PYDATA'
import json, sys
from pathlib import Path
folder = Path(sys.argv[1])
result = json.loads((folder / "recompute.json").read_text())
assert result["history"] == json.loads((folder / "history.json").read_text())
PYDATA
mkdir "$work/artifacts"
(cd "$work" && node "$s/audit-lighting90.mjs" 115)
~~~

庭院和果园的附加观察窗的统计另外使用 NumPy 和 Pillow。以下命令仅在临时目录中链接归档内的全尺寸玩家参考。

~~~bash
mkdir -p "$work/stats/artifacts"
ln -s "$evidence/lens/refs" "$work/stats/artifacts/visual-regression"
OPENBLAS_NUM_THREADS=1 python3 -B "$s/lens102/lens_stats.py" "$work/stats" "$evidence/lens" 114 115 >"$work/play.json"
~~~

### 重建图板、盲评材料、视频与交互页

在新目录中重建，保留最初的证据。参考列使用归档的 640 × 360 单格。盲评图板的字节摘要依赖字体与图像库，本轮使用 Noto Sans CJK SC。视频需要 ffmpeg 和 ffprobe，交互检查需要 Playwright 与 Chromium。交互页支持四图、两种滑动对照、像素差定位和同步放大。

~~~bash
set -eu
rebuilt="$work/rebuilt"
mkdir "$rebuilt"
for name in audit51 audit114 audit115 audit-pairs115 audit-pairs115-reverse history115 isolated players extra-refs ratings twelve lens; do
  ln -s "$evidence/$name" "$rebuilt/$name"
done
for name in order blind-hashes native-order lighting-order; do
  ln -s "$evidence/$name.json" "$rebuilt/$name.json"
done
mkdir -p "$rebuilt/trials115/probes/lens"
for n in 51 114 115; do
  ln -s "$evidence/trials115/probes/lens/$n" "$rebuilt/trials115/probes/lens/$n"
done
export REVIEW_ROOT="$rebuilt"
node "$s/audit-board.mjs" 115
node --test "$s/crowns112.test.mjs"
node "$s/crowns115.mjs" "$evidence" "$work/crowns.png"
cmp "$work/crowns.png" "$a/PetitMaker-R115-crowns.png"
node "$s/audit-board.mjs" 115 CDGK --close
for k in {A..L}; do
  cmp "$rebuilt/audit-board115/$k.json" "$evidence/audit-board115/$k.json"
done
CHECK_BLIND_HASHES=1 node "$s/blind-review.mjs" "$rebuilt" 115 "$work/blind" "$rebuilt/order.json"
node "$s/review95.mjs" --round=115 "$rebuilt" "$work/recompute.json" "$work/site"
node "$s/check-review95.mjs" --round=115 "$work/site/PetitMaker-R115-review.html"
node "$s/native-pairs115.mjs" "$rebuilt" "$work/native"
node "$s/native-pairs115.mjs" "$rebuilt" "$work/lighting-review" --lighting
node "$s/lens-compare.mjs" "$evidence" 115 "$work/lens.html"
node "$s/check-lens-compare.mjs" "$work/lens.html" 115
node "$s/history-board102.mjs" "$rebuilt" "aa5f8f1e98355118a7a5be8793d945f881499f1d" "$work/history.webp" 115
node "$s/audit-reel.mjs" 115 ABCDEFGHIJKL "$work/reel.mp4"
~~~

### 从归档重新整理公开证据

这一步可选。从还原目录按清单选取固定帧、原始计时、额外机位和遮光记录，再从重建图板提取玩家参考单格。ZIP 时间戳可能不同，以下核对归档成员的内容。

~~~bash
set -eu
python3 -B "$s/stage-round115.py" "$evidence" "$work/public"
node "$s/stage-reference115.mjs" "$rebuilt" "$work/public"
diff -qr "$evidence" "$work/public"
python3 "$s/review-delta.py" pack "$base" "$work/new-delta.zip" "$work/public" "${previous[@]}"
~~~

### 再次拍摄和正式计时

复拍需要两个已安装依赖的独立工作树。将绝对路径变量 prev 和 next 分别指向 92090547 和 aa5f8f1e。在两个终端依次运行 npm run dev -- --host 127.0.0.1 --strictPort --port 5370 和 npm run dev -- --host 127.0.0.1 --strictPort --port 5371。拍摄脚本使用包含本报告的版本。历史对照另从渲染工作树读取固定摘要的 capture.mjs。复拍会产生新的计时与评审顺序，不能与归档原件混用。计时期间停下其他渲染、构建和测试。

~~~bash
set -eu
test "$(git -C "$prev" rev-parse HEAD)" = 920905478ec86f51877a7d762885ce8aa4ed8db4
test "$(git -C "$next" rev-parse HEAD)" = aa5f8f1e98355118a7a5be8793d945f881499f1d
out="$work/recapture"
mkdir -p "$out/twelve"
for name in players extra-refs audit51 audit114; do
  ln -s "$evidence/$name" "$out/$name"
done
cp "$evidence"/twelve/?.json "$out/twelve/"
cp "$s/twelve-views.json" "$out/twelve/views.json"
export REVIEW_ROOT="$out" SCENES="$out/twelve"
export PREVIOUS_URL=http://127.0.0.1:5370 EDITOR_URL=http://127.0.0.1:5371
export NODE_DISABLE_COMPILE_CACHE=1 WIDTH=1280 HEIGHT=720 QUALITY=full WARM_SMALL=1 START_POSED=1 SAMPLES=1
t="$out/trials115"
mkdir -p "$t/source" "$t/probes/weather/115" "$t/probes/lens"
ln -s "$evidence/trials115/probes/weather/114" "$t/probes/weather/114"
for n in 51 114; do
  ln -s "$evidence/trials115/probes/lens/$n" "$t/probes/lens/$n"
done
cd "$next"
git diff --exit-code HEAD -- src public
git diff --exit-code 17e7b239 HEAD -- src/assets public src/config/catalog
node "$s/audit-saves.mjs" "$out/catalog"
for k in G C D K; do
  TRAIL_RENDERER_ROOT="$next" TRAIL_SOURCE="" STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_TRAIL=1 MODES=classic,hq TRAIL_VIEW_JSON="$(node -p "JSON.stringify(require('$s/trail-views95.json')['$k'])")" node "$s/capture.mjs" "$t/probes/lens/115" "$k" trail
done
node "$s/audit-board.mjs" 115 CDGK --close
mkdir -p "$out/lens"
for k in G B G-wide; do
  for mode in hq classic; do
    ln -s "$evidence/lens/114-$k-$mode" "$out/lens/114-$k-$mode"
    MODE="$mode" node "$s/lens102/capture.mjs" "$k" "$out/lens/115-$k-$mode"
  done
  node "$s/lens102/check-pair.mjs" "$out/lens/"{114,115}"-$k-"{classic,hq}
done
STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_SETTLE=1 MODES=classic,hq CHECK_ROADS=1 CHECK_LOD=1 MOVIE_VIEW=medium VIDEO_SECONDS=2 VIDEO_FPS=4 SWEEP=8 node "$s/capture.mjs" "$out/audit115" JBEFCGDKLHIA audit
node "$s/audit-board.mjs" 115
node "$s/audit-tree-geometry.mjs" --captures="$out/audit115" >"$out/trees.json"
STRICT_CATALOG=1 STRICT_NORMALS=1 MODES=classic,hq CHECK_SOURCE=1 node "$s/capture.mjs" "$out/first" EFBGACJKDLIH medium
cp "$out/first/"?-sources.json "$t/source/"
node "$s/audit-buried-batches.mjs" "$t/source"
node "$s/audit-local-terrain.mjs" "$t/source" >"$t/source/local.json"
node "$s/audit-margin-terrain.mjs" "$t/source" >"$t/source/margin.json"
STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_SETTLE=1 MODES=night,sunset,snow,ungraded,hq node "$s/capture.mjs" "$t/probes/weather/115" J focus
node "$s/audit-market-weather.mjs" "$t/probes/weather" 115
node "$s/blind-review.mjs" "$out" 115 "$out/blinded" "$out/order.json"
node "$s/native-pairs115.mjs" "$out" "$out/native"
node "$s/native-pairs115.mjs" "$out" "$out/lighting-review" --lighting
node "$s/check-photo-walk.mjs"
TRAIL_UI=1 TRAIL_MAP=G TRAIL_VIEW_JSON="$(node -p "JSON.stringify(require('$s/trail-views95.json').G)")" node "$s/check-photo-walk.mjs"
CHECK_SETTLE=1 CHECK_ROADS=1 PAIRS=8 node "$s/audit-pairs.mjs" 115 "$prev" AFEGIBDJLKHC
CHECK_SETTLE=1 REVERSE_CLIENTS=1 PAIRS=8 node "$s/audit-pairs.mjs" 115 "$prev" FCDG
~~~

在相同端口重新启动两端服务后，按同一换序设置测余下八景。

~~~bash
cd "$next"
CHECK_SETTLE=1 REVERSE_CLIENTS=1 PAIRS=8 node "$s/audit-pairs.mjs" 115 "$prev" AEIBJLKH
~~~

### 复拍历史对照

正式计时结束后，在 5373 端口启动 R32 的干净工作树，绝对路径记为 OLD32。R115 保持使用 5371 端口。历史复测复用上面新拍的 R115 中景做校验，运行期间暂停其他渲染和构建。

~~~bash
set -eu
test "$(git -C "$OLD32" rev-parse HEAD)" = c01fcff4de2ded228a35bcd7c82b1e838f383f8e
node "$s/history-pairs102.mjs" "$out" "$OLD32" "$next" EFCD 115
node "$s/verify-history102.mjs" "$out" "aa5f8f1e98355118a7a5be8793d945f881499f1d" EFCD 115 >"$out/history.json"
~~~

### 单独重做顶点着色计时

用 d2f59119 检查剔除无关着色分支的开销。与 R114 对照，此时尚未修改树冠光影。请在正式计时结束后再单独开服务。C、I、G 三景每批各六对，两批共 36 对。此处的新数据存入独立目录。

~~~bash
cd "$repo"
trial="$work/vertex"
git worktree add --detach "$trial" d2f59119
ln -s "$repo/node_modules" "$trial/node_modules"
~~~

在另一终端用同样的 Vite 配置为 trial 启动 5374 端口。确认 prev 在 5370 端口。

~~~bash
cd "$trial"
export TRIAL_SHA=$(git rev-parse HEAD)
mkdir -p "$out/isolated"
ln -s "$out/audit51" "$out/isolated/audit51"
ln -s "$out/audit114" "$out/isolated/audit114"
ln -s "$out/audit114" "$out/isolated/audit115"
CHECK_SETTLE=1 CHECK_ROADS=1 PAIRS=6 REVIEW_ROOT="$out/isolated" EDITOR_URL=http://127.0.0.1:5374 node "$s/audit-pairs.mjs" 115 "$prev" CIG
REVERSE_CLIENTS=1 CHECK_SETTLE=1 PAIRS=6 REVIEW_ROOT="$out/isolated" EDITOR_URL=http://127.0.0.1:5374 node "$s/audit-pairs.mjs" 115 "$prev" CIG
cd "$repo"
node --input-type=module -e "import {checkPairs} from './scripts/rendering/verify-paired-cost.mjs';for(const reverse of [false,true])console.log(checkPairs(process.env.REVIEW_ROOT,115,'CIG',{count:6,reverse,trial:process.env.TRIAL_SHA}))"
~~~

另在干净的 R115 渲染工作树运行测试和生产构建。界面检查需要将生产构建通过 Vite preview 运行在 127.0.0.1 的 5187 端口，检查脚本从包含本报告的工作树读取。

~~~bash
cd "$next"
npm run test:run -- --fsModuleCache=false --maxWorkers=1 --testTimeout=180000 --hookTimeout=180000 src/__tests__/view/map3d src/__tests__/spec/interface/{one-view.test.tsx,scene-views.test.ts,scene-chrome.test.tsx}
node_modules/.bin/tsc -p src/__tests__/tsconfig.json
git diff --name-only -z 895a3dbb HEAD -- 'src/*.ts' 'src/*.tsx' | xargs -0 node_modules/.bin/eslint
npm run build
~~~

另开终端，在 next 工作树运行 npm run preview -- --host 127.0.0.1 --port 5187 --strictPort。回到原 shell 后执行以下检查。

~~~bash
cd "$next"
PROD_ROUND=115 node "$s/check-street-production.mjs"
cd "$repo"
~~~

本轮图板、视频、交互页、构建差分、结果和增量证据在当前云端工作区可用。完整网页 ZIP 在内存中打包并与 dist 逐文件验证，SHA-256 为 4b4b542b5843a7e7f08e162b282ac3d618e3abdc91b6b0852c3ffbe7a0c8cb61。可从 [R92 构建基底](../../artifacts/PetitMaker-R92-web.zip) 和 [R115 构建差分](../../artifacts/PetitMaker-R115-web.zip.zst) 恢复，构建差分的校验值见下表。本轮通过硬链接复用了 408 个相同静态资源和 194 个相同的临时采集文件。本轮保留历史正式包和公开报告链接。对照归档和本地引用后回收部分内部临时副本，复查时请从完整基底和增量链还原到空目录。复算逐项解码并校验摘要，只读目录的同内容文件可共享硬链接。

实际复算逐一读取基底和增量归档，验证并复用当前工作区中内容相同的只读文件，共 210,285,314 字节，回放后重新比对。上面的标准恢复命令在新目录完整写出相同内容。历史采集第一次在启动前触发脚本摘要保护，未生成测量数据。复跑时使用 aa5f8f1e 中的原始采集器，未修改历史校验器的固定值。新版采集器另用于正式两版测试，对树木批次的所有顶点检查其着色程序是否适用。

~~~bash
set -eu
cd "$repo"
zstd -d --long=28 --patch-from=artifacts/PetitMaker-R92-web.zip artifacts/PetitMaker-R115-web.zip.zst -o "$work/PetitMaker-R115-web.zip"
sha256sum "$work/PetitMaker-R115-web.zip"
~~~

## 七、交付文件

| 文件 | MiB | SHA-256 |
| --- | --- | --- |
| PetitMaker-R115-B.webp | 0.68 | `7802c202ab3f9fe15ca3a75009dc32528c978a4e1af4eca9c5c503e0b95f8375` |
| PetitMaker-R115-G-wide.webp | 0.51 | `aeec64336cbc210aed8893a823ff6d8d810980b24b12bd85ebbff6d50fb2f178` |
| PetitMaker-R115-G.webp | 0.44 | `7c76c8f1d4ad3a97062375af1cc2b6e332e2059d7e924cbb82a138f4ca586311` |
| PetitMaker-R115-crowns.png | 2.30 | `253854cead0f0785a879e0a73ab676980dcb6d88e8458afa05f39dc0257b3b1a` |
| PetitMaker-R115-delta.zip | 64.15 | `8acca9f6ff728042e3dfb86ddcb8eea7c8c251facbe525ef2ed9bed9f2f342a0` |
| PetitMaker-R115-history.webp | 1.50 | `a681082abe11df6816c83fdd11e3aa1b5e8c0f9355fedf9e88066af99aa4aeb5` |
| PetitMaker-R115-lens.html | 9.33 | `fac8faf83d475b76633f2800b6bcf1563435357e41cfadba8f44288d8e4dc820` |
| PetitMaker-R115-lighting.png | 1.47 | `e1d822af4c673ba7eae4de12b0dd563fb545ca35c0c9a4327516ba7db1ba066d` |
| PetitMaker-R115-reel.mp4 | 20.35 | `cf75b6c9c5b2c0bf26613ab81f9d5485feff255b9b310d8f5db94e5f1966f195` |
| PetitMaker-R115-results.json | 0.27 | `338a983425821a91559977ef19473518231c409b3d92e2fd56d886c09cbac890` |
| PetitMaker-R115-review.html | 15.56 | `a424cc866ddcffd1cc65aeb49e1de6dbc12b7863c3c1c22ce3a4fa7ab4e46eac` |
| PetitMaker-R115-web.zip.zst | 2.39 | `0211615555642dc799c05cc29de1ab448d3d8c28d51d8919957a987c24380952` |

## 后续验证

密林对 R32 六对全慢，绘制调用从 64 降至 52、三角形从 444,483 降至 321,679，耗时仍增加 11.91%。性能组先统计树冠逐帧重复计算、投影更新次数与读回等待，试验按原始实例和顶点输入复用静态受光系数，单列冷启动、风动和转镜。任何原始绑定或相同时钟像素变化都要定位。画面组针对庭院、果园和海滨花街，试验在道路以外调整现有草簇落点。保留道路材质和 UV，检查半格偏移、叠放、建筑占用与水岸。复核组沿用十二景固定对照和花市铺装检查，另查营地近景的树影、密林叶层重复和瀑布底部的暗带。
