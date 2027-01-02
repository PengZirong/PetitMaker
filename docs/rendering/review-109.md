# R109　树冠受光与密林三角形绘制顺序

独立盲评中，R108 均分 63.88，R109 均分 63.88。0 景上升，0 景下降，12 景同分。最高为溪谷栈桥 69.24，最低为密林 58.24。0/12 达到 95 分。完整档首轮十二景的中位耗时之和变化 -2.08%，96 对中有 54 对更快。换序复测十二景变化 -2.09%，96 对中有 48 对更快。

各景合并两批后，十二景中位耗时之和从 24,724.05 ms 到 24,026.70 ms，变化 -2.82%，R109 在 102/192 对中更快。

密林两次各有 7/8 对更快，合并后的中位耗时下降 13.19%，逐对变化中位数为 −6.88%。对 R32 则慢 16.73%，六对均慢。林间营地对 R108 也有 13/16 对更快。保留树木内部近面先画的优化。两次树冠调光都未获得跨机位的视觉支持，未并入正式版。

六景合并中位耗时下降，另六景上升。花市广场的回退最大，首批 −0.94%，换序 +8.90%，合并 +13.61%。两批合并后，每列各取第八与第九个数的平均，不能直接平均两批百分比。花市逐对变化中位数为 +4.39%，分成 R109 先画和后画分别为 +6.56% 和 −2.46%。该机位每个树种最多三棵，未触发八个实例的面排序。机器负载与运行顺序都可能影响结论，尚不能把回退归因于排序。

十二景通过本轮存档和原资产核对。花市三处机位的高清及 Classic 原图、转镜和近景五种环境均与 R108 逐字节一致。32 个高清固定机位中 14 个有像素变化，合计 1,145 个像素，其中 75 个最大通道差至少为 8，峰值为 54。四处步行机位和三处 Play 机位两版画面均相同。

[交互评审页](../../artifacts/PetitMaker-R109-review.html) · [转镜对照](../../artifacts/PetitMaker-R109-reel.mp4) · [局部差异图](../../artifacts/PetitMaker-R109-lighting.png) · [实测数据](../../artifacts/PetitMaker-R109-results.json) · [构建](../../artifacts/PetitMaker-R109-web.zip)

## 一、十二景独立复评

四列依次为其他存档的玩家实机、R51 Classic、R108 高清、R109 高清。后三列固定同一存档、相机与时钟，渲染尺寸 1280 × 720。A 至 D 每景两机位，其余每景三机位，共 32 组。玩家图用来判断空间尺度、配色和质感，无法做逐像素配准。

正式评审材料将两版静图和对应转镜逐景随机分配到 X、Y 列，图板固定保留实机和原版两列。每景一张图板，每格 640 × 360，转镜每版两秒，每秒四帧，合计 24 段、192 帧。评审前未提供版本对应关系与历史分数。保留所有分项与文字理由。两版在本轮重评，不能与上一轮不同评审直接相减。四处沿用的步行视角单独列示，不纳入固定场景评分。

| 机位对照 | R108 | R109 | 分差 | R109 匿名列 | 评审首项建议 |
| --- | --- | --- | --- | --- | --- |
| [A 河谷](../../artifacts/visual-regression/audit-board109/A.webp) | 67.77 | 67.77 | +0.00 | Y | 打散多级瀑布重复的水流形状，补落点涟漪 |
| [B 庭院](../../artifacts/visual-regression/audit-board109/B.webp) | 59.66 | 59.66 | +0.00 | X | 细化门阶和门前灯光 |
| [C 密林](../../artifacts/visual-regression/audit-board109/C.webp) | 58.24 | 58.24 | +0.00 | X | 改变同树种冠层大小和偏斜，补外沿散叶与枝杈 |
| [D 海岸](../../artifacts/visual-regression/audit-board109/D.webp) | 65.20 | 65.20 | +0.00 | X | 增加码头木板、围栏和水边反光 |
| [E 阶地住宅](../../artifacts/visual-regression/audit-board109/E.webp) | 61.55 | 61.55 | +0.00 | Y | 加厚阶地草沿并打散草尖的重复形状 |
| [F 大型街区](../../artifacts/visual-regression/audit-board109/F.webp) | 64.99 | 64.99 | +0.00 | X | 优先塑造树根、分枝和树冠边缘 |
| [G 果园步道](../../artifacts/visual-regression/audit-board109/G.webp) | 58.90 | 58.90 | +0.00 | X | 做出外露树根、枝干转折及悬挂果实的叶柄 |
| [H 池畔聚落](../../artifacts/visual-regression/audit-board109/H.webp) | 66.60 | 66.60 | +0.00 | Y | 让落水冲击形成逐渐减弱的水纹 |
| [I 林间营地](../../artifacts/visual-regression/audit-board109/I.webp) | 66.32 | 66.32 | +0.00 | Y | 增加火苗分叉与明暗变化，让邻近木头受暖光 |
| [J 花市广场](../../artifacts/visual-regression/audit-board109/J.webp) | 62.94 | 62.94 | +0.00 | Y | 细分花树外轮廓并补可辨花簇 |
| [K 溪谷栈桥](../../artifacts/visual-regression/audit-board109/K.webp) | 69.24 | 69.24 | +0.00 | Y | 细化瀑布下游泡沫的散开和消退 |
| [L 海滨花街](../../artifacts/visual-regression/audit-board109/L.webp) | 65.18 | 65.18 | +0.00 | Y | 丰富摊位和码头近水细节 |

按九项指标加权，单项满分 10 分。每列分别排除不可见项，再以可见项的加权平均乘以 10，四舍五入到百分制小数点后两位。下表仅在两版均可见的场景内取分项平均。Classic 作为原始资产和构图基线，未参加匿名版本评分。

| 指标 | 权重 | 可见景数 | R108 | R109 |
| --- | --- | --- | --- | --- |
| 地形与草皮 | 15% | 12 | 6.47 | 6.47 |
| 植被与树木 | 20% | 12 | 5.86 | 5.86 |
| 水体与瀑布 | 15% | 12 | 6.04 | 6.04 |
| 建筑与物体 | 15% | 11 | 6.66 | 6.66 |
| 光照与阴影 | 15% | 12 | 6.88 | 6.88 |
| 色彩与材质 | 8% | 12 | 6.47 | 6.47 |
| 相机与空间 | 5% | 12 | 7.10 | 7.10 |
| 环境氛围 | 4% | 12 | 6.65 | 6.65 |
| 动态表现 | 3% | 12 | 5.99 | 5.99 |

十二组正式盲评逐项同分，八组原尺寸复核均打平。密林的绿色与金色树冠仍一层层堆叠，林下阴影缺少漏光。果园步道的直线草边和圆柱形树干在近景尤其明显。庭院门前台阶和门灯缺少进深。溪谷栈桥的桥、岸与水体高差容易辨认，白沫的散开和消退仍显重复。改变绘制顺序没有带来可辨别的画质进步。

## 二、沿用四处步行机位

从 3D 自由视角将画心对准路面、桥面或近岸水面，从“标定”选择“从这里逛”。R109 使用与 R108 相同的[起始视角](../../scripts/rendering/trail-views95.json)，独立选择落脚点。对照使用 R108 已归档的实拍，另保留 R51 在同一落脚点回放的原版照片。

逐项核对三版的投影和视图矩阵、存档物件数、镜头方向、时钟及落脚方案。眼高为站立面上方 1.3 格。R109 的两种模式共八次退出相机记录均还原，两版 Classic 在四处机位与 R51 的 PNG 逐字节相同。下表记录 R109 的三次选点查询，单位为毫秒，可能包含首次碰撞索引构建，不含绘制。像素差取 R108 和 R109 高清画面。

| 步行机位 | 眼位 x、y、z | 俯角 | Classic 三次 | 高清三次 | 变化像素 | 最大通道差 |
| --- | --- | --- | --- | --- | --- | --- |
| [C 密林](../../artifacts/visual-regression/audit-board109/C-trail.webp) | -23.24 / 1.38 / -19.72 | 6.40° | 59.70 / 2.10 / 1.20 | 2.90 / 1.90 / 2.00 | 0 | 0 |
| [D 海岸](../../artifacts/visual-regression/audit-board109/D-trail.webp) | -14.82 / 1.38 / 56.37 | 3.42° | 40.60 / 2.90 / 2.10 | 2.90 / 3.40 / 1.70 | 0 | 0 |
| [G 果园步道](../../artifacts/visual-regression/audit-board109/G-trail.webp) | -25.70 / 1.38 / -22.45 | 6.40° | 39.60 / 1.00 / 0.60 | 1.70 / 0.90 / 1.00 | 0 | 0 |
| [K 溪谷栈桥](../../artifacts/visual-regression/audit-board109/K-trail.webp) | -21.28 / 1.38 / -23.00 | 0.74° | 25.20 / 2.40 / 2.30 | 9.40 / 5.20 / 1.00 | 0 | 0 |

### 原尺寸补充观察

另一位独立评审查看八组原尺寸静帧。沿用阶地住宅、池畔聚落、溪谷栈桥近景，河谷中景，密林玩家构图，海岸与溪谷栈桥步行镜头。另保留庭院玩家构图，观察门前台阶和路口。八处均与 R108 的补充观察机位一致。每组含一张玩家参考和两版各自的高清画面。评审前分别打乱两版的顺序。这项观察只用于判断局部水体、光照与空间层次，不重算正式成绩。

| 机位 | X / Y | 偏好 | 理由 | 主要问题 |
| --- | --- | --- | --- | --- |
| 阶地住宅近景 | R108 / R109 | 持平 | 两图的草坡明暗、石板色差和屋檐阴影看不出明显区别。 | 草坡侧面的锯齿状草边过于规整，远处草丛显得零碎。 |
| 河谷中景 | R109 / R108 | 持平 | 河面光纹、瀑布白沫和两岸树影的表现相近。 | 右下金色树冠的分层轮廓偏硬，河岸折角明显。 |
| 池畔聚落近景 | R109 / R108 | 持平 | 两图的水下石块、花树受光和落水处泡沫都很接近。 | 下层瀑布的亮条较模糊，水帘上缘像一条硬直的折线。 |
| 溪谷栈桥近景 | R108 / R109 | 持平 | 两级瀑布的亮度和前景木桥的质感没有明显差异。 | 上游水面显得平，近处桥板木纹重复。 |
| 庭院玩家构图 | R108 / R109 | 持平 | 门灯的暖光、屋瓦明暗和花丛投影均看不出明显差异。 | 卵石路的花纹重复明显，边缘的石头被直线切断。 |
| 密林玩家构图 | R109 / R108 | 持平 | 两图林下阴影浓度和金色树冠亮部的细节相近。 | 多株金色树冠层层堆叠的形状雷同，果实轮廓有明显棱角。 |
| 海岸步行 | R109 / R108 | 持平 | 沙地受光、礁石阴影与远海色带看起来一致。 | 海面层次少，近岸浪花像细长的白线，缺少泡沫细节。 |
| 溪谷栈桥步行 | R108 / R109 | 持平 | 桥栏高光、树干纹理和远处雾色都看不出明显区别。 | 近景桥面木纹像平行条带，栏杆表面过于光滑。 |

## 三、原始材质与存档

图鉴及原资产对照 17e7b239 与 R51。十二份公开测试存档有 170 种条目、7,224 个放置项，其中有 3,908 个道路格、3,316 个模型实例。核对加载、Classic、高清、恢复 Classic 的记录，规范化临时 UUID 后保留引用关系。未将私人蓝图纳入公开测试证据。

核对 325 组模型、56 组树木数据、169 组受光绑定和 15 批道路，包含材质和纹理引用、模型顶点及法线、涂装、道路 UV、物件摆放和恢复状态。R108 与 R109 各 32 张固定机位 Classic 合计 64 张与 R51 的 PNG 字节一致。复算还校验 R51 的原始像素、相机和旧版资产绑定的固定摘要，避免两版一起改动仍被判为一致。

[水面属性](../../scripts/rendering/verify-wake-streams107.mjs)沿用 R108 的独立重建摘要。两版高清逐景核对归一化单字节波纹流、分块清单、顶点几何与流向。十二份结果与本轮重新复算的 R108 水面摘要一致。树冠排序只作用于绘制提交，在结束或抛错时恢复原始顺序。隐藏的相机图层不参与近远判断。

逐格核对 283,920 格地形，14 批地表被完全遮盖，3 批为大型街区的底层补面。每个存档按原版和高清两组进行核对，24 组地块检查各拒绝两项异常。下表中的高清变化像素是逐景所有正式机位的总数。它反映画面差异，资产身份由上述记录和原始摘要单独检查。

| 场景 | 物件组 | 树木流 | 受光绑定 | 道路批次 | 高清变化像素 | 最大差值 |
| --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 15 | 5 | 9 | 1 | 0 | 0 |
| 庭院 | 15 | 3 | 10 | 1 | 0 | 0 |
| 密林 | 12 | 5 | 9 | 1 | 171 | 54 |
| 海岸 | 8 | 1 | 5 | 0 | 0 | 0 |
| 阶地住宅 | 16 | 0 | 13 | 1 | 0 | 0 |
| 大型街区 | 151 | 12 | 37 | 5 | 25 | 23 |
| 果园步道 | 15 | 6 | 11 | 1 | 48 | 20 |
| 池畔聚落 | 16 | 5 | 12 | 1 | 41 | 17 |
| 林间营地 | 16 | 3 | 12 | 1 | 703 | 16 |
| 花市广场 | 25 | 5 | 21 | 1 | 0 | 0 |
| 溪谷栈桥 | 16 | 5 | 13 | 1 | 157 | 18 |
| 海滨花街 | 20 | 6 | 17 | 1 | 0 | 0 |

### J 花市广场

三个机位各三个铺装检查框合计 99,274 个像素，R109 高清与 R108 高清相差 0 个。近景另取门面、柜台、招牌、花坛、横路和路口六框，每种模式检查 131,309 个位置。两套区域有重叠，不能直接相加。各框均检查零差异，整帧变化点单列。

| 模式 | 全帧变化点 | 门面 | 柜台 | 招牌 | 花坛 | 横路 | 路口 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| night | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| sunset | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| snow | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ungraded | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| hq | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

## 四、附加视角与树冠试验

### 庭院与果园的 Play 视角

[原尺寸滑动对比](../../artifacts/PetitMaker-R109-lens.html) · [庭院门廊](../../artifacts/PetitMaker-R109-B.webp) · [果园人物尺度](../../artifacts/PetitMaker-R109-G.webp) · [果园双树间距](../../artifacts/PetitMaker-R109-G-wide.webp)

三张附加图板使用玩家参考原图和两版各自进入 Play 后的实拍，分别校验同一机位的相机矩阵与存档摘要。本轮三处的两版 Classic 图像逐字节相同，合并展示。三个机位两版各自的高清原图也逐字节一致。附加机位不参与盲评。

### 两次独立的树冠调光

[原尺寸裁片](../../artifacts/PetitMaker-R109-leaves.png)按列展示 R108、试验一、试验二、R109。每个裁片重读 PNG 后按行核对原始 RGB。两项调光各自以 R108 为基础，分别由不同评审查看五组原尺寸实机参考与匿名双图。X 和 Y 逐组随机指定。以下给出解盲结果，票数不计入十二景分数。

试验一压低背光处的高光，试验二仅在干燥阔叶上拉长受光区，柔化顶部明暗并加深叶尖间的折痕。第一项三组偏好 R108，两组打平。第二项密林玩家机位有收益，密林中景与果园仍更偏好 R108。两项均未合入。花市近景三个铺装框和六个环境检查框在两项试验中都没有变化。池畔近景保留为花树对照。

| 机位 | 试验一变化点 | 偏好 | 试验二变化点 | 偏好 | R109 变化点 |
| --- | --- | --- | --- | --- | --- |
| C-medium | 460,634 | R108 | 345,775 | R108 | 114 |
| C-player | 551,974 | R108 | 476,958 | 试验二 | 57 |
| G-medium | 456,953 | R108 | 405,078 | R108 | 13 |
| J-focus | 66,834 | 平 | 37,402 | 平 | 0 |
| H-focus | 130,166 | 平 | 0 | 平 | 0 |

各列变化点均相对 R108 按 1280 × 720 整帧计算。投票顺序、评审理由、图像与补丁摘要及各项差值见结果 JSON 的 leaves 字段。

### 同机位的整帧绘制量

从证据包 audit108 和 audit109 的逐帧记录中，对比 32 个高清机位的绘制调用、三角形、几何体和纹理数量。四项均相同的有 32 个机位，存在变化的有 0 个机位。整帧还包括地面和建筑。资源计数不能证明原资产身份，因此另行检查绑定。

### 树木间遮光

[遮光表校验](../../scripts/rendering/verify-grove97.mjs)逐一核对原模型顶点、变换摘要、采样器、绑定对象和已链接的着色器。通过独立的邻树配对算法复算每个字节，并校验 R92 保留的资产摘要。共 11 张表，1,096,128 字节，2,567 个方向通道非零。树木顶点共有 21 处绑定。

### 局部变化

下表沿用既有七个 400 × 200 像素观察窗，及[机位清单](../../scripts/rendering/details104.mjs)中的庭院玩家构图的门前石路和路口，左上角坐标为 (456, 286)。八处窗口均沿用 R108 机位与坐标。果园近景和花市侧景继续用于局部观察。明度按 RGB 三通道乘以 0.2126、0.7152、0.0722 求和。离线页的差异图从无损 PNG 取每 2 × 2 区域的最大通道差，WebP 只用作查看。

| 机位 | 变化点 | 通道差至少 8 | 最大通道差 | 明度均值变化 |
| --- | --- | --- | --- | --- |
| B-player | 0 | 0 | 0 | +0.000 |
| E-focus | 0 | 0 | 0 | +0.000 |
| A-medium | 0 | 0 | 0 | +0.000 |
| H-focus | 0 | 0 | 0 | +0.000 |
| K-focus | 0 | 0 | 0 | +0.000 |
| G-focus | 0 | 0 | 0 | +0.000 |
| C-player | 3 | 2 | 19 | -0.000 |
| J-side | 0 | 0 | 0 | +0.000 |

### 同机位画面统计

逐帧从无损 PNG 计算，结果 JSON 中的 metrics 包含 36 个机位、三版共 109 帧。每帧提供 RGB、明度、HSV 饱和度的 16 档直方图。下表只对正式机位求等权平均，同一格按 R108 / R109 排列。局部对比为水平和竖直两侧邻点的平均绝对明度差。边缘指横纵两侧差构成的向量长度至少 24。高频残差是中心与上下左右均值的绝对差。绿色占比指 G 同时高出 R、B 超过 8 的像素比例，无法直接换算植被覆盖。未按画面明暗推断实际阴影覆盖，也未对不同存档的玩家图套用像素相似度评分。

| 场景 | 平均明度 | 平均饱和度 % | 局部对比 | 边缘 % | 高频残差 | 绿色 % |
| --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 138.159 / 138.159 | 46.461 / 46.461 | 5.615 / 5.615 | 10.071 / 10.071 | 1.829 / 1.829 | 74.355 / 74.355 |
| 庭院 | 150.937 / 150.937 | 41.213 / 41.213 | 5.965 / 5.965 | 12.295 / 12.295 | 1.927 / 1.927 | 69.348 / 69.348 |
| 密林 | 125.013 / 125.013 | 47.323 / 47.323 | 7.214 / 7.214 | 12.932 / 12.932 | 2.516 / 2.516 | 55.829 / 55.829 |
| 海岸 | 161.812 / 161.812 | 42.032 / 42.032 | 4.195 / 4.195 | 6.329 / 6.329 | 1.332 / 1.332 | 43.687 / 43.687 |
| 阶地住宅 | 146.949 / 146.949 | 40.027 / 40.027 | 4.868 / 4.868 | 8.841 / 8.841 | 1.654 / 1.654 | 63.983 / 63.983 |
| 大型街区 | 140.933 / 140.933 | 47.375 / 47.375 | 6.369 / 6.369 | 12.283 / 12.282 | 2.240 / 2.240 | 52.077 / 52.077 |
| 果园步道 | 114.002 / 114.002 | 46.976 / 46.976 | 5.734 / 5.734 | 9.111 / 9.111 | 1.933 / 1.933 | 66.872 / 66.872 |
| 池畔聚落 | 138.513 / 138.513 | 44.213 / 44.213 | 5.575 / 5.575 | 9.823 / 9.823 | 1.778 / 1.778 | 72.584 / 72.584 |
| 林间营地 | 128.321 / 128.321 | 47.270 / 47.270 | 5.613 / 5.613 | 9.422 / 9.422 | 1.957 / 1.957 | 72.027 / 72.027 |
| 花市广场 | 145.953 / 145.953 | 38.272 / 38.272 | 8.557 / 8.557 | 18.372 / 18.372 | 2.717 / 2.717 | 47.844 / 47.844 |
| 溪谷栈桥 | 137.901 / 137.901 | 44.619 / 44.619 | 5.725 / 5.725 | 10.074 / 10.074 | 1.941 / 1.941 | 66.946 / 66.946 |
| 海滨花街 | 152.390 / 152.390 | 38.119 / 38.119 | 6.463 / 6.463 | 12.515 / 12.515 | 2.133 / 2.133 | 44.457 / 44.457 |

## 五、完整档性能

Chromium 的 ANGLE Vulkan SwiftShader 软件光栅化，1280 × 720，时钟固定为 2 秒，完整档，Ultra 关闭。渲染后同步读回一个像素，单位为毫秒，越短越好。Classic 为上版恢复原版后采样，并与 R51 对照。读回等待包含队列与驱动成本，不能代表实体显卡帧率。

### 密林的单项性能试验

在透视镜头下，对至少八个可见实例的不透明树木批次，先绘制靠近相机的三角形，以便深度测试尽早跳过后面的片元。完整保留每个三角形及其绕序。原本带索引、拆组、局部绘制或顶点数超过 65,535 的模型沿用原顺序。颜色绘制临时挂接索引，结束或抛错后恢复。按可见树木的平均观察方向排序，方向量化后相同则复用。阴影、拾取和 Classic 使用原模型。密林五种树共 6,304 个三角形，16 位临时索引每份需要 37,824 字节，CPU 和图形设备均需保存。

合并两批后密林的中位数仅降 0.84%。R108 先画时 5/8 对更快，逐对变化中位数为 −1.40%。试验先画时 7/8 对更快，中位数为 −3.17%。换序批次的两列中位耗时之比反而上升。以十二景正式计时另行判断收益。

两个 Classic 机位与 R51 逐字节一致。中景与玩家机位高清 PNG 各 921,600 个像素，分别变化 114 和 57 个，其中最大通道差至少为 8 的有 17 和 10 个，峰值 54 和 27。绘制顺序可能改变等深处的最终覆盖。转镜另核对相同镜头轨迹和八帧时间戳。独立有损编码的两段 H.264 解码后，单帧最大通道差为 17 至 25。未保存编码前的转镜缓冲，无法据此判断原始转镜改了多少像素。

[单项复核程序](../../scripts/rendering/verify-faces109.mjs)核对密林两机位 Classic 和高清、八帧转镜、绘制次数、三角形和两批各八对计时。表中变化取两批合并后的两列中位数。

| 试验 | 首批 | 换序 | R108 毫秒 | 试验毫秒 | 变化 | 逐对变化中位数 | 更快对数 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 树内三角形近面先画 | -3.08% | +1.46% | 2,879.15 | 2,854.95 | -0.84% | -2.36% | 12/16 |

### R109 与 R108 交替采样

每景停稳后采八对高清，再采八次 Classic，首轮共 288 个计时。第二轮交换浏览器启动顺序和每景首对的测量次序。换序首批为大型街区、密林、海岸与果园，共 96 次。另八景也预先安排复测，共 192 次，与 R108 及 Classic 的对照共 576 次，加上 R32 历史对照的 48 次，共 624 次。密林的单项试验另计 48 次。首轮十二景的中位耗时之和变化 -2.08%，96 对中有 54 对更快。换序复测十二景变化 -2.09%，96 对中有 48 对更快。

上述四景首轮与换序的中位耗时之和变化分别为 -4.49% 和 -4.48%。另八景变化为 -0.32% 和 -0.54%。后八景使用独立进程复测，结果见 followup。合并的复测数据见 allReverse。

首测 Classic、R108、R109 的场景中位耗时之和分别为 13,540.85、22,455.85、21,988.95 毫秒。十二景换序复测分别为 17,244.20、27,000.10、26,434.55 毫秒。首测中位耗时下降的有密林、阶地住宅、果园步道、池畔聚落、林间营地、花市广场、溪谷栈桥。增加的有河谷、庭院、海岸、大型街区、海滨花街。“去一对范围”逐一去掉一对再重算变化率。若范围不跨零，表示这批数据的变化方向对单个样本不敏感，不能排除跨批次调度波动。

| 场景 | Classic | R108 | R109 | 变化 | 更快对数 | 去一对范围 | 复测 R108 | 复测 R109 | 复测变化 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A 河谷 | 875.70 | 1,483.45 | 1,638.75 | +10.47% | 2/8 | +9.63% 至 +11.31% | 2,042.45 | 2,053.40 | +0.54% |
| B 庭院 | 520.15 | 1,042.65 | 1,079.80 | +3.56% | 3/8 | +2.56% 至 +4.58% | 1,622.40 | 1,631.80 | +0.58% |
| C 密林 | 2,066.35 | 3,818.35 | 3,325.15 | -12.92% | 7/8 | -17.92% 至 -7.73% | 4,504.95 | 3,981.25 | -11.62% |
| D 海岸 | 587.80 | 1,064.85 | 1,082.30 | +1.64% | 4/8 | -0.74% 至 +4.07% | 1,254.30 | 1,338.65 | +6.72% |
| E 阶地住宅 | 878.40 | 2,154.90 | 2,095.00 | -2.78% | 6/8 | -3.61% 至 -1.93% | 2,136.80 | 1,936.25 | -9.39% |
| F 大型街区 | 2,613.30 | 2,351.35 | 2,577.30 | +9.61% | 2/8 | +4.52% 至 +14.76% | 2,727.50 | 2,646.60 | -2.97% |
| G 果园步道 | 1,431.70 | 2,233.55 | 2,058.40 | -7.84% | 4/8 | -8.45% 至 -7.23% | 2,178.90 | 2,221.45 | +1.95% |
| H 池畔聚落 | 718.15 | 1,431.25 | 1,366.25 | -4.54% | 6/8 | -5.73% 至 -3.35% | 1,450.55 | 1,496.50 | +3.17% |
| I 林间营地 | 904.45 | 1,753.70 | 1,659.35 | -5.38% | 7/8 | -8.33% 至 -2.16% | 2,699.00 | 2,439.35 | -9.62% |
| J 花市广场 | 821.55 | 1,570.75 | 1,556.05 | -0.94% | 5/8 | -2.87% 至 +1.03% | 2,090.45 | 2,276.40 | +8.90% |
| K 溪谷栈桥 | 1,205.40 | 1,972.30 | 1,964.45 | -0.40% | 5/8 | -2.91% 至 +2.21% | 1,879.20 | 2,058.15 | +9.52% |
| L 海滨花街 | 917.90 | 1,578.75 | 1,586.15 | +0.47% | 3/8 | -1.02% 至 +1.97% | 2,413.60 | 2,354.75 | -2.44% |

按变化率保留两位小数判断方向。全部十二景中，两次均快的有 C 密林、E 阶地住宅、I 林间营地。两次均慢的有 D 海岸、A 河谷、B 庭院。结果方向改变或至少一次持平的有 大型街区、果园步道、花市广场、海滨花街、溪谷栈桥、池畔聚落。

### 两批合并的完整档耗时

各景合并两批后，十二景中位耗时之和从 24,724.05 ms 到 24,026.70 ms，变化 -2.82%，R109 在 102/192 对中更快。每景各版均取 16 次耗时的中位数，先计算变化率再四舍五入。计时单位为毫秒。

两批中位耗时均下降的场景为密林、阶地住宅、林间营地。两批均上升的场景为河谷、庭院、海岸。其余场景的方向不稳定。

| 场景 | Classic | R108 | R109 | 变化 | 更快 |
| --- | ---: | ---: | ---: | ---: | ---: |
| A 河谷 | 1,113.9 | 1,759.5 | 1,822.1 | +3.55% | 4/16 |
| B 庭院 | 630.4 | 1,324.5 | 1,348.9 | +1.84% | 7/16 |
| C 密林 | 2,481.2 | 4,166.0 | 3,616.6 | -13.19% | 14/16 |
| D 海岸 | 639.8 | 1,100.2 | 1,116.5 | +1.48% | 8/16 |
| E 阶地住宅 | 880.2 | 2,139.9 | 2,063.2 | -3.58% | 9/16 |
| F 大型街区 | 2,627.0 | 2,619.2 | 2,646.6 | +1.04% | 6/16 |
| G 果园步道 | 1,516.1 | 2,233.5 | 2,084.0 | -6.69% | 9/16 |
| H 池畔聚落 | 823.5 | 1,441.5 | 1,421.0 | -1.42% | 10/16 |
| I 林间营地 | 1,223.9 | 2,094.0 | 1,893.3 | -9.59% | 13/16 |
| J 花市广场 | 1,075.9 | 1,740.9 | 1,977.8 | +13.61% | 7/16 |
| K 溪谷栈桥 | 1,205.4 | 1,923.6 | 1,982.3 | +3.05% | 6/16 |
| L 海滨花街 | 1,019.1 | 2,181.1 | 2,054.3 | -5.81% | 9/16 |

### 与 R32 同机交替实测

[四景历史基线对照](../../artifacts/PetitMaker-R109-history.webp)

两版均固定同一份存档、相机与时钟，晴天中景 1280 × 720。每景六对，合计 48 次。R109 相对 R32 的四景中位耗时之和变化 -13.07%，15/24 对更快。表中耗时单位为毫秒，负变化表示更快。此结论只覆盖这四个机位与本机的软件渲染。

| 场景 | R32 | R109 | 变化 | 更快 | 逐对中位变化 | 去一对范围 | 绘制次数 | 三角形 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| E 阶地住宅 | 2,217.70 | 1,814.05 | -18.20% | 5/6 | -16.09% | -18.88% 至 -17.51% | 79 / 65 | 146,597 / 95,179 |
| F 大型街区 | 3,742.15 | 2,479.05 | -33.75% | 6/6 | -32.89% | -35.31% 至 -32.14% | 279 / 157 | 2,181,441 / 327,794 |
| C 密林 | 2,808.65 | 3,278.65 | +16.73% | 0/6 | +18.72% | +13.80% 至 +19.72% | 64 / 52 | 444,483 / 321,679 |
| D 海岸 | 1,476.30 | 1,333.80 | -9.65% | 4/6 | -7.36% | -12.68% 至 -6.59% | 45 / 36 | 84,600 / 48,933 |

绘制次数与三角形各按 R32 / R109 排列。R32 海岸使用替代苔石模型，R109 保留存档原模型。另三景两端的替换记录均为空。旧版没有 remodel 开关，日照和天空填充参数也不同。两端地图和镜头一致，几何与受光工作量不同。所有 R109 对照帧均与正式高清中景 PNG 逐字节相同。

### 每对内的耗时变化

另外按每对中的先后顺序分开检查，降低批内运行时长漂移对判断的影响。每对先用 R109 耗时除以该对 R108 耗时，再减一并转为百分数。合并两批后按 R109 先画和后画各取八对，报告各自中位数，并列出全部十六对中位数与获胜对数。此表与十二景两版各自取中位数再相除的口径不同。两组同向也无法排除系统负载波动。

| 场景 | R109 先画 | R109 后画 | 十六对中位变化 | 更快对数 |
| --- | --- | --- | --- | --- |
| A 河谷 | +4.35% | +1.25% | +4.20% | 4/16 |
| B 庭院 | +6.01% | -2.65% | +2.42% | 7/16 |
| C 密林 | -8.47% | -6.88% | -6.88% | 14/16 |
| D 海岸 | -3.83% | +3.85% | -0.08% | 8/16 |
| E 阶地住宅 | -15.52% | +3.25% | -1.99% | 9/16 |
| F 大型街区 | +2.02% | +3.81% | +2.77% | 6/16 |
| G 果园步道 | -4.40% | +0.33% | -1.73% | 9/16 |
| H 池畔聚落 | -1.36% | -0.60% | -0.60% | 10/16 |
| I 林间营地 | -2.11% | -3.46% | -2.83% | 13/16 |
| J 花市广场 | +6.56% | -2.46% | +4.39% | 7/16 |
| K 溪谷栈桥 | +5.41% | +0.71% | +2.44% | 6/16 |
| L 海滨花街 | -3.37% | +1.20% | -0.25% | 9/16 |

### 分解首测的平均时间

提交阶段可能因驱动阻塞而延长，不能当成纯 JavaScript 耗时。时间单位均为毫秒。

| 场景 | R108 提交 | R109 提交 | R108 等待读回 | R109 等待读回 |
| --- | --- | --- | --- | --- |
| 河谷 | 12.19 | 9.35 | 1,673.55 | 1,708.23 |
| 庭院 | 4.19 | 4.41 | 1,062.83 | 1,106.23 |
| 密林 | 9.39 | 11.88 | 3,989.89 | 3,462.09 |
| 海岸 | 3.39 | 6.41 | 1,078.03 | 1,082.62 |
| 阶地住宅 | 12.26 | 12.11 | 2,194.43 | 2,119.86 |
| 大型街区 | 13.05 | 16.81 | 2,472.44 | 2,638.97 |
| 果园步道 | 6.91 | 5.28 | 2,228.79 | 2,204.91 |
| 池畔聚落 | 7.51 | 5.54 | 1,428.75 | 1,371.00 |
| 林间营地 | 8.38 | 7.22 | 1,789.96 | 1,703.04 |
| 花市广场 | 6.25 | 6.88 | 1,606.23 | 1,619.56 |
| 溪谷栈桥 | 10.62 | 9.60 | 2,008.51 | 1,977.55 |
| 海滨花街 | 4.45 | 5.15 | 1,627.50 | 1,695.07 |

### R109 尾部时间和资源

每组只有八次采样，最近秩的 P95 和 P99 均为该组最大值。吞吐为 1000 除以同步读回的平均毫秒数。加载和切换为单次观察，未隔离初次着色器编译。资源列为 Three.js 计数，不代表显存字节。未在真实显卡、手机或频繁编辑过程中测试。

| 场景 | 均值 ms | P95/P99 ms | 读回帧/秒 | 绘制调用 | 三角形 | 几何体 | 纹理 | 加载 ms | 切换 ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 1,717.58 | 2,137.70 | 0.58 | 71 | 126011 | 160 | 13 | 11814 | 296 |
| 庭院 | 1,110.64 | 1,302.70 | 0.90 | 55 | 72381 | 164 | 12 | 18553 | 9 |
| 密林 | 3,473.96 | 5,393.30 | 0.29 | 52 | 321679 | 161 | 12 | 29136 | 10 |
| 海岸 | 1,089.04 | 1,157.30 | 0.92 | 36 | 48933 | 126 | 11 | 8280 | 47 |
| 阶地住宅 | 2,131.97 | 2,534.90 | 0.47 | 65 | 95179 | 146 | 10 | 15183 | 34 |
| 大型街区 | 2,655.79 | 3,187.30 | 0.38 | 157 | 327794 | 371 | 15 | 49252 | 24 |
| 果园步道 | 2,210.19 | 3,275.10 | 0.45 | 54 | 139425 | 136 | 12 | 18752 | 36 |
| 池畔聚落 | 1,376.54 | 1,480.90 | 0.73 | 69 | 98186 | 153 | 12 | 15172 | 17 |
| 林间营地 | 1,710.26 | 2,070.70 | 0.58 | 80 | 119210 | 160 | 12 | 17700 | 18 |
| 花市广场 | 1,626.44 | 2,031.30 | 0.61 | 67 | 125445 | 147 | 12 | 14579 | 30 |
| 溪谷栈桥 | 1,987.15 | 2,257.50 | 0.50 | 82 | 147987 | 192 | 12 | 17632 | 18 |
| 海滨花街 | 1,700.22 | 2,184.90 | 0.59 | 49 | 100288 | 169 | 12 | 28454 | 17 |

## 六、工程验证与复现

固定帧与计时使用下列提交。拍摄脚本从编辑器工作树读取提交号。验证和归档脚本使用 b73fa83f502f09448c14eb0b9f31124dbca636d0。多智能体并行开展单项试验、证据整理和独立评审。另用本轮脚本复算 R108，结果 JSON 与已发布版本逐字节一致。增量包的基底与跨版本往返测试通过，十种异常输入均被拒绝。

| 用途 | 提交 |
| --- | --- |
| R51 Classic | e2a582f64681765fe6d34721b9de4ef37b0a43ae |
| R95 步行参考脚本 | bf787bf4d88289d8a371f60094aa9524104a827f |
| R32 历史对照 | c01fcff4de2ded228a35bcd7c82b1e838f383f8e |
| R108 对照 | 9b3354f1dc591529d66533a8aba81e6c5f780631 |
| R108 评审脚本 | 63d60227baef4709b9cb92e917288a406c3fe946 |
| 树内近面先画试验 | 6d6c4b7a6c47b1a16bad6e4cdc5fe974f3c2d985 |
| 叶簇调光试验二 | d96bc5b7434b94443e9fdabcdd68004b47dfadcb |
| 树冠背光试验一 | 6f9e6bcd168e32f163c9edd98ce60c9f65682571 |
| R109 渲染版本 | da8c8e9e24cb6c74e9777b4667f61f8cc3d22438 |

76 个测试文件中 520 项通过。类型检查、改动的 src 文件 ESLint 和生产构建通过。构建仍提示部分压缩后代码块超过 500 kB。评审页在 1350 × 880 和 375 × 770 两种视口下各验证 36 个机位、24 组滑动对比。同步转镜为 1920 × 1080，共 54 秒、216 帧。生产界面检查覆盖 22 个预设，按 Classic、HQ、Ultra、Classic 的顺序切换，四次都检查正面细节、步行入口和街景退出恢复。编辑器中的庭院和果园分别前进约 1.2 格和 1.2 格，退出相机误差为零。另有 25 种异常注入全部被拒绝，包括改动树种原顶点、种植矩阵、遮光表尺寸、像素、采样方式、片元程序和额外绑定。

### 恢复证据与复算

将 [R92 基底](../../artifacts/PetitMaker-R92-data.zip)、[R93 增量](../../artifacts/PetitMaker-R93-delta.zip)、[R94 增量](../../artifacts/PetitMaker-R94-delta.zip)、[R95 增量](../../artifacts/PetitMaker-R95-delta.zip)、[R96 增量](../../artifacts/PetitMaker-R96-delta.zip)、[R97 增量](../../artifacts/PetitMaker-R97-delta.zip)、[R98 增量](../../artifacts/PetitMaker-R98-delta.zip)、[R99 增量](../../artifacts/PetitMaker-R99-delta.zip)、[R100 增量](../../artifacts/PetitMaker-R100-delta.zip)、[R101 增量](../../artifacts/PetitMaker-R101-delta.zip)、[R102 增量](../../artifacts/PetitMaker-R102-delta.zip)、[R103 增量](../../artifacts/PetitMaker-R103-delta.zip)、[R104 增量](../../artifacts/PetitMaker-R104-delta.zip)、[R105 增量](../../artifacts/PetitMaker-R105-delta.zip)、[R106 增量](../../artifacts/PetitMaker-R106-delta.zip)、[R107 增量](../../artifacts/PetitMaker-R107-delta.zip)、[R108 增量](../../artifacts/PetitMaker-R108-delta.zip)、[R109 增量](../../artifacts/PetitMaker-R109-delta.zip) 和[结果 JSON](../../artifacts/PetitMaker-R109-results.json)放入仓库的 artifacts 目录。以下 Bash 代码段在同一个 shell 中按顺序执行，从包含本报告的仓库根目录开始。使用 Python 3、Node 24、FFmpeg、ffprobe、项目依赖和支持硬链接的临时目录。复算只依赖归档和脚本，无需启动编辑器或重新评分。

归档有 827 个路径、613 份不同内容，其中 298 份复用旧包。复算结果与原 JSON 逐字节一致。重新生成 12 张图板及盲评材料，核对 24 段转镜摘要、四张步行图板和原尺寸补充观察的 24 张输入图片。附加的三个机位各含两版 Classic 和高清原图及相机记录。P7 和 P10 的原尺寸参考另存在 lens/refs 目录中，供附加图板复算。

~~~bash
set -eu
repo=$PWD
s="$repo/scripts/rendering"
a="$repo/artifacts"
base="$a/PetitMaker-R92-data.zip"
delta="$a/PetitMaker-R109-delta.zip"
previous=()
for n in {93..108}; do
  previous+=(--previous "$a/PetitMaker-R$n-delta.zip")
done
work=$(mktemp -d)
evidence="$work/evidence"
export REVIEW_ROOT="$evidence" SCENES="$evidence/twelve"
python3 "$s/check-review-delta.py"
python3 "$s/review-delta.py" verify "$base" "$delta" "${previous[@]}"
python3 "$s/review-delta.py" restore "$base" "$delta" "$evidence" "${previous[@]}"
node "$s/challenge-originals.mjs" "$evidence" 109
node "$s/verify-round109.mjs" "$evidence" >"$work/recompute.json"
cmp "$work/recompute.json" "$a/PetitMaker-R109-results.json"
for k in B G G-wide; do
  node "$s/lens102/check-pair.mjs" "$evidence/lens/"{108,109}"-$k-"{classic,hq}
  node "$s/lens102/board.mjs" "$k" 108 109 "$evidence/lens" "$evidence/lens/refs" "$work/$k.webp"
done
node "$s/verify-history102.mjs" "$evidence" "da8c8e9e24cb6c74e9777b4667f61f8cc3d22438" EFCD 109 >"$work/history.json"
python3 -B - "$work" <<'PYDATA'
import json, sys
from pathlib import Path
folder = Path(sys.argv[1])
result = json.loads((folder / "recompute.json").read_text())
assert result["history"] == json.loads((folder / "history.json").read_text())
PYDATA
mkdir "$work/artifacts"
(cd "$work" && node "$s/audit-lighting90.mjs" 109)
~~~

庭院和果园的附加观察窗的统计另外使用 NumPy 和 Pillow。以下命令仅在临时目录中链接归档内的全尺寸玩家参考。

~~~bash
mkdir -p "$work/stats/artifacts"
ln -s "$evidence/lens/refs" "$work/stats/artifacts/visual-regression"
OPENBLAS_NUM_THREADS=1 python3 -B "$s/lens102/lens_stats.py" "$work/stats" "$evidence/lens" 108 109 >"$work/play.json"
~~~

### 重建图板、盲评材料、视频与交互页

在新目录中重建，保留最初的证据。参考列使用归档的 640 × 360 单格。盲评图板的字节摘要依赖字体与图像库，本轮使用 Noto Sans CJK SC。视频需要 ffmpeg 和 ffprobe，交互检查需要 Playwright 与 Chromium。交互页支持四图、两种滑动对照、像素差定位和同步放大。

~~~bash
set -eu
rebuilt="$work/rebuilt"
mkdir "$rebuilt"
for name in audit51 audit108 audit109 audit-pairs109 audit-pairs109-reverse history109 players extra-refs ratings twelve lens; do
  ln -s "$evidence/$name" "$rebuilt/$name"
done
for name in order blind-hashes native-order; do
  ln -s "$evidence/$name.json" "$rebuilt/$name.json"
done
mkdir -p "$rebuilt/trials109/probes/lens"
for n in 51 108 109; do
  ln -s "$evidence/trials109/probes/lens/$n" "$rebuilt/trials109/probes/lens/$n"
done
export REVIEW_ROOT="$rebuilt"
node "$s/audit-board.mjs" 109
node "$s/leaves-board109.mjs" "$evidence" "$work/leaves.png"
cmp "$work/leaves.png" "$a/PetitMaker-R109-leaves.png"
node "$s/audit-board.mjs" 109 CDGK --close
for k in {A..L}; do
  cmp "$rebuilt/audit-board109/$k.json" "$evidence/audit-board109/$k.json"
done
CHECK_BLIND_HASHES=1 node "$s/blind-review.mjs" "$rebuilt" 109 "$work/blind" "$rebuilt/order.json"
node "$s/review95.mjs" --round=109 "$rebuilt" "$work/recompute.json" "$work/site"
node "$s/check-review95.mjs" --round=109 "$work/site/PetitMaker-R109-review.html"
node "$s/native-pairs109.mjs" "$rebuilt" "$work/native"
node "$s/lens-compare.mjs" "$evidence" 109 "$work/lens.html"
node "$s/check-lens-compare.mjs" "$work/lens.html" 109
node "$s/history-board102.mjs" "$rebuilt" "da8c8e9e24cb6c74e9777b4667f61f8cc3d22438" "$work/history.webp" 109
node "$s/audit-reel.mjs" 109 ABCDEFGHIJKL "$work/reel.mp4"
~~~

### 从归档重新整理公开证据

这一步可选。从还原目录按清单选取固定帧、原始计时、额外机位、补丁和遮光记录，再从重建图板提取玩家参考单格。ZIP 时间戳可能不同，以下核对归档成员的内容。

~~~bash
set -eu
python3 -B "$s/stage-round109.py" "$evidence" "$work/public"
node "$s/stage-reference109.mjs" "$rebuilt" "$work/public"
diff -qr "$evidence" "$work/public"
python3 "$s/review-delta.py" pack "$base" "$work/new-delta.zip" "$work/public" "${previous[@]}"
~~~

### 再次拍摄和正式计时

复拍需要两个已安装依赖的独立工作树。将绝对路径变量 prev 和 next 分别指向 9b3354f1 和 da8c8e9e。在两个终端依次运行 npm run dev -- --host 127.0.0.1 --strictPort --port 5370 和 npm run dev -- --host 127.0.0.1 --strictPort --port 5371。拍摄脚本使用包含本报告的版本。历史对照另从渲染工作树读取固定摘要的 capture.mjs。复拍会产生新的计时与评审顺序，不能与归档原件混用。计时期间停下其他渲染、构建和测试。

~~~bash
set -eu
test "$(git -C "$prev" rev-parse HEAD)" = 9b3354f1dc591529d66533a8aba81e6c5f780631
test "$(git -C "$next" rev-parse HEAD)" = da8c8e9e24cb6c74e9777b4667f61f8cc3d22438
out="$work/recapture"
mkdir -p "$out/twelve"
for name in players extra-refs audit51 audit108; do
  ln -s "$evidence/$name" "$out/$name"
done
cp "$evidence"/twelve/?.json "$out/twelve/"
cp "$s/twelve-views.json" "$out/twelve/views.json"
export REVIEW_ROOT="$out" SCENES="$out/twelve"
export PREVIOUS_URL=http://127.0.0.1:5370 EDITOR_URL=http://127.0.0.1:5371
export NODE_DISABLE_COMPILE_CACHE=1 WIDTH=1280 HEIGHT=720 QUALITY=full WARM_SMALL=1 START_POSED=1 SAMPLES=1
t="$out/trials109"
mkdir -p "$t/source" "$t/probes/weather/109" "$t/probes/lens"
ln -s "$evidence/trials109/probes/weather/108" "$t/probes/weather/108"
for n in 51 108; do
  ln -s "$evidence/trials109/probes/lens/$n" "$t/probes/lens/$n"
done
cd "$next"
git diff --exit-code HEAD -- src public
git diff --exit-code 17e7b239 HEAD -- src/assets public src/config/catalog
node "$s/audit-saves.mjs" "$out/catalog"
for k in G C D K; do
  TRAIL_RENDERER_ROOT="$next" TRAIL_SOURCE="" STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_TRAIL=1 MODES=classic,hq TRAIL_VIEW_JSON="$(node -p "JSON.stringify(require('$s/trail-views95.json')['$k'])")" node "$s/capture.mjs" "$t/probes/lens/109" "$k" trail
done
node "$s/audit-board.mjs" 109 CDGK --close
mkdir -p "$out/lens"
for k in G B G-wide; do
  for mode in hq classic; do
    ln -s "$evidence/lens/108-$k-$mode" "$out/lens/108-$k-$mode"
    MODE="$mode" node "$s/lens102/capture.mjs" "$k" "$out/lens/109-$k-$mode"
  done
  node "$s/lens102/check-pair.mjs" "$out/lens/"{108,109}"-$k-"{classic,hq}
done
STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_SETTLE=1 MODES=classic,hq CHECK_ROADS=1 CHECK_LOD=1 MOVIE_VIEW=medium VIDEO_SECONDS=2 VIDEO_FPS=4 SWEEP=8 node "$s/capture.mjs" "$out/audit109" JBEFCGDKLHIA audit
node "$s/audit-board.mjs" 109
node "$s/audit-tree-geometry.mjs" --captures="$out/audit109" >"$out/trees.json"
STRICT_CATALOG=1 STRICT_NORMALS=1 MODES=classic,hq CHECK_SOURCE=1 node "$s/capture.mjs" "$out/first" EFBGACJKDLIH medium
cp "$out/first/"?-sources.json "$t/source/"
node "$s/audit-buried-batches.mjs" "$t/source"
node "$s/audit-local-terrain.mjs" "$t/source" >"$t/source/local.json"
node "$s/audit-margin-terrain.mjs" "$t/source" >"$t/source/margin.json"
STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_SETTLE=1 MODES=night,sunset,snow,ungraded,hq node "$s/capture.mjs" "$t/probes/weather/109" J focus
node "$s/audit-market-weather.mjs" "$t/probes/weather" 109
node "$s/blind-review.mjs" "$out" 109 "$out/blinded" "$out/order.json"
node "$s/native-pairs109.mjs" "$out" "$out/native"
node "$s/check-photo-walk.mjs"
TRAIL_UI=1 TRAIL_MAP=G TRAIL_VIEW_JSON="$(node -p "JSON.stringify(require('$s/trail-views95.json').G)")" node "$s/check-photo-walk.mjs"
CHECK_SETTLE=1 CHECK_ROADS=1 PAIRS=8 node "$s/audit-pairs.mjs" 109 "$prev" AFEGIBDJLKHC
CHECK_SETTLE=1 REVERSE_CLIENTS=1 PAIRS=8 node "$s/audit-pairs.mjs" 109 "$prev" FCDG
~~~

在相同端口重新启动两端服务后，按同一换序设置测余下八景。

~~~bash
cd "$next"
CHECK_SETTLE=1 REVERSE_CLIENTS=1 PAIRS=8 node "$s/audit-pairs.mjs" 109 "$prev" AEIBJLKH
~~~

### 复拍历史对照

正式计时结束后，在 5373 端口启动 R32 的干净工作树，绝对路径记为 OLD32。R109 保持使用 5371 端口。历史复测复用上面新拍的 R109 中景做校验，运行期间暂停其他渲染和构建。

~~~bash
set -eu
test "$(git -C "$OLD32" rev-parse HEAD)" = c01fcff4de2ded228a35bcd7c82b1e838f383f8e
node "$s/history-pairs102.mjs" "$out" "$OLD32" "$next" EFCD 109
node "$s/verify-history102.mjs" "$out" "da8c8e9e24cb6c74e9777b4667f61f8cc3d22438" EFCD 109 >"$out/history.json"
~~~

### 单项试验复拍

以下脚本复拍单项试验。补丁均相对 R108 导出，试验工作树由补丁生成。分别将试验提交检出到带依赖的独立目录，把路径记为 trial。在 5374 端口为该目录单独运行 Vite，保留 5370 的对照服务。重新提交补丁后 Git 标识不同，复拍结果不要覆盖归档。试验提交仅保存在工作区，补丁随证据包提供。

~~~bash
for variant in faces tiers crown; do
  git -C "$prev" apply --check "$evidence/patches/$variant.patch"
done
~~~

先将 trial 与 5374 服务指向 faces 试验，运行以下命令。

~~~bash
(
  cd "$trial"
  export REVIEW_ROOT="$out/faces" EDITOR_URL=http://127.0.0.1:5374
  mkdir -p "$REVIEW_ROOT"
  for n in 51 108; do ln -s "$evidence/audit$n" "$REVIEW_ROOT/audit$n"; done
  ln -s check "$REVIEW_ROOT/audit109"
  STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_SETTLE=1 MODES=classic,hq MOVIE_VIEW=medium VIDEO_SECONDS=2 VIDEO_FPS=4 SWEEP=8 node "$s/capture.mjs" "$REVIEW_ROOT/check" C audit
  for view in medium player; do cmp "$REVIEW_ROOT/check/C-$view-classic.png" "$evidence/audit108/C-$view-classic.png"; done
  CHECK_SETTLE=1 PAIRS=8 node "$s/audit-pairs.mjs" 109 "$prev" C
  CHECK_SETTLE=1 REVERSE_CLIENTS=1 PAIRS=8 node "$s/audit-pairs.mjs" 109 "$prev" C
)
~~~

分别将 trial 和 5374 服务指向 crown 和 tiers 试验。把 variant 设为相应补丁名，分别运行以下命令。两项试验均完成后即可从 out 重建树冠图板。

~~~bash
(
  cd "$trial"
  export EDITOR_URL=http://127.0.0.1:5374 STRICT_NORMALS=1 STRICT_CATALOG=1 MODES=hq CHECK_SETTLE=1
  dir="$out/$variant"
  if test "$variant" = crown; then dir="$out/trial"; fi
  node "$s/capture.mjs" "$dir" J focus
  node "$s/capture.mjs" "$dir" CG medium
  node "$s/capture.mjs" "$dir" C player
  node "$s/capture.mjs" "$dir" H focus
)
~~~

另在干净的 R109 渲染工作树运行测试和生产构建。界面检查需要将生产构建通过 Vite preview 运行在 127.0.0.1 的 5187 端口，检查脚本从包含本报告的工作树读取。

~~~bash
cd "$next"
npm run test:run -- --fsModuleCache=false --maxWorkers=1 --testTimeout=180000 --hookTimeout=180000 src/__tests__/view/map3d src/__tests__/spec/interface/{one-view.test.tsx,scene-views.test.ts,scene-chrome.test.tsx}
node_modules/.bin/tsc -p src/__tests__/tsconfig.json
git diff --name-only -z f0fd8087 HEAD -- 'src/*.ts' 'src/*.tsx' | xargs -0 node_modules/.bin/eslint
npm run build
~~~

另开终端，在 next 工作树运行 npm run preview -- --host 127.0.0.1 --port 5187 --strictPort。回到原 shell 后执行以下检查。

~~~bash
cd "$next"
PROD_ROUND=109 node "$s/check-street-production.mjs"
cd "$repo"
~~~

本轮图板、视频、交互页、构建差分、结果和增量证据保存在工作区。完整网页 ZIP 通过临时卷提供，可从 [R92 构建基底](../../artifacts/PetitMaker-R92-web.zip) 和 [R109 构建差分](../../artifacts/PetitMaker-R109-web.zip.zst) 恢复，校验值见下表。本轮通过硬链接复用了 408 个相同静态资源和 211 个相同的临时采集文件。本轮为腾出构建空间，已将 63 个 TensorFlow 依赖的调试映射压入工作区临时目录。运行代码未改，调试器在恢复前无法跳转到这些依赖的原源码。从仓库根目录预留 200 MiB 后可运行 `python3 -B /workspace/scratch/r109/vendor-maps.py restore fa9e5bfa9a747db578aff5367d9b246fd9edca5548edf71f9d8ba42f1b9ce2ee` 恢复。旧的临时重放副本、诊断差分和内部图板已按内容核验后回收，恢复方法记录在工作区 /workspace/scratch/r109。保留发布包和正式图板。临时卷在环境回收后可能丢失。

~~~bash
set -eu
cd "$repo"
zstd -d --long=28 --patch-from=artifacts/PetitMaker-R92-web.zip artifacts/PetitMaker-R109-web.zip.zst -o "$work/PetitMaker-R109-web.zip"
sha256sum "$work/PetitMaker-R109-web.zip"
~~~

## 七、交付文件

| 文件 | MiB | SHA-256 |
| --- | --- | --- |
| PetitMaker-R109-B.webp | 0.68 | `92a0a6f4937331eef31ebd43a6a3be4eed3a50f2741ccf47fddf697ca3848b87` |
| PetitMaker-R109-G-wide.webp | 0.51 | `2f6a96a3042b5e0f1987de100d89f25eb602ea9d27899be34f0d6af6cdd78fbd` |
| PetitMaker-R109-G.webp | 0.46 | `c59a05987da9b61816497d4079a5d7177381aedf0cf18d7c965727d5bc6786bc` |
| PetitMaker-R109-delta.zip | 43.02 | `101424aaeb3c295abeea0f8df5f117c229b4f95fd537b920a4caa14db5ee3313` |
| PetitMaker-R109-history.webp | 1.50 | `91a0e1218c910f77d2681015b3f689ca5b47f32a9d6e50535964a8031ad0796c` |
| PetitMaker-R109-leaves.png | 1.69 | `bfe583b84fb4fdfae4586fea223ccdf710c84cca318174d60c0e51ac30dba408` |
| PetitMaker-R109-lens.html | 6.66 | `9a2a07dd6d486884667acbbf54b3eb56f0c79e0623f0ec7a03530fa4433dab83` |
| PetitMaker-R109-lighting.png | 1.36 | `da382ae5b581bcf24211b33449058fb1f6438eea7a8b70e198567d0e7d13442c` |
| PetitMaker-R109-reel.mp4 | 20.51 | `1ff43defe91a48001fbcf093e99d90cdd251b4e34371817721c61f86ed43f43a` |
| PetitMaker-R109-results.json | 0.31 | `66fdfd8bdf21f06f568d2aadb71b4392cfc827829ab0e7ec8c52bb29f34503fc` |
| PetitMaker-R109-review.html | 15.67 | `bf7306a17e9c40c944d3b94799ffe75b790cfec76c297459b1770b360b1036c3` |
| PetitMaker-R109-web.zip | 113.42 | `b39bed33c7d4e74c57f69b812a5ed58155367fc6ea4b6d6f0957b242f0670bfb` |
| PetitMaker-R109-web.zip.zst | 2.32 | `534fb6aa4de86106fd0f73a3980b2cabda52fec34e93ea3dfc7d9b05d3b880b8` |

## 后续验证

下一轮把树木整株受光和远岛距离分开试验。前者利用现有日照、树冠高度及投影，检查密林漏光、树根接地和果园林下的明暗。后者按相机到现有岛礁的实际距离控制日间雾色，在海岸步行与海滨花街中景观察前后遮挡。两项均需核对花市铺装和原资产，并用独立盲评与换序计时决定是否保留。密林继续与 R32 同机位复测。

性能先在花市增加两次相同代码的交替对照，量化浏览器顺序和机器负载的影响。再对比候选开关，重点核对未进入排序分支的场景。大型街区和栈桥要区分可见实例数、图元重叠与树种批次，避免把密林的收益套到所有树木批次。
