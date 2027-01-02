# R113　树木落地阴影与树冠计算

独立盲评中，R112 均分 66.59，R113 均分 66.59。0 景上升，0 景下降，12 景同分。最高为溪谷栈桥 69.66，最低为密林、果园步道 62.84。0/12 达到 95 分。试验版与上轮试验在完整档下对测。首轮十二景的中位耗时之和变化 +0.08%，96 对中有 53 对更快。换序复测十二景变化 +1.08%，96 对中有 38 对更快。

各景合并两批后，十二景中位耗时之和从 18,168.40 ms 到 18,243.80 ms，变化 +0.42%，R113 在 91/192 对中更快。

分支保留了八种成树的接触阴影。树冠计算单独测试时，密林、果园步道、林间营地的中位耗时都增加，因此在 fa8a81ce 撤销这项计算改动。四列图板和两批换序测试采用试验提交 c2bb7162。撤销后另拍十二景的 32 组固定机位，原版和高清共 64 张原片及 12 段高清转镜均与试验版逐字节一致。步行和附加 Play 机位只测了试验版，整景评分沿用同一批匿名画面。 分支保留版直接对照 R111，十二景中位耗时之和从 19,349.45 ms 到 18,966.60 ms，变化 -1.98%，41/72 对更快。

[交互评审页](../../artifacts/PetitMaker-R113-review.html) · [转镜对照](../../artifacts/PetitMaker-R113-reel.mp4) · [局部差异图](../../artifacts/PetitMaker-R113-lighting.png) · [保留版实测](../../artifacts/PetitMaker-R113-retained.json) · [保留版构建差分](../../artifacts/PetitMaker-R113-retained-web.zip.zst) · [试验版实测](../../artifacts/PetitMaker-R113-results.json) · [试验版构建差分](../../artifacts/PetitMaker-R113-web.zip.zst)

## 一、十二景独立复评

四列依次为其他存档的玩家实机、R51 Classic、R112 高清、R113 高清。后三列固定同一存档、相机与时钟，渲染尺寸 1280 × 720。A 至 D 每景两机位，其余每景三机位，共 32 组。玩家图用来判断空间尺度、配色和质感，无法做逐像素配准。

正式评审材料将两版静图和对应转镜逐景随机分配到 X、Y 列，图板固定保留实机和原版两列。每景一张图板，每格 640 × 360，转镜每版两秒，每秒四帧，合计 24 段、192 帧。评审前未提供版本对应关系与历史分数。保留所有分项与文字理由。两版在本轮重评，不能与上一轮不同评审直接相减。四处沿用的步行视角单独列示，不纳入固定场景评分。

| 机位对照 | R112 | R113 | 分差 | R113 匿名列 | 评审首项建议 |
| --- | --- | --- | --- | --- | --- |
| [A 河谷](../../artifacts/visual-regression/audit-board113/A.webp) | 68.74 | 68.74 | +0.00 | Y | 加强桥身对水面的遮光，让各级瀑布的水束和落点泡沫独立变化。 |
| [B 庭院](../../artifacts/visual-regression/audit-board113/B.webp) | 63.53 | 63.53 | +0.00 | Y | 细化石路收边，增加门廊灯光在墙面与台阶上的渐变。 |
| [C 密林](../../artifacts/visual-regression/audit-board113/C.webp) | 62.84 | 62.84 | +0.00 | X | 先让叶簇沿树冠轮廓伸出、错落遮挡，再给林下投影增加透光空隙。 |
| [D 海岸](../../artifacts/visual-regression/audit-board113/D.webp) | 68.67 | 68.67 | +0.00 | Y | 让浪沫分段推进、退去时露出有反光的湿沙，细化码头板缝与边柱。 |
| [E 阶地住宅](../../artifacts/visual-regression/audit-board113/E.webp) | 65.35 | 65.35 | +0.00 | Y | 柔化岸边暗线，给台地草沿增加长短和疏密变化。 |
| [F 大型街区](../../artifacts/visual-regression/audit-board113/F.webp) | 67.41 | 67.41 | +0.00 | Y | 给树干增加根部过渡和分枝，打散瀑布下方成块的白沫。 |
| [G 果园步道](../../artifacts/visual-regression/audit-board113/G.webp) | 62.84 | 62.84 | +0.00 | X | 让叶片在树冠边缘交错伸出，给树脚加舒展的根系和接地阴影。 |
| [H 池畔聚落](../../artifacts/visual-regression/audit-board113/H.webp) | 67.91 | 67.91 | +0.00 | X | 增加瀑底向池心传播的波纹，调整花树枝叶层次和树干根部外形。 |
| [I 林间营地](../../artifacts/visual-regression/audit-board113/I.webp) | 66.99 | 66.99 | +0.00 | Y | 让火焰高低与亮度随时间错开变化，柔化折线土路边缘。 |
| [J 花市广场](../../artifacts/visual-regression/audit-board113/J.webp) | 66.47 | 66.47 | +0.00 | Y | 让草叶和碎石打破石路直边，并细化近景花树的花瓣层次。 |
| [K 溪谷栈桥](../../artifacts/visual-regression/audit-board113/K.webp) | 69.66 | 69.66 | +0.00 | Y | 让瀑布水束错开宽度和落点，泡沫随流向散开，岸边增加细草。 |
| [L 海滨花街](../../artifacts/visual-regression/audit-board113/L.webp) | 68.64 | 68.64 | +0.00 | Y | 细化近景花簇的轮廓与风动，压低石路明暗反差，改善草地收边。 |

按九项指标加权，单项满分 10 分。每列分别排除不可见项，再以可见项的加权平均乘以 10，四舍五入到百分制小数点后两位。下表仅在两版均可见的场景内取分项平均。Classic 作为原始资产和构图基线，未参加匿名版本评分。

| 指标 | 权重 | 可见景数 | R112 | R113 |
| --- | --- | --- | --- | --- |
| 地形与草皮 | 15% | 12 | 6.51 | 6.51 |
| 植被与树木 | 20% | 12 | 6.35 | 6.35 |
| 水体与瀑布 | 15% | 12 | 6.58 | 6.58 |
| 建筑与物体 | 15% | 11 | 6.90 | 6.90 |
| 光照与阴影 | 15% | 12 | 6.92 | 6.92 |
| 色彩与材质 | 8% | 12 | 6.75 | 6.75 |
| 相机与空间 | 5% | 12 | 7.33 | 7.33 |
| 环境氛围 | 4% | 12 | 6.92 | 6.92 |
| 动态表现 | 3% | 12 | 5.95 | 5.95 |

整景评审看完 12 张多机位图板、24 段转镜的全部 192 帧。十二组两列逐景同分。树冠轮廓重复，树根边缘仍硬，路面与草皮边界过齐，林下透光和枝叶风动不足。瀑布泡沫排列规整，落水后扩散偏弱。另做的八组原尺寸观察有两组偏好 R113，分别为池畔近景与密林玩家构图，其余六组持平。综合来看，接触阴影能改善部分机位的贴地感，尚不足以改变整景评价。

## 二、沿用四处步行机位

从 3D 自由视角将画心对准路面、桥面或近岸水面，从“标定”选择“从这里逛”。R113 使用与 R112 相同的[起始视角](../../scripts/rendering/trail-views95.json)，独立选择落脚点。对照使用 R112 已归档的实拍，另保留 R51 在同一落脚点回放的原版照片。

逐项核对三版的投影和视图矩阵、存档物件数、镜头方向、时钟及落脚方案。眼高为站立面上方 1.3 格。R113 的两种模式共八次退出相机记录均还原，两版 Classic 在四处机位与 R51 的 PNG 逐字节相同。下表记录 R113 的三次选点查询，单位为毫秒，可能包含首次碰撞索引构建，不含绘制。像素差取 R112 和 R113 高清画面。

| 步行机位 | 眼位 x、y、z | 俯角 | Classic 三次 | 高清三次 | 变化像素 | 最大通道差 |
| --- | --- | --- | --- | --- | --- | --- |
| [C 密林](../../artifacts/visual-regression/audit-board113/C-trail.webp) | -23.24 / 1.38 / -19.72 | 6.40° | 66.10 / 1.90 / 5.30 | 3.50 / 1.60 / 1.60 | 57,925 | 72 |
| [D 海岸](../../artifacts/visual-regression/audit-board113/D-trail.webp) | -14.82 / 1.38 / 56.37 | 3.42° | 31.00 / 1.10 / 1.50 | 1.80 / 1.40 / 1.10 | 0 | 0 |
| [G 果园步道](../../artifacts/visual-regression/audit-board113/G-trail.webp) | -25.70 / 1.38 / -22.45 | 6.40° | 46.60 / 1.60 / 1.90 | 1.90 / 0.70 / 0.60 | 49,096 | 71 |
| [K 溪谷栈桥](../../artifacts/visual-regression/audit-board113/K-trail.webp) | -21.28 / 1.38 / -23.00 | 0.74° | 20.40 / 1.50 / 1.20 | 1.60 / 0.50 / 1.10 | 39,043 | 78 |

### 原尺寸补充观察

另一位独立评审查看八组原尺寸静帧。沿用阶地住宅、池畔聚落、溪谷栈桥近景，河谷中景，密林玩家构图，海岸与溪谷栈桥步行镜头。另保留庭院玩家构图，观察门前台阶和路口。八处均与 R112 的补充观察机位一致。每组含一张玩家参考和两版各自的高清画面。评审前分别打乱两版的顺序。这项观察只用于判断局部水体、光照与空间层次，不重算正式成绩。

| 机位 | X / Y | 偏好 | 理由 | 主要问题 |
| --- | --- | --- | --- | --- |
| 阶地住宅近景 | R113 / R112 | 持平 | 屋檐、路灯投影和石板纹理看起来同样清楚。 | 远处草丛像零散的亮点，草地层次偏弱。 |
| 河谷中景 | R112 / R113 | 持平 | 瀑布白沫、水底光纹和两岸树影的整体观感很接近。 | 岸壁分层的色带重复感较强。 |
| 池畔聚落近景 | R112 / R113 | R113 | 两岸花树根部的阴影收得更实，树干与草地衔接更自然。 | 瀑布水帘纵向条纹偏糊，落水处白沫过亮。 |
| 溪谷栈桥近景 | R112 / R113 | 持平 | 右侧树根明暗略有不同，桥面和水流的质感相当。 | 桥面木板纹理像平行色带，木纹变化少。 |
| 庭院玩家构图 | R112 / R113 | 持平 | 门灯照明、瓦片明暗和花丛投影都很接近。 | 鹅卵石路边缘切得很直，石块纹理在边缘被截断。 |
| 密林玩家构图 | R112 / R113 | R113 | 前排多棵树底部都有一圈柔和暗影，在林荫下也能看清树干落地的位置。 | 金色树冠轮廓层层重复，叶团显得较硬。 |
| 海岸步行 | R113 / R112 | 持平 | 沙面亮度、石块投影和近岸浪线看不出明显优劣。 | 海面横向色带明显，岸边白浪缺少泡沫细节。 |
| 溪谷栈桥步行 | R113 / R112 | 持平 | 桥面和栏杆的受光一致，两侧树下的细微明暗差别不影响整体观感。 | 近处桥板纹理模糊，暗处树冠的叶片层次偏弱。 |

## 三、原始材质与存档

图鉴及原资产对照 17e7b239 与 R51。十二份公开测试存档有 170 种条目、7,224 个放置项，其中有 3,908 个道路格、3,316 个模型实例。核对加载、Classic、高清、恢复 Classic 的记录，规范化临时 UUID 后保留引用关系。未将私人蓝图纳入公开测试证据。

核对 325 组模型、56 组树木数据、169 组受光绑定和 15 批道路，包含材质和纹理引用、模型顶点及法线、涂装、道路 UV、物件摆放和恢复状态。R112 与 R113 各 32 张固定机位 Classic 合计 64 张与 R51 的 PNG 字节一致。复算还校验 R51 的原始像素、相机和旧版资产绑定的固定摘要，避免两版一起改动仍被判为一致。

[水面属性](../../scripts/rendering/verify-wake-streams107.mjs)沿用 R112 的独立重建摘要。两版高清逐景核对归一化单字节波纹流、分块清单、顶点几何与流向。十二份结果与本轮重新复算的 R112 水面摘要一致。树皮标记只在着色器的插值通道中携带额外光照信息。测试遍历图鉴两档树木，要求每个三角形的原始树皮标记一致。

逐格核对 283,920 格地形，14 批地表被完全遮盖，3 批为大型街区的底层补面。每个存档按原版和高清两组进行核对，24 组地块检查各拒绝两项异常。下表中的高清变化像素是逐景所有正式机位的总数。它反映画面差异，资产身份由上述记录和原始摘要单独检查。

| 场景 | 物件组 | 树木流 | 受光绑定 | 道路批次 | 高清变化像素 | 最大差值 |
| --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 15 | 5 | 9 | 1 | 130,265 | 76 |
| 庭院 | 15 | 3 | 10 | 1 | 49,854 | 79 |
| 密林 | 12 | 5 | 9 | 1 | 383,041 | 74 |
| 海岸 | 8 | 1 | 5 | 0 | 45,755 | 63 |
| 阶地住宅 | 16 | 0 | 13 | 1 | 0 | 0 |
| 大型街区 | 151 | 12 | 37 | 5 | 98,180 | 68 |
| 果园步道 | 15 | 6 | 11 | 1 | 583,735 | 74 |
| 池畔聚落 | 16 | 5 | 12 | 1 | 179,080 | 70 |
| 林间营地 | 16 | 3 | 12 | 1 | 169,245 | 83 |
| 花市广场 | 25 | 5 | 21 | 1 | 73,224 | 69 |
| 溪谷栈桥 | 16 | 5 | 13 | 1 | 137,832 | 77 |
| 海滨花街 | 20 | 6 | 17 | 1 | 155,967 | 61 |

### J 花市广场

三个机位各三个铺装检查框合计 99,274 个像素，R113 高清与 R112 高清相差 0 个。近景另取门面、柜台、招牌、花坛、横路和路口六框，每种模式检查 131,309 个位置。两套区域有重叠，不能直接相加。各框均检查零差异，整帧变化点单列。

| 模式 | 全帧变化点 | 门面 | 柜台 | 招牌 | 花坛 | 横路 | 路口 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| night | 1111 | 0 | 0 | 0 | 0 | 0 | 0 |
| sunset | 1156 | 0 | 0 | 0 | 0 | 0 | 0 |
| snow | 1261 | 0 | 0 | 0 | 0 | 0 | 0 |
| ungraded | 30846 | 0 | 0 | 0 | 0 | 0 | 0 |
| hq | 30821 | 0 | 0 | 0 | 0 | 0 | 0 |

## 四、附加视角与固定区域测量

### 庭院与果园的 Play 视角

[原尺寸滑动对比](../../artifacts/PetitMaker-R113-lens.html) · [庭院门廊](../../artifacts/PetitMaker-R113-B.webp) · [果园人物尺度](../../artifacts/PetitMaker-R113-G.webp) · [果园双树间距](../../artifacts/PetitMaker-R113-G-wide.webp)

三张试验版附加图板使用玩家参考原图和两版各自进入 Play 后的实拍，分别校验同一机位的相机矩阵与存档摘要。本轮三处的两版 Classic 图像逐字节相同，合并展示。高清对照分别保留两版原图。附加机位不参与盲评。

### 树根与地面的接触

[三景原尺寸并排图](../../artifacts/PetitMaker-R113-roots.png)的三列依次为分支保留的 R111、已撤回的 R112 试验和本轮 R113。按原版模型底层顶点估算树干半径，在局部坐标中按七条边计算接触阴影。投影边沿保持在种植处，外围软化程度随位置变化。只处理核对过的八种成树，不改变图鉴网格、树干颜色或地面贴图。

下表使用[预先固定的七个区域](../../scripts/rendering/roots113.mjs)，以左上为原点，右、下端不含。亮度变化按整窗 0.299 R + 0.587 G + 0.114 B 计算，单位为 8 位色阶。变化像素按任一 RGB 通道不同统计。两个基准在七个区域内的差分统计相同，完整画面在其他位置仍有区别。

| 位置 | 左上至右下 | 相对 R111 变化像素 | 相对 R112 变化像素 | 相对 R111 平均亮度变化 | 最大通道差 |
| --- | --- | ---: | ---: | ---: | ---: |
| C 银杏根部 | 764,527 至 1085,625 | 13,092 | 13,092 | −3.806 | 72 |
| C 树干中段 | 842,334 至 993,470 | 0 | 0 | 0 | 0 |
| C 树前草皮 | 742,635 至 944,689 | 0 | 0 | 0 | 0 |
| G 右侧树根 | 806,383 至 952,463 | 1,148 | 1,148 | −0.631 | 62 |
| G 路面 | 604,418 至 774,550 | 0 | 0 | 0 | 0 |
| K 银杏根部 | 122,443 至 255,512 | 791 | 791 | −0.676 | 44 |
| K 桥面 | 426,493 至 700,562 | 0 | 0 | 0 | 0 |

第三位评审只看 R111 和 R113 的三组匿名原尺寸局部，逐组独立随机左右顺序。C 和 K 偏好 R113，理由是树底阴影让树身更贴地，G 判平。仍能看见过于规整的暗色折边，局部评价不并入整景评分。归档中的 contact-blind、contact-key.json 和 contact-votes.json 可与两版原片逐像素复核。

### 花市铺装的保留版对照

除前述与上一轮的对照，另用 R111 归档中三个机位的原片独立复核。每份截图先核对摘要、相机、时刻和配置，再逐像素比较。与 R111 相比，R113 的九个区域合计 99,274 个像素均未变化。复算结果见 JSON 的 retainedMarket。该比较针对指定铺装区域，整景的原始资产另按绑定和原版回切验收。

### 同机位的整帧绘制量

从证据包 audit112 和 audit113 的逐帧记录中，对比 32 个高清机位的绘制调用、三角形、几何体和纹理数量。四项均相同的有 32 个机位，存在变化的有 0 个机位。整帧还包括地面和建筑。资源计数不能证明原资产身份，因此另行检查绑定。

### 树木间遮光

[遮光表校验](../../scripts/rendering/verify-grove97.mjs)逐一核对原模型顶点、变换摘要、采样器、绑定对象和已链接的着色器。通过独立的邻树配对算法复算每个字节，并校验 R92 保留的资产摘要。共 11 张表，1,096,128 字节，2,567 个方向通道非零。树木顶点共有 21 处绑定。

### 局部变化

下表沿用既有七个 400 × 200 像素观察窗，及[机位清单](../../scripts/rendering/details104.mjs)中的庭院玩家构图的门前石路和路口，左上角坐标为 (456, 286)。八处窗口均沿用 R112 机位与坐标。果园近景和花市侧景继续用于局部观察。明度按 RGB 三通道乘以 0.2126、0.7152、0.0722 求和。离线页的差异图从无损 PNG 取每 2 × 2 区域的最大通道差，WebP 只用作查看。

| 机位 | 变化点 | 通道差至少 8 | 最大通道差 | 明度均值变化 |
| --- | --- | --- | --- | --- |
| B-player | 0 | 0 | 0 | +0.000 |
| E-focus | 0 | 0 | 0 | +0.000 |
| A-medium | 6782 | 1146 | 70 | -0.066 |
| H-focus | 0 | 0 | 0 | +0.000 |
| K-focus | 0 | 0 | 0 | +0.000 |
| G-focus | 15585 | 890 | 38 | +0.339 |
| C-player | 26658 | 2880 | 58 | +0.653 |
| J-side | 0 | 0 | 0 | +0.000 |

### 同机位画面统计

逐帧从无损 PNG 计算，结果 JSON 中的 metrics 包含 36 个机位、三版共 108 帧。每帧提供 RGB、明度、HSV 饱和度的 16 档直方图。下表只对正式机位求等权平均，同一格按 R112 / R113 排列。局部对比为水平和竖直两侧邻点的平均绝对明度差。边缘指横纵两侧差构成的向量长度至少 24。高频残差是中心与上下左右均值的绝对差。绿色占比指 G 同时高出 R、B 超过 8 的像素比例，无法直接换算植被覆盖。未按画面明暗推断实际阴影覆盖，也未对不同存档的玩家图套用像素相似度评分。

| 场景 | 平均明度 | 平均饱和度 % | 局部对比 | 边缘 % | 高频残差 | 绿色 % |
| --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 138.327 / 138.337 | 45.555 / 45.537 | 5.585 / 5.608 | 10.036 / 10.109 | 1.809 / 1.811 | 73.689 / 73.701 |
| 庭院 | 150.899 / 150.927 | 40.916 / 40.914 | 5.959 / 5.964 | 12.306 / 12.324 | 1.923 / 1.923 | 68.936 / 68.941 |
| 密林 | 126.063 / 126.339 | 44.820 / 44.804 | 7.064 / 7.087 | 12.529 / 12.612 | 2.435 / 2.441 | 53.419 / 53.595 |
| 海岸 | 161.568 / 161.574 | 41.824 / 41.814 | 4.182 / 4.186 | 6.316 / 6.330 | 1.326 / 1.326 | 42.860 / 42.962 |
| 阶地住宅 | 146.871 / 146.871 | 40.067 / 40.067 | 4.874 / 4.874 | 8.869 / 8.869 | 1.656 / 1.656 | 64.001 / 64.001 |
| 大型街区 | 140.480 / 140.507 | 47.009 / 47.001 | 6.367 / 6.377 | 12.289 / 12.311 | 2.231 / 2.233 | 52.101 / 52.098 |
| 果园步道 | 115.455 / 115.762 | 44.097 / 44.089 | 5.524 / 5.548 | 8.615 / 8.671 | 1.851 / 1.857 | 63.565 / 63.778 |
| 池畔聚落 | 138.010 / 138.095 | 43.845 / 43.835 | 5.572 / 5.585 | 9.842 / 9.885 | 1.769 / 1.772 | 72.323 / 72.316 |
| 林间营地 | 128.054 / 127.998 | 46.437 / 46.417 | 5.638 / 5.663 | 9.601 / 9.665 | 1.949 / 1.952 | 70.219 / 70.244 |
| 花市广场 | 145.858 / 145.897 | 38.135 / 38.137 | 8.551 / 8.558 | 18.374 / 18.396 | 2.712 / 2.716 | 47.694 / 47.693 |
| 溪谷栈桥 | 137.759 / 137.734 | 43.829 / 43.815 | 5.709 / 5.734 | 10.108 / 10.172 | 1.925 / 1.931 | 66.315 / 66.347 |
| 海滨花街 | 151.831 / 151.915 | 37.742 / 37.734 | 6.453 / 6.469 | 12.489 / 12.550 | 2.122 / 2.128 | 44.146 / 44.176 |

## 五、完整档性能

Chromium 的 ANGLE Vulkan SwiftShader 软件光栅化，1280 × 720，时钟固定为 2 秒，完整档，Ultra 关闭。渲染后同步读回一个像素，单位为毫秒，越短越好。Classic 为上版恢复原版后采样，并与 R51 对照。读回等待包含队列与驱动成本，不能代表实体显卡帧率。

### 计时口径与对照

### 拆开检查树冠计算与接触阴影

R112 的试验先前已经撤回。额外沿用 R111 的 395f01ba，比对只调整树冠计算的 bb7144ab 和加入树根接触阴影的 R113。密林、果园步道和林间营地分开采样，每景三版六种先后顺序各一次。表中为每版六次的中位毫秒值，百分比负值代表时间缩短。独立拍摄和计时采集各做一次像素核对，只调整计算的三张高清原片与 R111 完全相同。 [核验程序](../../scripts/rendering/verify-components113.mjs)复查帧身份、相机、材质、三角形、计时分段与六种执行顺序，结果保存在 components 字段。

| 场景 | R111 | 仅树冠计算 | R113 | 仅计算相对 R111 | 接触阴影相对仅计算 | R113 相对 R111 | 快于 R111 的次数 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| C 密林 | 2,615.9 | 2,673.4 | 2,659.3 | +2.20% | -0.53% | +1.66% | 2/6 |
| G 果园步道 | 1,824.5 | 1,854.8 | 1,810.6 | +1.66% | -2.38% | -0.76% | 2/6 |
| I 林间营地 | 1,365.7 | 1,393.7 | 1,425.5 | +2.05% | +2.29% | +4.39% | 2/6 |

该表只用于区分两个独立改动。围绕同一物件的片元仍要完成原有纹理采样和受光插值。树冠只减少已知无贡献的顶点计算，网格未进行焊接或简化。三景短测不外推至其他场景，也不计入两批正式样本。

### 撤销树冠计算改动后的分支实测

保留版 fa8a81ce250aa11c3987593cc082abbb07f17ae9 只修改了树根接触阴影及对应测试。复测时对照 R111 渲染提交 395f01ba，两端都重新载入同一份公开存档。完整档中景使用相同的相机、时钟和投影。每景六对，先后次序各三对。另核验 Classic、原版材质绑定、无替换记录、三角形及提交与读回分段。保留版的固定机位与高清转镜另行复拍，与试验版字节相同。下表单位为毫秒。

分支保留版直接对照 R111，十二景中位耗时之和从 19,349.45 ms 到 18,966.60 ms，变化 -1.98%，41/72 对更快。 该组在试验版正式测试之后采集，独立统计，不合并进 192 对。

| 场景 | R111 | 保留版 | 变化 | 更快对数 |
| --- | ---: | ---: | ---: | ---: |
| A 河谷 | 1,320.9 | 1,345.3 | +1.85% | 3/6 |
| B 庭院 | 949.7 | 957.8 | +0.85% | 3/6 |
| C 密林 | 2,832.4 | 2,687.8 | -5.11% | 4/6 |
| D 海岸 | 1,149.7 | 1,005.4 | -12.55% | 3/6 |
| E 阶地住宅 | 1,537.5 | 1,498.1 | -2.56% | 4/6 |
| F 大型街区 | 2,159.7 | 2,085.1 | -3.45% | 4/6 |
| G 果园步道 | 1,895.7 | 1,939.8 | +2.33% | 2/6 |
| H 池畔聚落 | 1,266.2 | 1,366.1 | +7.89% | 2/6 |
| I 林间营地 | 1,489.1 | 1,459.0 | -2.02% | 3/6 |
| J 花市广场 | 1,560.8 | 1,470.9 | -5.77% | 6/6 |
| K 溪谷栈桥 | 1,599.1 | 1,590.4 | -0.54% | 3/6 |
| L 海滨花街 | 1,588.8 | 1,561.0 | -1.75% | 4/6 |

保留版的 77 个测试文件、527 项测试、TypeScript 检查、改动源文件 ESLint、生产构建与 22 个视角的界面检查均通过。[保留版原始读数及截图摘要](../../artifacts/PetitMaker-R113-retained.json)可与本轮增量包中的无损图片一同复核。[保留版构建差分](../../artifacts/PetitMaker-R113-retained-web.zip.zst)恢复后 ZIP 的 SHA-256 为 9b23e2334da1ec583c522e5656cc8d635c5540ebbbb48b4b141ac267427af44c。

### 保留版与 R32 的四景复测

[四景完整档与历史对照](../../artifacts/PetitMaker-R113-retained-history.webp)另以保留版对照 R32，仍为同一机器、同一机位与时钟，每景六对。中位耗时之和变化 -14.36%。R32 的海岸仍有苔石替换，模型并不完全可比。

| 场景 | R32 | 保留版 | 变化 | 更快对数 |
| --- | ---: | ---: | ---: | ---: |
| E 阶地住宅 | 1,690.3 | 1,374.1 | -18.71% | 6/6 |
| F 大型街区 | 3,122.9 | 2,039.2 | -34.70% | 6/6 |
| C 密林 | 2,218.1 | 2,588.9 | +16.72% | 0/6 |
| D 海岸 | 1,059.0 | 926.2 | -12.54% | 5/6 |

### R113 试验与 R112 交替采样

每景停稳后采八对高清，再采八次 Classic，首轮共 288 个计时。第二轮交换浏览器启动顺序和每景首对的测量次序。换序首批为大型街区、密林、海岸与果园，共 96 次。另八景也预先安排复测，共 192 次，两批各含 192 次高清和 96 次 Classic 计时，另有 48 次 R32 历史复测，共 624 次。花市的同版本对照另计 32 次。首轮十二景的中位耗时之和变化 +0.08%，96 对中有 53 对更快。换序复测十二景变化 +1.08%，96 对中有 38 对更快。

上述四景首轮与换序的中位耗时之和变化分别为 -0.73% 和 +1.35%。另八景变化为 +0.65% 和 +0.89%。后八景使用独立进程复测，结果见 followup。合并的复测数据见 allReverse。

首测 Classic、R112、R113 的场景中位耗时之和分别为 10,849.40、18,163.05、18,178.30 毫秒。十二景换序复测分别为 11,465.55、18,301.50、18,499.45 毫秒。首测中位耗时下降的有庭院、密林、海岸、池畔聚落、林间营地、溪谷栈桥。增加的有河谷、阶地住宅、大型街区、果园步道、花市广场、海滨花街。“去一对范围”逐一去掉一对再重算变化率。若范围不跨零，表示这批数据的变化方向对单个样本不敏感，不能排除跨批次调度波动。

| 场景 | Classic | R112 | R113 | 变化 | 更快对数 | 去一对范围 | 复测 R112 | 复测 R113 | 复测变化 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A 河谷 | 732.15 | 1,336.55 | 1,437.30 | +7.54% | 3/8 | +3.36% 至 +11.77% | 1,350.80 | 1,387.65 | +2.73% |
| B 庭院 | 451.55 | 925.65 | 892.55 | -3.58% | 6/8 | -4.32% 至 -2.82% | 928.20 | 951.30 | +2.49% |
| C 密林 | 1,606.20 | 2,671.75 | 2,606.50 | -2.44% | 7/8 | -2.81% 至 -2.08% | 2,613.40 | 2,650.85 | +1.43% |
| D 海岸 | 459.95 | 1,002.85 | 969.00 | -3.38% | 3/8 | -5.14% 至 -1.56% | 986.55 | 979.45 | -0.72% |
| E 阶地住宅 | 675.35 | 1,388.75 | 1,422.80 | +2.45% | 5/8 | -1.18% 至 +6.13% | 1,375.25 | 1,383.80 | +0.62% |
| F 大型街区 | 1,974.55 | 1,982.45 | 1,986.15 | +0.19% | 4/8 | -0.62% 至 +0.99% | 2,102.75 | 2,167.00 | +3.06% |
| G 果园步道 | 1,074.05 | 1,824.20 | 1,865.15 | +2.24% | 3/8 | +0.50% 至 +3.99% | 1,858.90 | 1,866.30 | +0.40% |
| H 池畔聚落 | 659.60 | 1,220.15 | 1,209.75 | -0.85% | 5/8 | -2.96% 至 +1.34% | 1,224.30 | 1,194.40 | -2.44% |
| I 林间营地 | 812.65 | 1,440.00 | 1,422.60 | -1.21% | 4/8 | -2.51% 至 +0.10% | 1,465.10 | 1,474.25 | +0.62% |
| J 花市广场 | 733.70 | 1,294.40 | 1,312.10 | +1.37% | 3/8 | +0.96% 至 +1.78% | 1,393.10 | 1,408.00 | +1.07% |
| K 溪谷栈桥 | 926.05 | 1,672.25 | 1,631.65 | -2.43% | 5/8 | -10.81% 至 +7.26% | 1,593.55 | 1,599.05 | +0.35% |
| L 海滨花街 | 743.60 | 1,404.05 | 1,422.75 | +1.33% | 5/8 | +0.69% 至 +1.98% | 1,409.60 | 1,437.40 | +1.97% |

按变化率保留两位小数判断方向。全部十二景中，两次均快的有 D 海岸、H 池畔聚落。两次均慢的有 F 大型街区、G 果园步道、A 河谷、E 阶地住宅、J 花市广场、L 海滨花街。结果方向改变或至少一次持平的有密林、林间营地、庭院、溪谷栈桥。

### 两批合并的完整档耗时

各景合并两批后，十二景中位耗时之和从 18,168.40 ms 到 18,243.80 ms，变化 +0.42%，R113 在 91/192 对中更快。 每景每版合并 16 次读数后取中位数。单位为毫秒。先算百分比，再做显示舍入。

两批的中位耗时都下降的场景为海岸、池畔聚落。两批都上升的场景为河谷、阶地住宅、大型街区、果园步道、花市广场、海滨花街。其余场景随测量顺序改变了方向。

| 场景 | Classic | R112 | R113 | 变化 | 更快 |
| --- | ---: | ---: | ---: | ---: | ---: |
| A 河谷 | 755.7 | 1,346.4 | 1,390.0 | +3.24% | 6/16 |
| B 庭院 | 462.9 | 927.2 | 906.5 | -2.23% | 9/16 |
| C 密林 | 1,639.2 | 2,646.7 | 2,631.7 | -0.57% | 13/16 |
| D 海岸 | 483.0 | 989.2 | 973.6 | -1.58% | 6/16 |
| E 阶地住宅 | 683.0 | 1,380.6 | 1,384.0 | +0.25% | 8/16 |
| F 大型街区 | 2,028.8 | 2,056.9 | 2,065.2 | +0.40% | 6/16 |
| G 果园步道 | 1,090.9 | 1,847.3 | 1,866.3 | +1.03% | 6/16 |
| H 池畔聚落 | 646.2 | 1,224.3 | 1,202.0 | -1.82% | 10/16 |
| I 林间营地 | 812.6 | 1,440.0 | 1,452.2 | +0.85% | 7/16 |
| J 花市广场 | 733.7 | 1,309.0 | 1,341.2 | +2.46% | 6/16 |
| K 溪谷栈桥 | 876.7 | 1,593.5 | 1,601.3 | +0.49% | 7/16 |
| L 海滨花街 | 755.3 | 1,407.2 | 1,429.8 | +1.60% | 7/16 |

### 试验版与 R32 同机交替实测

[四景历史基线对照](../../artifacts/PetitMaker-R113-history.webp)

两版均固定同一份存档、相机与时钟，晴天中景 1280 × 720。每景六对，合计 48 次。R113 相对 R32 的四景中位耗时之和变化 -13.08%，17/24 对更快。表中耗时单位为毫秒，负变化表示更快。此结论只覆盖这四个机位与本机的软件渲染。

| 场景 | R32 | R113 | 变化 | 更快 | 逐对中位变化 | 去一对范围 | 绘制次数 | 三角形 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| E 阶地住宅 | 1,623.10 | 1,473.95 | -9.19% | 5/6 | -9.19% | -9.42% 至 -8.96% | 79 / 65 | 146,597 / 95,179 |
| F 大型街区 | 3,078.05 | 2,078.90 | -32.46% | 6/6 | -33.09% | -32.81% 至 -32.11% | 279 / 157 | 2,181,441 / 327,794 |
| C 密林 | 2,360.00 | 2,602.95 | +10.29% | 0/6 | +10.63% | +9.90% 至 +10.69% | 64 / 52 | 444,483 / 321,679 |
| D 海岸 | 1,083.90 | 924.00 | -14.75% | 6/6 | -13.75% | -15.80% 至 -13.69% | 45 / 36 | 84,600 / 48,933 |

绘制次数与三角形各按 R32 / R113 排列。R32 海岸使用替代苔石模型，R113 保留存档原模型。另三景两端的替换记录均为空。旧版没有 remodel 开关，日照和天空填充参数也不同。两端地图和镜头一致，几何与受光工作量不同。所有 R113 对照帧均与正式高清中景 PNG 逐字节相同。

### 每对内的耗时变化

另外按每对中的先后顺序分开检查，降低批内运行时长漂移对判断的影响。每对先用 R113 耗时除以该对 R112 耗时，再减一并转为百分数。合并两批后按 R113 先画和后画各取八对，报告各自中位数，并列出全部十六对中位数与获胜对数。此表与十二景两版各自取中位数再相除的口径不同。两组同向也无法排除系统负载波动。

| 场景 | R113 先画 | R113 后画 | 十六对中位变化 | 更快对数 |
| --- | --- | --- | --- | --- |
| A 河谷 | +2.28% | +1.02% | +1.88% | 6/16 |
| B 庭院 | -1.34% | +0.49% | -1.34% | 9/16 |
| C 密林 | -1.00% | -1.80% | -1.21% | 13/16 |
| D 海岸 | -3.27% | +5.66% | +1.02% | 6/16 |
| E 阶地住宅 | +1.60% | -0.53% | +0.18% | 8/16 |
| F 大型街区 | +3.16% | +0.15% | +0.65% | 6/16 |
| G 果园步道 | +3.07% | -0.17% | +0.90% | 6/16 |
| H 池畔聚落 | -0.39% | -3.50% | -1.15% | 10/16 |
| I 林间营地 | -0.01% | +0.46% | +0.46% | 7/16 |
| J 花市广场 | +3.46% | +1.35% | +1.60% | 6/16 |
| K 溪谷栈桥 | +2.65% | -1.22% | +0.93% | 7/16 |
| L 海滨花街 | +1.93% | +0.14% | +1.14% | 7/16 |

### 分解首测的平均时间

提交阶段可能因驱动阻塞而延长，不能当成纯 JavaScript 耗时。时间单位均为毫秒。

| 场景 | R112 提交 | R113 提交 | R112 等待读回 | R113 等待读回 |
| --- | --- | --- | --- | --- |
| 河谷 | 8.65 | 12.21 | 1,401.88 | 1,432.61 |
| 庭院 | 4.90 | 4.76 | 927.80 | 900.26 |
| 密林 | 8.71 | 6.14 | 2,666.41 | 2,613.46 |
| 海岸 | 2.90 | 2.70 | 1,002.35 | 969.86 |
| 阶地住宅 | 7.72 | 11.78 | 1,401.08 | 1,415.30 |
| 大型街区 | 10.45 | 9.49 | 2,001.44 | 2,019.38 |
| 果园步道 | 5.64 | 5.49 | 1,827.06 | 1,865.92 |
| 池畔聚落 | 7.29 | 5.20 | 1,225.55 | 1,213.20 |
| 林间营地 | 7.88 | 7.32 | 1,452.24 | 1,469.71 |
| 花市广场 | 4.73 | 4.75 | 1,292.88 | 1,340.80 |
| 溪谷栈桥 | 4.76 | 4.96 | 1,767.37 | 1,669.30 |
| 海滨花街 | 7.86 | 5.73 | 1,450.85 | 1,416.41 |

### R113 尾部时间和资源

每组只有八次采样，最近秩的 P95 和 P99 均为该组最大值。吞吐为 1000 除以同步读回的平均毫秒数。加载和切换为单次观察，未隔离初次着色器编译。资源列为 Three.js 计数，不代表显存字节。未在真实显卡、手机或频繁编辑过程中测试。

| 场景 | 均值 ms | P95/P99 ms | 读回帧/秒 | 绘制调用 | 三角形 | 几何体 | 纹理 | 加载 ms | 切换 ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 1,444.83 | 1,640.10 | 0.69 | 71 | 126011 | 160 | 13 | 11487 | 398 |
| 庭院 | 905.02 | 1,022.40 | 1.10 | 55 | 72381 | 164 | 12 | 14952 | 13 |
| 密林 | 2,619.60 | 2,688.80 | 0.38 | 52 | 321679 | 161 | 12 | 32757 | 11 |
| 海岸 | 972.56 | 1,020.00 | 1.03 | 36 | 48933 | 126 | 11 | 6625 | 10 |
| 阶地住宅 | 1,427.08 | 1,563.40 | 0.70 | 65 | 95179 | 146 | 10 | 11757 | 16 |
| 大型街区 | 2,028.86 | 2,180.80 | 0.49 | 157 | 327794 | 371 | 15 | 36378 | 11 |
| 果园步道 | 1,871.41 | 2,058.70 | 0.53 | 54 | 139425 | 136 | 12 | 12396 | 9 |
| 池畔聚落 | 1,218.40 | 1,269.20 | 0.82 | 69 | 98186 | 153 | 12 | 9866 | 34 |
| 林间营地 | 1,477.04 | 1,649.20 | 0.68 | 80 | 119210 | 160 | 12 | 11476 | 18 |
| 花市广场 | 1,345.55 | 1,518.50 | 0.74 | 67 | 125445 | 147 | 12 | 9126 | 20 |
| 溪谷栈桥 | 1,674.26 | 1,967.00 | 0.60 | 82 | 147987 | 192 | 12 | 16800 | 16 |
| 海滨花街 | 1,422.14 | 1,495.00 | 0.70 | 49 | 100288 | 169 | 12 | 17127 | 47 |

## 六、工程验证与复现

固定帧与计时使用下列提交。拍摄脚本从编辑器工作树读取提交号。验证和归档脚本使用 b7c188858b6c37c21ae2a45de161c87f663f59f3。多智能体并行开展树木着色和接触阴影开发、证据整理和独立评审。另用本轮脚本复算 R112，结果 JSON 与已发布版本逐字节一致。增量包的基底与跨版本往返测试通过，十种异常输入均被拒绝。

| 用途 | 提交 |
| --- | --- |
| R51 Classic | e2a582f64681765fe6d34721b9de4ef37b0a43ae |
| R95 步行参考脚本 | bf787bf4d88289d8a371f60094aa9524104a827f |
| R32 历史对照 | c01fcff4de2ded228a35bcd7c82b1e838f383f8e |
| R111 分支保留版 | 395f01bad1add08b7d3bb15130c0c59308081569 |
| R112 上轮试验对照 | e4c0d1aa1102ceb7b90a1fbe72b9bf08af258f9e |
| R112 评审脚本 | aea0172d2d76d277431188b44d81d7cb7b93bdc5 |
| 树木修改 | bb7144ab |
| R113 试验 | c2bb7162a7b6dfac6afe31ab8af3add008833582 |
| R113 保留版 | fa8a81ce250aa11c3987593cc082abbb07f17ae9 |

77 个测试文件中 527 项通过。另有两项树根区域测量测试通过，覆盖边界、像素变化和亮度方向。类型检查、改动的 src 文件 ESLint 和生产构建通过。构建仍提示部分压缩后代码块超过 500 kB。评审页在 1350 × 880 和 375 × 770 两种视口下各验证 36 个机位、24 组滑动对比。同步转镜为 1920 × 1080，共 54 秒、216 帧。生产界面检查覆盖 22 个预设，按 Classic、HQ、Ultra、Classic 的顺序切换，四次都检查正面细节、步行入口和街景退出恢复。编辑器中的庭院和果园分别前进约 1.2 格和 1.2 格，退出相机误差为零。另有 25 种异常注入全部被拒绝，包括改动树种原顶点、种植矩阵、遮光表尺寸、像素、采样方式、片元程序和额外绑定。

### 恢复证据与复算

将 [R92 基底](../../artifacts/PetitMaker-R92-data.zip)、[R93 增量](../../artifacts/PetitMaker-R93-delta.zip)、[R94 增量](../../artifacts/PetitMaker-R94-delta.zip)、[R95 增量](../../artifacts/PetitMaker-R95-delta.zip)、[R96 增量](../../artifacts/PetitMaker-R96-delta.zip)、[R97 增量](../../artifacts/PetitMaker-R97-delta.zip)、[R98 增量](../../artifacts/PetitMaker-R98-delta.zip)、[R99 增量](../../artifacts/PetitMaker-R99-delta.zip)、[R100 增量](../../artifacts/PetitMaker-R100-delta.zip)、[R101 增量](../../artifacts/PetitMaker-R101-delta.zip)、[R102 增量](../../artifacts/PetitMaker-R102-delta.zip)、[R103 增量](../../artifacts/PetitMaker-R103-delta.zip)、[R104 增量](../../artifacts/PetitMaker-R104-delta.zip)、[R105 增量](../../artifacts/PetitMaker-R105-delta.zip)、[R106 增量](../../artifacts/PetitMaker-R106-delta.zip)、[R107 增量](../../artifacts/PetitMaker-R107-delta.zip)、[R108 增量](../../artifacts/PetitMaker-R108-delta.zip)、[R109 增量](../../artifacts/PetitMaker-R109-delta.zip)、[R110 增量](../../artifacts/PetitMaker-R110-delta.zip)、[R111 增量](../../artifacts/PetitMaker-R111-delta.zip)、[R112 增量](../../artifacts/PetitMaker-R112-delta.zip)、[R113 增量](../../artifacts/PetitMaker-R113-delta.zip) 、[保留版数据](../../artifacts/PetitMaker-R113-retained.json)和[结果 JSON](../../artifacts/PetitMaker-R113-results.json)放入仓库的 artifacts 目录。以下 Bash 代码段在同一个 shell 中按顺序执行，从包含本报告的仓库根目录开始。使用 Python 3、Node 24、FFmpeg、ffprobe、项目依赖和支持硬链接的临时目录。复算只依赖归档和脚本，无需启动编辑器或重新评分。

归档有 851 个路径、665 份不同内容，其中 330 份复用旧包。复算结果与原 JSON 逐字节一致。重新生成 12 张图板及盲评材料，核对 24 段转镜摘要、四张步行图板和原尺寸补充观察的 24 张输入图片。附加的三个机位各含两版 Classic 和高清原图及相机记录。P7 和 P10 的原尺寸参考另存在 lens/refs 目录中，供附加图板复算。

~~~bash
set -eu
repo=$PWD
s="$repo/scripts/rendering"
a="$repo/artifacts"
base="$a/PetitMaker-R92-data.zip"
delta="$a/PetitMaker-R113-delta.zip"
previous=()
for n in {93..112}; do
  previous+=(--previous "$a/PetitMaker-R$n-delta.zip")
done
work=$(mktemp -d)
evidence="$work/evidence"
export REVIEW_ROOT="$evidence" SCENES="$evidence/twelve"
python3 "$s/check-review-delta.py"
python3 "$s/review-delta.py" verify "$base" "$delta" "${previous[@]}"
python3 "$s/review-delta.py" restore "$base" "$delta" "$evidence" "${previous[@]}"
node "$s/challenge-originals.mjs" "$evidence" 113
node "$s/verify-round113.mjs" "$evidence" >"$work/recompute.json"
node "$s/verify-retained113.mjs" "$evidence" "$a/PetitMaker-R113-retained.json" >"$work/retained-summary.json"
cmp "$work/recompute.json" "$a/PetitMaker-R113-results.json"
for k in B G G-wide; do
  node "$s/lens102/check-pair.mjs" "$evidence/lens/"{112,113}"-$k-"{classic,hq}
  node "$s/lens102/board.mjs" "$k" 112 113 "$evidence/lens" "$evidence/lens/refs" "$work/$k.webp"
done
node "$s/verify-history102.mjs" "$evidence" "c2bb7162a7b6dfac6afe31ab8af3add008833582" EFCD 113 >"$work/history.json"
python3 -B - "$work" <<'PYDATA'
import json, sys
from pathlib import Path
folder = Path(sys.argv[1])
result = json.loads((folder / "recompute.json").read_text())
assert result["history"] == json.loads((folder / "history.json").read_text())
PYDATA
mkdir "$work/artifacts"
(cd "$work" && node "$s/audit-lighting90.mjs" 113)
~~~

庭院和果园的附加观察窗的统计另外使用 NumPy 和 Pillow。以下命令仅在临时目录中链接归档内的全尺寸玩家参考。

~~~bash
mkdir -p "$work/stats/artifacts"
ln -s "$evidence/lens/refs" "$work/stats/artifacts/visual-regression"
OPENBLAS_NUM_THREADS=1 python3 -B "$s/lens102/lens_stats.py" "$work/stats" "$evidence/lens" 112 113 >"$work/play.json"
~~~

### 重建图板、盲评材料、视频与交互页

在新目录中重建，保留最初的证据。参考列使用归档的 640 × 360 单格。盲评图板的字节摘要依赖字体与图像库，本轮使用 Noto Sans CJK SC。视频需要 ffmpeg 和 ffprobe，交互检查需要 Playwright 与 Chromium。交互页支持四图、两种滑动对照、像素差定位和同步放大。

~~~bash
set -eu
rebuilt="$work/rebuilt"
mkdir "$rebuilt"
for name in audit51 audit112 audit113 audit-pairs113 audit-pairs113-reverse history113 players extra-refs ratings twelve lens; do
  ln -s "$evidence/$name" "$rebuilt/$name"
done
for name in order blind-hashes native-order; do
  ln -s "$evidence/$name.json" "$rebuilt/$name.json"
done
mkdir -p "$rebuilt/trials113/probes/lens"
for n in 51 111 112 113; do
  ln -s "$evidence/trials113/probes/lens/$n" "$rebuilt/trials113/probes/lens/$n"
done
export REVIEW_ROOT="$rebuilt"
node "$s/audit-board.mjs" 113
node --test "$s/roots113.test.mjs"
node "$s/roots113.mjs" "$evidence" "$work/roots.png"
cmp "$work/roots.png" "$a/PetitMaker-R113-roots.png"
node "$s/audit-board.mjs" 113 CDGK --close
for k in {A..L}; do
  cmp "$rebuilt/audit-board113/$k.json" "$evidence/audit-board113/$k.json"
done
CHECK_BLIND_HASHES=1 node "$s/blind-review.mjs" "$rebuilt" 113 "$work/blind" "$rebuilt/order.json"
node "$s/review95.mjs" --round=113 "$rebuilt" "$work/recompute.json" "$work/site"
node "$s/check-review95.mjs" --round=113 "$work/site/PetitMaker-R113-review.html"
node "$s/native-pairs113.mjs" "$rebuilt" "$work/native"
node "$s/lens-compare.mjs" "$evidence" 113 "$work/lens.html"
node "$s/check-lens-compare.mjs" "$work/lens.html" 113
node "$s/history-board102.mjs" "$rebuilt" "c2bb7162a7b6dfac6afe31ab8af3add008833582" "$work/history.webp" 113
node "$s/audit-reel.mjs" 113 ABCDEFGHIJKL "$work/reel.mp4"
~~~

### 从归档重新整理公开证据

这一步可选。从还原目录按清单选取固定帧、原始计时、额外机位和遮光记录，再从重建图板提取玩家参考单格。ZIP 时间戳可能不同，以下核对归档成员的内容。

~~~bash
set -eu
python3 -B "$s/stage-round113.py" "$evidence" "$work/public"
node "$s/stage-reference113.mjs" "$rebuilt" "$work/public"
diff -qr "$evidence" "$work/public"
python3 "$s/review-delta.py" pack "$base" "$work/new-delta.zip" "$work/public" "${previous[@]}"
~~~

### 再次拍摄和正式计时

复拍需要两个已安装依赖的独立工作树。将绝对路径变量 prev 和 next 分别指向 e4c0d1aa 和 c2bb7162。在两个终端依次运行 npm run dev -- --host 127.0.0.1 --strictPort --port 5370 和 npm run dev -- --host 127.0.0.1 --strictPort --port 5371。拍摄脚本使用包含本报告的版本。历史对照另从渲染工作树读取固定摘要的 capture.mjs。复拍会产生新的计时与评审顺序，不能与归档原件混用。计时期间停下其他渲染、构建和测试。

~~~bash
set -eu
test "$(git -C "$prev" rev-parse HEAD)" = e4c0d1aa1102ceb7b90a1fbe72b9bf08af258f9e
test "$(git -C "$next" rev-parse HEAD)" = c2bb7162a7b6dfac6afe31ab8af3add008833582
out="$work/recapture"
mkdir -p "$out/twelve"
for name in players extra-refs audit51 audit111 audit112; do
  ln -s "$evidence/$name" "$out/$name"
done
cp "$evidence"/twelve/?.json "$out/twelve/"
cp "$s/twelve-views.json" "$out/twelve/views.json"
export REVIEW_ROOT="$out" SCENES="$out/twelve"
export PREVIOUS_URL=http://127.0.0.1:5370 EDITOR_URL=http://127.0.0.1:5371
export NODE_DISABLE_COMPILE_CACHE=1 WIDTH=1280 HEIGHT=720 QUALITY=full WARM_SMALL=1 START_POSED=1 SAMPLES=1
t="$out/trials113"
mkdir -p "$t/source" "$t/probes/weather/113" "$t/probes/lens"
ln -s "$evidence/trials113/probes/weather/112" "$t/probes/weather/112"
for n in 51 111 112; do
  ln -s "$evidence/trials113/probes/lens/$n" "$t/probes/lens/$n"
done
cd "$next"
git diff --exit-code HEAD -- src public
git diff --exit-code 17e7b239 HEAD -- src/assets public src/config/catalog
node "$s/audit-saves.mjs" "$out/catalog"
for k in G C D K; do
  TRAIL_RENDERER_ROOT="$next" TRAIL_SOURCE="" STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_TRAIL=1 MODES=classic,hq TRAIL_VIEW_JSON="$(node -p "JSON.stringify(require('$s/trail-views95.json')['$k'])")" node "$s/capture.mjs" "$t/probes/lens/113" "$k" trail
done
node "$s/audit-board.mjs" 113 CDGK --close
mkdir -p "$out/lens"
for k in G B G-wide; do
  for mode in hq classic; do
    ln -s "$evidence/lens/112-$k-$mode" "$out/lens/112-$k-$mode"
    MODE="$mode" node "$s/lens102/capture.mjs" "$k" "$out/lens/113-$k-$mode"
  done
  node "$s/lens102/check-pair.mjs" "$out/lens/"{112,113}"-$k-"{classic,hq}
done
STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_SETTLE=1 MODES=classic,hq CHECK_ROADS=1 CHECK_LOD=1 MOVIE_VIEW=medium VIDEO_SECONDS=2 VIDEO_FPS=4 SWEEP=8 node "$s/capture.mjs" "$out/audit113" JBEFCGDKLHIA audit
node "$s/audit-board.mjs" 113
node "$s/audit-tree-geometry.mjs" --captures="$out/audit113" >"$out/trees.json"
STRICT_CATALOG=1 STRICT_NORMALS=1 MODES=classic,hq CHECK_SOURCE=1 node "$s/capture.mjs" "$out/first" EFBGACJKDLIH medium
cp "$out/first/"?-sources.json "$t/source/"
node "$s/audit-buried-batches.mjs" "$t/source"
node "$s/audit-local-terrain.mjs" "$t/source" >"$t/source/local.json"
node "$s/audit-margin-terrain.mjs" "$t/source" >"$t/source/margin.json"
STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_SETTLE=1 MODES=night,sunset,snow,ungraded,hq node "$s/capture.mjs" "$t/probes/weather/113" J focus
node "$s/audit-market-weather.mjs" "$t/probes/weather" 113
node "$s/blind-review.mjs" "$out" 113 "$out/blinded" "$out/order.json"
node "$s/native-pairs113.mjs" "$out" "$out/native"
node "$s/check-photo-walk.mjs"
TRAIL_UI=1 TRAIL_MAP=G TRAIL_VIEW_JSON="$(node -p "JSON.stringify(require('$s/trail-views95.json').G)")" node "$s/check-photo-walk.mjs"
CHECK_SETTLE=1 CHECK_ROADS=1 PAIRS=8 node "$s/audit-pairs.mjs" 113 "$prev" AFEGIBDJLKHC
CHECK_SETTLE=1 REVERSE_CLIENTS=1 PAIRS=8 node "$s/audit-pairs.mjs" 113 "$prev" FCDG
~~~

在相同端口重新启动两端服务后，按同一换序设置测余下八景。

~~~bash
cd "$next"
CHECK_SETTLE=1 REVERSE_CLIENTS=1 PAIRS=8 node "$s/audit-pairs.mjs" 113 "$prev" AEIBJLKH
~~~

### 复拍历史对照

正式计时结束后，在 5373 端口启动 R32 的干净工作树，绝对路径记为 OLD32。R113 保持使用 5371 端口。历史复测复用上面新拍的 R113 中景做校验，运行期间暂停其他渲染和构建。

~~~bash
set -eu
test "$(git -C "$OLD32" rev-parse HEAD)" = c01fcff4de2ded228a35bcd7c82b1e838f383f8e
node "$s/history-pairs102.mjs" "$out" "$OLD32" "$next" EFCD 113
node "$s/verify-history102.mjs" "$out" "c2bb7162a7b6dfac6afe31ab8af3add008833582" EFCD 113 >"$out/history.json"
~~~

### 树木修改的独立对照

保留 5371 上的 R113，另外在 5372、5374 运行已安装依赖的工作树 accepted 和 cost。密林、果园步道、林间营地各用一次全部六种次序。单独渲染的 cost 截图需和 R111 的存档原片逐字节相同。这组诊断不并入十二景正式对照。已归档数据的验算包含在 verify-round113.mjs 中。

~~~bash
test "$(git -C "$accepted" rev-parse HEAD)" = 395f01bad1add08b7d3bb15130c0c59308081569
test "$(git -C "$cost" rev-parse HEAD)" = bb7144ab5f403aa5d39fd552b2fb0c06b170cd5d
(cd "$cost" && EDITOR_URL=http://127.0.0.1:5374 CHECK_SETTLE=1 MODES=hq node "$s/capture.mjs" "$out/initial/cost" CGI medium)
cd "$next"
PREVIOUS_URL=http://127.0.0.1:5372 INTERMEDIATE_DIR="$cost" INTERMEDIATE_URL=http://127.0.0.1:5374 BASELINE_ROUND=111 REVERSE_CLIENTS=1 PAIRS=6 CHECK_SETTLE=1 CHECK_ROADS=1 node "$s/audit-pairs.mjs" 113 "$accepted" CGI
~~~

### 复拍分支保留版

关闭试验版服务，让保留版在 5371 运行，R111 在 5372 运行。selected 为保留版工作树的绝对路径。在复核用的脚本目录中运行采集器，保留新的原始数据。以下命令会核对 64 张静帧和 12 段转镜与归档原片是否相同。R32 工作树继续使用 5373 端口。渲染器或图像编码环境不同时，像素或字节检查可能失败。

~~~bash
test "$(git -C "$selected" rev-parse HEAD)" = fa8a81ce250aa11c3987593cc082abbb07f17ae9
cd "$selected"
export REVIEW_ROOT="$work/selected" SCENES="$evidence/twelve"
mkdir "$REVIEW_ROOT"
for name in audit51 audit111 twelve; do ln -s "$evidence/$name" "$REVIEW_ROOT/$name"; done
export PREVIOUS_URL=http://127.0.0.1:5372 EDITOR_URL=http://127.0.0.1:5371
STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_SETTLE=1 CHECK_ROADS=1 CHECK_LOD=1 MODES=classic,hq MOVIE_VIEW=medium VIDEO_SECONDS=2 VIDEO_FPS=4 SWEEP=8 node "$s/capture.mjs" "$REVIEW_ROOT/audit113" CGIAFHEJKDLB audit
CHECK_SETTLE=1 CHECK_ROADS=1 REVERSE_CLIENTS=1 PAIRS=6 BASELINE_ROUND=111 node "$s/audit-pairs.mjs" 113 "$accepted" CGIAFHEJKDLB
node "$s/history-pairs102.mjs" "$REVIEW_ROOT" "$OLD32" "$selected" EFCD 113
node "$s/verify-retained113.mjs" "$evidence" "$work/selected.json" "$REVIEW_ROOT"
~~~

下列示例使用试验版 next 工作树。复测保留版时将下列两个代码段和预览命令的工作目录换为 selected。界面检查需要将生产构建通过 Vite preview 运行在 127.0.0.1 的 5187 端口，检查脚本从包含本报告的工作树读取。

~~~bash
cd "$next"
npm run test:run -- --fsModuleCache=false --maxWorkers=1 --testTimeout=180000 --hookTimeout=180000 src/__tests__/view/map3d src/__tests__/spec/interface/{one-view.test.tsx,scene-views.test.ts,scene-chrome.test.tsx}
node_modules/.bin/tsc -p src/__tests__/tsconfig.json
git diff --name-only -z 7e27bf89 HEAD -- 'src/*.ts' 'src/*.tsx' | xargs -0 node_modules/.bin/eslint
npm run build
~~~

另开终端，在 next 工作树运行 npm run preview -- --host 127.0.0.1 --port 5187 --strictPort。回到原 shell 后执行以下检查。

~~~bash
cd "$next"
PROD_ROUND=113 node "$s/check-street-production.mjs"
cd "$repo"
~~~

本轮图板、视频、交互页、构建差分、结果和增量证据在当前云端工作区可用。试验版完整网页 ZIP 在内存中打包并与当时的 dist 逐文件验证，SHA-256 为 58589837e73b8f49d1202a66ee156462f2a7019b4b6b3172a6e2c55d1376efd2。可从 [R92 构建基底](../../artifacts/PetitMaker-R92-web.zip) 和 [R113 构建差分](../../artifacts/PetitMaker-R113-web.zip.zst) 恢复，构建差分的校验值见下表。本轮通过硬链接复用了 408 个相同静态资源和 305 个相同的临时采集文件。本轮开工时两个卷的可写空间都很少。按压缩包条目和 SHA-256 复核后，回收了 175 张旧轮次内部截图副本，约 268 MiB。为核对花市侧景，又从原包恢复了其中一张。原有交付链接、正式归档和输入存档均保留。复算旧轮次时请先用相应轮次的恢复命令展开完整证据。部分大文件位于云端临时内存盘，工作区释放后链接可能失效。

~~~bash
set -eu
cd "$repo"
zstd -d --long=28 --patch-from=artifacts/PetitMaker-R92-web.zip artifacts/PetitMaker-R113-web.zip.zst -o "$work/PetitMaker-R113-web.zip"
zstd -d --long=28 --patch-from=artifacts/PetitMaker-R92-web.zip artifacts/PetitMaker-R113-retained-web.zip.zst -o "$work/PetitMaker-R113-retained-web.zip"
sha256sum "$work/PetitMaker-R113-web.zip" "$work/PetitMaker-R113-retained-web.zip"
~~~

## 七、交付文件

| 文件 | MiB | SHA-256 |
| --- | --- | --- |
| PetitMaker-R113-B.webp | 0.68 | `cb80895f3aa2c5463e79ac35e2fc6512a49018c6b3445db29826858b7332a651` |
| PetitMaker-R113-G-wide.webp | 0.50 | `811f364d74605a6e6f8675d19239a54fe30630a3ca4ff1e48224b84b95277dea` |
| PetitMaker-R113-G.webp | 0.45 | `cf39f15b01fb95db0bed3cde47824c0a1a27755104b03ad4c91e25848f0de324` |
| PetitMaker-R113-delta.zip | 68.01 | `8c15b1443bca8c1bb79db0af77618365a362dfe9949ab78157b3713b0f06e902` |
| PetitMaker-R113-history.webp | 1.50 | `d5be58f15738e25e77c50489d6a3df471968bddeddc3d4885cf9bead6d2f6114` |
| PetitMaker-R113-lens.html | 9.24 | `a3cd08be33434dc4a357afe871b1dad8a662369c17971b856dacf47ed6aed53e` |
| PetitMaker-R113-lighting.png | 1.49 | `9a19b295085005f0531f0e33bf44d9cbbdc62aa484588451e767296ab230dc0a` |
| PetitMaker-R113-reel.mp4 | 20.56 | `82d32a7af24454b40c6db664e1661105f2f9619f202e11ce5b9d06376d4991e8` |
| PetitMaker-R113-results.json | 0.28 | `ab9f56d469ca11e3ef25cde6ea99d30cf9fc68665742abfb76b1a4db0729d6b6` |
| PetitMaker-R113-retained-history.webp | 1.50 | `f5c547bc99fd8c6308913579ad0f0311ae2058a362659c1cb0bd150b35c11311` |
| PetitMaker-R113-retained-web.zip.zst | 2.37 | `14d46c91883c69caec99dc1fe4753baef301e6cffa4e3d422c95de6766aa44fd` |
| PetitMaker-R113-retained.json | 1.56 | `644fd2ca834b7edd8de325d648b7493f28ec6ab4a6d6af8ac2febaf883b0f40f` |
| PetitMaker-R113-review.html | 15.72 | `431b268741f849dd5ffcee94929ae01c4c84cc984392000885dc5d483c515874` |
| PetitMaker-R113-roots.png | 0.82 | `c9a69251eba83e2a5f2b23b6e89b63a4721c5c60788d81e09523d479a1d80f03` |
| PetitMaker-R113-web.zip.zst | 2.43 | `035c635392ac0a0a3abce1208c5c60052cf017428fbbdb14153a6cd9a1294bd1` |

## 后续验证

密林仍是完整档的主要回退点。保留版对 R32 的六对都慢，中位耗时增加 16.72%。下一步以相同树种、同一存档分开测绘制提交和像素读回，并检查树冠重叠处的重复着色。池畔聚落相对 R111 的中位耗时增加 7.89%，应复测水面与树影叠加时的成本。视觉上优先改善大范围可见的树冠分层、林下透光和笔直的草路交界，保持图鉴模型、地面原贴图、道路 UV 和存档摆放不变。
