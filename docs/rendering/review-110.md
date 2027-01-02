# R110　林下光照、岛礁层次与花市性能

独立盲评中，R109 均分 64.62，R110 均分 64.62。0 景上升，0 景下降，12 景同分。最高为溪谷栈桥 68.66，最低为果园步道 59.78。0/12 达到 95 分。完整档首轮十二景的中位耗时之和变化 +0.59%，96 对中有 41 对更快。换序复测十二景变化 +1.96%，96 对中有 34 对更快。

各景合并两批后，十二景中位耗时之和从 17,557.20 ms 到 17,722.15 ms，变化 +0.94%，R110 在 75/192 对中更快。

本轮保留图鉴原模型、贴图与材质引用，调整日间整树明暗与岛礁远近层次。没有新增资产替换。花市近景在完整档有 77,283 个像素变化。门口、柜台、招牌、花园、道路交叉口及接缝检查区保持原样。请结合下文的覆盖范围理解，检查区通过不代表整幅图与 Classic 像素相同。

[交互评审页](../../artifacts/PetitMaker-R110-review.html) · [转镜对照](../../artifacts/PetitMaker-R110-reel.mp4) · [局部差异图](../../artifacts/PetitMaker-R110-lighting.png) · [实测数据](../../artifacts/PetitMaker-R110-results.json) · [构建差分](../../artifacts/PetitMaker-R110-web.zip.zst)

## 一、十二景独立复评

四列依次为其他存档的玩家实机、R51 Classic、R109 高清、R110 高清。后三列固定同一存档、相机与时钟，渲染尺寸 1280 × 720。A 至 D 每景两机位，其余每景三机位，共 32 组。玩家图用来判断空间尺度、配色和质感，无法做逐像素配准。

正式评审材料将两版静图和对应转镜逐景随机分配到 X、Y 列，图板固定保留实机和原版两列。每景一张图板，每格 640 × 360，转镜每版两秒，每秒四帧，合计 24 段、192 帧。评审前未提供版本对应关系与历史分数。保留所有分项与文字理由。两版在本轮重评，不能与上一轮不同评审直接相减。四处沿用的步行视角单独列示，不纳入固定场景评分。

| 机位对照 | R109 | R110 | 分差 | R110 匿名列 | 评审首项建议 |
| --- | --- | --- | --- | --- | --- |
| [A 河谷](../../artifacts/visual-regression/audit-board110/A.webp) | 68.61 | 68.61 | +0.00 | X | 丰富桥下遮光与圆木端面，打散瀑布白边并增加水流汇入河道后的扰动。 |
| [B 庭院](../../artifacts/visual-regression/audit-board110/B.webp) | 60.36 | 60.36 | +0.00 | X | 柔化石路切边与深色树影，在入口台阶增加接触阴影和石材层次。 |
| [C 密林](../../artifacts/visual-regression/audit-board110/C.webp) | 61.06 | 61.06 | +0.00 | Y | 先改黄树的整圈分层，给树冠边缘增加分散叶片、开口与透光。 |
| [D 海岸](../../artifacts/visual-regression/audit-board110/D.webp) | 65.32 | 65.32 | +0.00 | Y | 丰富浅滩水底亮纹与湿沙反射，给码头补上厚度、木板接缝和边柱细节。 |
| [E 阶地住宅](../../artifacts/visual-regression/audit-board110/E.webp) | 64.46 | 64.46 | +0.00 | X | 让阶地草沿更柔软，削弱岸边暗线和屋瓦上重复的亮斑。 |
| [F 大型街区](../../artifacts/visual-regression/audit-board110/F.webp) | 65.02 | 65.02 | +0.00 | Y | 拆分扁平树冠并增加树根起伏，弱化土路直边和渠边深线。 |
| [G 果园步道](../../artifacts/visual-regression/audit-board110/G.webp) | 59.78 | 59.78 | +0.00 | X | 给果树增加分叉、根部起伏和伸出树冠的叶梢，让果柄自然接入树枝。 |
| [H 池畔聚落](../../artifacts/visual-regression/audit-board110/H.webp) | 66.77 | 66.77 | +0.00 | Y | 柔化落水边角，让白沫向池面扩散，丰富近看花树的枝叶和花瓣轮廓。 |
| [I 林间营地](../../artifacts/visual-regression/audit-board110/I.webp) | 65.83 | 65.83 | +0.00 | Y | 改进篝火焰形和火光起伏，给土路增加碎边和踩踏色差，丰富松枝下缘。 |
| [J 花市广场](../../artifacts/visual-regression/audit-board110/J.webp) | 63.94 | 63.94 | +0.00 | X | 打散草与石路的直线交界，细化近景花树的花瓣和叶缘。 |
| [K 溪谷栈桥](../../artifacts/visual-regression/audit-board110/K.webp) | 68.66 | 68.66 | +0.00 | X | 柔化溪岸折角，打散瀑布等间距水丝，增加落水处扩散的泡沫。 |
| [L 海滨花街](../../artifacts/visual-regression/audit-board110/L.webp) | 65.66 | 65.66 | +0.00 | Y | 补全路边卵石轮廓，分散花树冠缘，增强摊台、棚布和码头的材质细节。 |

按九项指标加权，单项满分 10 分。每列分别排除不可见项，再以可见项的加权平均乘以 10，四舍五入到百分制小数点后两位。下表仅在两版均可见的场景内取分项平均。Classic 作为原始资产和构图基线，未参加匿名版本评分。

| 指标 | 权重 | 可见景数 | R109 | R110 |
| --- | --- | --- | --- | --- |
| 地形与草皮 | 15% | 12 | 6.47 | 6.47 |
| 植被与树木 | 20% | 12 | 6.06 | 6.06 |
| 水体与瀑布 | 15% | 12 | 6.35 | 6.35 |
| 建筑与物体 | 15% | 11 | 6.55 | 6.55 |
| 光照与阴影 | 15% | 12 | 6.83 | 6.83 |
| 色彩与材质 | 8% | 12 | 6.47 | 6.47 |
| 相机与空间 | 5% | 12 | 7.08 | 7.08 |
| 环境氛围 | 4% | 12 | 6.74 | 6.74 |
| 动态表现 | 3% | 12 | 6.24 | 6.24 |

缩小到图板尺寸并结合转镜后，评审在十二景中都未发现稳定的质量优势。原尺寸复查的结论更具体。密林近景、池畔近景和栈桥近景偏好 R110，栈桥步行视角偏好 R109，另四组平手。栈桥近景的树干更有体积感，走到桥上看时左侧黄叶下层却偏暗绿，暖色叶纹与后方松树混在了一起。海岸步行视角在单项试验中偏好新岛色，合并复查时平手，证据不足以说明海岸整景改善。

## 二、沿用四处步行机位

从 3D 自由视角将画心对准路面、桥面或近岸水面，从“标定”选择“从这里逛”。R110 使用与 R109 相同的[起始视角](../../scripts/rendering/trail-views95.json)，独立选择落脚点。对照使用 R109 已归档的实拍，另保留 R51 在同一落脚点回放的原版照片。

逐项核对三版的投影和视图矩阵、存档物件数、镜头方向、时钟及落脚方案。眼高为站立面上方 1.3 格。R110 的两种模式共八次退出相机记录均还原，两版 Classic 在四处机位与 R51 的 PNG 逐字节相同。下表记录 R110 的三次选点查询，单位为毫秒，可能包含首次碰撞索引构建，不含绘制。像素差取 R109 和 R110 高清画面。

| 步行机位 | 眼位 x、y、z | 俯角 | Classic 三次 | 高清三次 | 变化像素 | 最大通道差 |
| --- | --- | --- | --- | --- | --- | --- |
| [C 密林](../../artifacts/visual-regression/audit-board110/C-trail.webp) | -23.24 / 1.38 / -19.72 | 6.40° | 71.30 / 4.20 / 2.40 | 4.80 / 2.00 / 1.70 | 501,324 | 49 |
| [D 海岸](../../artifacts/visual-regression/audit-board110/D-trail.webp) | -14.82 / 1.38 / 56.37 | 3.42° | 31.90 / 1.90 / 1.00 | 1.60 / 1.00 / 1.00 | 70,781 | 12 |
| [G 果园步道](../../artifacts/visual-regression/audit-board110/G-trail.webp) | -25.70 / 1.38 / -22.45 | 6.40° | 76.60 / 2.80 / 2.10 | 4.90 / 0.70 / 0.70 | 355,426 | 45 |
| [K 溪谷栈桥](../../artifacts/visual-regression/audit-board110/K-trail.webp) | -21.28 / 1.38 / -23.00 | 0.74° | 22.00 / 1.80 / 2.30 | 8.20 / 3.80 / 1.60 | 235,403 | 40 |

### 原尺寸补充观察

另一位独立评审查看八组原尺寸静帧。沿用阶地住宅、池畔聚落、溪谷栈桥近景，河谷中景，密林玩家构图，海岸与溪谷栈桥步行镜头。另保留庭院玩家构图，观察门前台阶和路口。八处均与 R109 的补充观察机位一致。每组含一张玩家参考和两版各自的高清画面。评审前分别打乱两版的顺序。这项观察只用于判断局部水体、光照与空间层次，不重算正式成绩。

| 机位 | X / Y | 偏好 | 理由 | 主要问题 |
| --- | --- | --- | --- | --- |
| 阶地住宅近景 | R109 / R110 | 持平 | 屋顶、路灯投影和右侧水面的观感很接近。 | 台地侧面的草边呈规则尖齿，远处草丛像浮在浅绿色底上。 |
| 河谷中景 | R110 / R109 | 持平 | 远景树冠略有明暗变化，整片树林和水道的层次没有明显优劣。 | 三段瀑布的白色水花过于相似，远岸轮廓发虚。 |
| 池畔聚落近景 | R109 / R110 | R110 | 左侧花冠下缘的冷紫色衬出上层粉色花瓣，右边树干也有更清楚的明暗转折。 | 瀑布的竖向水纹偏糊，与池面锐利的亮纹衔接生硬。 |
| 溪谷栈桥近景 | R109 / R110 | R110 | 左上林下的树干暗下来后更符合周围树荫，右侧松树根部也更有厚度。 | 上游水面像一整块浅色玻璃，前景桥板的亮暗条纹重复明显。 |
| 庭院玩家构图 | R109 / R110 | 持平 | 房子两侧树木的暗部略有变化，门廊、屋瓦和石路的质感看不出明显差距。 | 卵石路接缝处有明显直切边，路面石块近看偏糊。 |
| 密林玩家构图 | R109 / R110 | R110 | 中间和右上果树的顶面更亮，和下层暗叶分得开，树冠重叠处更容易看清。 | 黄树冠像一层层圆盘，轮廓重复，部分果实棱角突出。 |
| 海岸步行 | R110 / R109 | 持平 | 远山的颜色略有差别，海面、沙地和近处岩石的观感几乎一致。 | 水边白线缺少碎浪细节，远山的尖角和直边很显眼。 |
| 溪谷栈桥步行 | R109 / R110 | R109 | 左侧金黄树冠的下层仍能看出暖色叶纹，Y 的下层偏暗绿，和后方松树有些混在一起。 | 近景木栏表面过于光滑，桥板的平行条纹很抢眼。 |

## 三、原始材质与存档

图鉴及原资产对照 17e7b239 与 R51。十二份公开测试存档有 170 种条目、7,224 个放置项，其中有 3,908 个道路格、3,316 个模型实例。核对加载、Classic、高清、恢复 Classic 的记录，规范化临时 UUID 后保留引用关系。未将私人蓝图纳入公开测试证据。

核对 325 组模型、56 组树木数据、169 组受光绑定和 15 批道路，包含材质和纹理引用、模型顶点及法线、涂装、道路 UV、物件摆放和恢复状态。R109 与 R110 各 32 张固定机位 Classic 合计 64 张与 R51 的 PNG 字节一致。复算还校验 R51 的原始像素、相机和旧版资产绑定的固定摘要，避免两版一起改动仍被判为一致。

[水面属性](../../scripts/rendering/verify-wake-streams107.mjs)沿用 R109 的独立重建摘要。两版高清逐景核对归一化单字节波纹流、分块清单、顶点几何与流向。十二份结果与本轮重新复算的 R109 水面摘要一致。树冠排序只作用于绘制提交，在结束或抛错时恢复原始顺序。隐藏的相机图层不参与近远判断。

逐格核对 283,920 格地形，14 批地表被完全遮盖，3 批为大型街区的底层补面。每个存档按原版和高清两组进行核对，24 组地块检查各拒绝两项异常。下表中的高清变化像素是逐景所有正式机位的总数。它反映画面差异，资产身份由上述记录和原始摘要单独检查。

| 场景 | 物件组 | 树木流 | 受光绑定 | 道路批次 | 高清变化像素 | 最大差值 |
| --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 15 | 5 | 9 | 1 | 355,958 | 47 |
| 庭院 | 15 | 3 | 10 | 1 | 146,448 | 39 |
| 密林 | 12 | 5 | 9 | 1 | 1,068,079 | 48 |
| 海岸 | 8 | 1 | 5 | 0 | 220,908 | 36 |
| 阶地住宅 | 16 | 0 | 13 | 1 | 0 | 0 |
| 大型街区 | 151 | 12 | 37 | 5 | 421,152 | 47 |
| 果园步道 | 15 | 6 | 11 | 1 | 1,639,223 | 47 |
| 池畔聚落 | 16 | 5 | 12 | 1 | 401,832 | 39 |
| 林间营地 | 16 | 3 | 12 | 1 | 956,447 | 47 |
| 花市广场 | 25 | 5 | 21 | 1 | 192,079 | 39 |
| 溪谷栈桥 | 16 | 5 | 13 | 1 | 509,648 | 48 |
| 海滨花街 | 20 | 6 | 17 | 1 | 511,294 | 43 |

### J 花市广场

三个机位各三个铺装检查框合计 99,274 个像素，R110 高清与 R109 高清相差 0 个。近景另取门面、柜台、招牌、花坛、横路和路口六框，每种模式检查 131,309 个位置。两套区域有重叠，不能直接相加。各框均检查零差异，整帧变化点单列。

| 模式 | 全帧变化点 | 门面 | 柜台 | 招牌 | 花坛 | 横路 | 路口 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| night | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| sunset | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| snow | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ungraded | 77419 | 0 | 0 | 0 | 0 | 0 | 0 |
| hq | 77283 | 0 | 0 | 0 | 0 | 0 | 0 |

## 四、附加视角与受光试验

### 庭院与果园的 Play 视角

[原尺寸滑动对比](../../artifacts/PetitMaker-R110-lens.html) · [庭院门廊](../../artifacts/PetitMaker-R110-B.webp) · [果园人物尺度](../../artifacts/PetitMaker-R110-G.webp) · [果园双树间距](../../artifacts/PetitMaker-R110-G-wide.webp)

三张附加图板使用玩家参考原图和两版各自进入 Play 后的实拍，分别校验同一机位的相机矩阵与存档摘要。本轮三处的两版 Classic 图像逐字节相同，合并展示。高清对照分别保留两版原图。附加机位不参与盲评。

### 树冠和岛礁分开验证

[两项试验的原尺寸局部对照](../../artifacts/PetitMaker-R110-sun.png)从同一坐标各取 400 × 240 像素，依次展示 R109、只改一项的试验和 R110 合并结果。共验证 18 格、1,728,000 像素。树木把整株相对高度、向阳方向和阴影后的直射光用于区分受光叶层与背阴下层。远岛在日间按相机空间距离调节雾色与岛坡的对比，保留原深度与透明度。两项均在现有着色器中完成。

每项单独评六个机位。树木试验在密林中景及近景、果园、营地和池畔获选，花市近景平手。合并结果有四个机位与树木单项逐像素相同，果园有 1 点、营地有 15 点差异，最大单通道差均为 1。岛礁试验只在海岸步行机位胜出，另外五组平手，含两组远岛不可见的对照。海岸步行机位合并版与单项逐像素一致。树木试验和岛礁试验的偏好票不计入十二景总分。

| 试验 | 机位 | 单项相对 R109 变化点 | 合并相对 R109 变化点 | 合并相对单项变化点 | 匿名结果 |
| --- | --- | --- | --- | --- | --- |
| 树木 | C-medium | 480794 | 480794 | 0 | 单项 |
| 树木 | C-player | 587285 | 587285 | 0 | 单项 |
| 树木 | G-medium | 494691 | 494692 | 1 | 单项 |
| 树木 | I-medium | 267854 | 267869 | 15 | 单项 |
| 树木 | J-focus | 77283 | 77283 | 0 | 平手 |
| 树木 | H-focus | 130722 | 130722 | 0 | 单项 |
| 岛礁 | D-medium | 48842 | 131186 | 82344 | 平手 |
| 岛礁 | D-player | 0 | 89722 | 89722 | 平手 |
| 岛礁 | L-medium | 35962 | 229161 | 193199 | 平手 |
| 岛礁 | L-side | 0 | 121432 | 121432 | 平手 |
| 岛礁 | D-trail95-trail | 70781 | 70781 | 0 | 单项 |
| 岛礁 | J-medium | 31 | 46813 | 46782 | 平手 |

### 同机位的整帧绘制量

从证据包 audit109 和 audit110 的逐帧记录中，对比 32 个高清机位的绘制调用、三角形、几何体和纹理数量。四项均相同的有 32 个机位，存在变化的有 0 个机位。整帧还包括地面和建筑。资源计数不能证明原资产身份，因此另行检查绑定。

### 树木间遮光

[遮光表校验](../../scripts/rendering/verify-grove97.mjs)逐一核对原模型顶点、变换摘要、采样器、绑定对象和已链接的着色器。通过独立的邻树配对算法复算每个字节，并校验 R92 保留的资产摘要。共 11 张表，1,096,128 字节，2,567 个方向通道非零。树木顶点共有 21 处绑定。

### 局部变化

下表沿用既有七个 400 × 200 像素观察窗，及[机位清单](../../scripts/rendering/details104.mjs)中的庭院玩家构图的门前石路和路口，左上角坐标为 (456, 286)。八处窗口均沿用 R109 机位与坐标。果园近景和花市侧景继续用于局部观察。明度按 RGB 三通道乘以 0.2126、0.7152、0.0722 求和。离线页的差异图从无损 PNG 取每 2 × 2 区域的最大通道差，WebP 只用作查看。

| 机位 | 变化点 | 通道差至少 8 | 最大通道差 | 明度均值变化 |
| --- | --- | --- | --- | --- |
| B-player | 0 | 0 | 0 | +0.000 |
| E-focus | 0 | 0 | 0 | +0.000 |
| A-medium | 29508 | 16715 | 40 | +0.616 |
| H-focus | 0 | 0 | 0 | +0.000 |
| K-focus | 0 | 0 | 0 | +0.000 |
| G-focus | 60164 | 39666 | 29 | +4.961 |
| C-player | 62312 | 35195 | 42 | +3.089 |
| J-side | 0 | 0 | 0 | +0.000 |

### 同机位画面统计

逐帧从无损 PNG 计算，结果 JSON 中的 metrics 包含 36 个机位、三版共 108 帧。每帧提供 RGB、明度、HSV 饱和度的 16 档直方图。下表只对正式机位求等权平均，同一格按 R109 / R110 排列。局部对比为水平和竖直两侧邻点的平均绝对明度差。边缘指横纵两侧差构成的向量长度至少 24。高频残差是中心与上下左右均值的绝对差。绿色占比指 G 同时高出 R、B 超过 8 的像素比例，无法直接换算植被覆盖。未按画面明暗推断实际阴影覆盖，也未对不同存档的玩家图套用像素相似度评分。

| 场景 | 平均明度 | 平均饱和度 % | 局部对比 | 边缘 % | 高频残差 | 绿色 % |
| --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 138.159 / 138.317 | 46.461 / 45.670 | 5.615 / 5.611 | 10.071 / 10.083 | 1.829 / 1.818 | 74.355 / 73.896 |
| 庭院 | 150.937 / 150.988 | 41.213 / 40.941 | 5.965 / 5.967 | 12.295 / 12.308 | 1.927 / 1.925 | 69.348 / 68.992 |
| 密林 | 125.013 / 126.155 | 47.323 / 45.066 | 7.214 / 7.123 | 12.932 / 12.726 | 2.516 / 2.461 | 55.829 / 54.330 |
| 海岸 | 161.812 / 161.846 | 42.032 / 41.816 | 4.195 / 4.190 | 6.329 / 6.331 | 1.332 / 1.327 | 43.687 / 43.024 |
| 阶地住宅 | 146.949 / 146.949 | 40.027 / 40.027 | 4.868 / 4.868 | 8.841 / 8.841 | 1.654 / 1.654 | 63.983 / 63.983 |
| 大型街区 | 140.933 / 140.580 | 47.375 / 46.870 | 6.369 / 6.361 | 12.282 / 12.272 | 2.240 / 2.230 | 52.077 / 52.062 |
| 果园步道 | 114.002 / 115.420 | 46.976 / 44.604 | 5.734 / 5.607 | 9.111 / 8.813 | 1.933 / 1.881 | 66.872 / 64.452 |
| 池畔聚落 | 138.513 / 138.091 | 44.213 / 43.868 | 5.575 / 5.577 | 9.823 / 9.848 | 1.778 / 1.772 | 72.584 / 72.409 |
| 林间营地 | 128.321 / 128.003 | 47.270 / 46.452 | 5.613 / 5.638 | 9.422 / 9.610 | 1.957 / 1.952 | 72.027 / 70.738 |
| 花市广场 | 145.953 / 145.950 | 38.272 / 38.108 | 8.557 / 8.557 | 18.372 / 18.366 | 2.717 / 2.714 | 47.844 / 47.746 |
| 溪谷栈桥 | 137.901 / 137.651 | 44.619 / 43.818 | 5.725 / 5.711 | 10.074 / 10.092 | 1.941 / 1.927 | 66.946 / 66.659 |
| 海滨花街 | 152.390 / 152.058 | 38.119 / 37.666 | 6.463 / 6.457 | 12.515 / 12.514 | 2.133 / 2.124 | 44.457 / 44.237 |

## 五、完整档性能

Chromium 的 ANGLE Vulkan SwiftShader 软件光栅化，1280 × 720，时钟固定为 2 秒，完整档，Ultra 关闭。渲染后同步读回一个像素，单位为毫秒，越短越好。Classic 为上版恢复原版后采样，并与 R51 对照。读回等待包含队列与驱动成本，不能代表实体显卡帧率。

### 花市的同版本计时对照

在花市中景，两边都运行 R109 同一提交 da8c8e9e，摄像机、输入和完整档相同。每次启动取八对，两次启动共 32 次。正序 A、B 的中位耗时为 1,791.60、1,577.25 毫秒，B 低 11.96%。交换启动顺序后分别为 1,688.25、1,731.90 毫秒，B 高 2.59%。两次方向相反。单看正序，两边提交命令只用 7.55、8.40 毫秒，同步回读分别为 1,781.70、1,568.90 毫秒。该阶段包含等待渲染，不能把差额全算成读取像素的开销。

把两次启动的 16 对逐对比较，B 有 10 对耗时较低，逐对变化中位数为 −5.02%。该量与分别取中位数后再求比值不同。此对照只涉及花市，不能据此给其它场景设统一误差范围或扣除固定偏差。下方全部正式样本均保留。

### R110 与 R109 交替采样

每景停稳后采八对高清，再采八次 Classic，首轮共 288 个计时。第二轮交换浏览器启动顺序和每景首对的测量次序。换序首批为大型街区、密林、海岸与果园，共 96 次。另八景也预先安排复测，共 192 次，两批各含 192 次高清和 96 次 Classic 计时，另有 48 次 R32 历史复测，共 624 次。花市的同版本对照另计 32 次。首轮十二景的中位耗时之和变化 +0.59%，96 对中有 41 对更快。换序复测十二景变化 +1.96%，96 对中有 34 对更快。

上述四景首轮与换序的中位耗时之和变化分别为 +1.85% 和 +2.03%。另八景变化为 -0.31% 和 +1.91%。后八景使用独立进程复测，结果见 followup。合并的复测数据见 allReverse。

首测 Classic、R109、R110 的场景中位耗时之和分别为 10,768.15、17,746.35、17,850.30 毫秒。十二景换序复测分别为 10,428.45、17,263.55、17,601.70 毫秒。首测中位耗时下降的有河谷、庭院、海岸、阶地住宅、林间营地、花市广场。增加的有密林、大型街区、果园步道、池畔聚落、溪谷栈桥、海滨花街。“去一对范围”逐一去掉一对再重算变化率。若范围不跨零，表示这批数据的变化方向对单个样本不敏感，不能排除跨批次调度波动。

| 场景 | Classic | R109 | R110 | 变化 | 更快对数 | 去一对范围 | 复测 R109 | 复测 R110 | 复测变化 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A 河谷 | 733.15 | 1,328.15 | 1,307.55 | -1.55% | 5/8 | -1.80% 至 -1.30% | 1,311.20 | 1,305.65 | -0.42% |
| B 庭院 | 467.90 | 925.45 | 915.75 | -1.05% | 4/8 | -1.87% 至 -0.22% | 871.95 | 914.25 | +4.85% |
| C 密林 | 1,635.90 | 2,517.35 | 2,544.00 | +1.06% | 2/8 | +0.06% 至 +2.06% | 2,459.10 | 2,559.00 | +4.06% |
| D 海岸 | 447.60 | 939.40 | 928.70 | -1.14% | 5/8 | -2.18% 至 -0.10% | 922.05 | 912.05 | -1.08% |
| E 阶地住宅 | 645.75 | 1,402.50 | 1,373.00 | -2.10% | 5/8 | -3.43% 至 -0.75% | 1,365.65 | 1,379.85 | +1.04% |
| F 大型街区 | 2,050.35 | 2,087.45 | 2,111.05 | +1.13% | 2/8 | +0.17% 至 +2.10% | 1,983.20 | 1,974.90 | -0.42% |
| G 果园步道 | 1,071.15 | 1,787.95 | 1,884.15 | +5.38% | 0/8 | +5.20% 至 +5.56% | 1,704.55 | 1,766.50 | +3.63% |
| H 池畔聚落 | 637.75 | 1,181.50 | 1,197.60 | +1.36% | 2/8 | +0.69% 至 +2.03% | 1,123.60 | 1,132.65 | +0.81% |
| I 林间营地 | 794.00 | 1,383.65 | 1,382.95 | -0.05% | 4/8 | -0.21% 至 +0.11% | 1,381.90 | 1,425.05 | +3.12% |
| J 花市广场 | 697.05 | 1,288.25 | 1,272.95 | -1.19% | 5/8 | -2.02% 至 -0.34% | 1,271.60 | 1,277.50 | +0.46% |
| K 溪谷栈桥 | 833.95 | 1,490.20 | 1,504.15 | +0.94% | 4/8 | +0.61% 至 +1.26% | 1,466.40 | 1,525.55 | +4.03% |
| L 海滨花街 | 753.60 | 1,414.50 | 1,428.45 | +0.99% | 3/8 | +0.19% 至 +1.79% | 1,402.35 | 1,428.75 | +1.88% |

按变化率保留两位小数判断方向。全部十二景中，两次均快的有 D 海岸、A 河谷。两次均慢的有 C 密林、G 果园步道、L 海滨花街、K 溪谷栈桥、H 池畔聚落。结果方向改变或至少一次持平的有大型街区、阶地住宅、林间营地、庭院、花市广场。

### 两批合并的完整档耗时

各景合并两批后，十二景中位耗时之和从 17,557.20 ms 到 17,722.15 ms，变化 +0.94%，R110 在 75/192 对中更快。每景各版均取 16 次耗时的中位数，先计算变化率再四舍五入。计时单位为毫秒。

两批中位耗时均下降的场景为河谷、海岸。两批均上升的场景为密林、果园步道、池畔聚落、溪谷栈桥、海滨花街。其余场景的方向不稳定。

| 场景 | Classic | R109 | R110 | 变化 | 更快 |
| --- | ---: | ---: | ---: | ---: | ---: |
| A 河谷 | 690.8 | 1,320.0 | 1,307.5 | -0.95% | 9/16 |
| B 庭院 | 460.5 | 894.0 | 915.8 | +2.44% | 5/16 |
| C 密林 | 1,599.9 | 2,504.1 | 2,554.4 | +2.01% | 4/16 |
| D 海岸 | 446.4 | 933.2 | 916.8 | -1.76% | 11/16 |
| E 阶地住宅 | 641.6 | 1,383.9 | 1,378.0 | -0.43% | 10/16 |
| F 大型街区 | 1,975.2 | 2,035.5 | 2,060.1 | +1.21% | 7/16 |
| G 果园步道 | 1,054.9 | 1,768.6 | 1,824.3 | +3.15% | 0/16 |
| H 池畔聚落 | 605.6 | 1,175.8 | 1,152.6 | -1.97% | 6/16 |
| I 林间营地 | 792.3 | 1,383.6 | 1,394.5 | +0.79% | 5/16 |
| J 花市广场 | 704.8 | 1,275.4 | 1,273.0 | -0.19% | 9/16 |
| K 溪谷栈桥 | 829.9 | 1,475.3 | 1,516.5 | +2.79% | 4/16 |
| L 海滨花街 | 733.9 | 1,407.6 | 1,428.6 | +1.49% | 5/16 |
池畔聚落的两批中位耗时分别增加 1.36% 和 0.81%，合并后却降低 1.97%。把每版十六个值一起排序后，中间两个值的来源会改变，合并后的中位数并非两个批次中位数的平均值。逐对变化中位数为 +0.72%，R110 仅有六对更快，不能认定池畔提速。

果园的两批中位耗时分别增加 5.38% 和 3.63%，十六对全部变慢，逐对变化中位数为 +3.92%。密林、溪谷栈桥也各只有四对更快。三个场景都能看到大面积树冠，应优先对树木的片元计算做单项计时。当前结果没有把岛礁和树木开销拆开，不能仅凭画面覆盖范围归因。

### 与 R32 同机交替实测

[四景历史基线对照](../../artifacts/PetitMaker-R110-history.webp)

两版均固定同一份存档、相机与时钟，晴天中景 1280 × 720。每景六对，合计 48 次。R110 相对 R32 的四景中位耗时之和变化 -14.21%，18/24 对更快。表中耗时单位为毫秒，负变化表示更快。此结论只覆盖这四个机位与本机的软件渲染。

| 场景 | R32 | R110 | 变化 | 更快 | 逐对中位变化 | 去一对范围 | 绘制次数 | 三角形 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| E 阶地住宅 | 1,600.95 | 1,371.85 | -14.31% | 6/6 | -14.66% | -17.10% 至 -11.61% | 79 / 65 | 146,597 / 95,179 |
| F 大型街区 | 3,643.95 | 2,386.65 | -34.50% | 6/6 | -33.96% | -39.12% 至 -29.78% | 279 / 157 | 2,181,441 / 327,794 |
| C 密林 | 2,215.95 | 2,646.15 | +19.41% | 0/6 | +18.26% | +18.47% 至 +20.37% | 64 / 52 | 444,483 / 321,679 |
| D 海岸 | 1,074.05 | 917.15 | -14.61% | 6/6 | -13.20% | -17.00% 至 -12.17% | 45 / 36 | 84,600 / 48,933 |

绘制次数与三角形各按 R32 / R110 排列。R32 海岸使用替代苔石模型，R110 保留存档原模型。另三景两端的替换记录均为空。旧版没有 remodel 开关，日照和天空填充参数也不同。两端地图和镜头一致，几何与受光工作量不同。所有 R110 对照帧均与正式高清中景 PNG 逐字节相同。

### 每对内的耗时变化

另外按每对中的先后顺序分开检查，降低批内运行时长漂移对判断的影响。每对先用 R110 耗时除以该对 R109 耗时，再减一并转为百分数。合并两批后按 R110 先画和后画各取八对，报告各自中位数，并列出全部十六对中位数与获胜对数。此表与十二景两版各自取中位数再相除的口径不同。两组同向也无法排除系统负载波动。

| 场景 | R110 先画 | R110 后画 | 十六对中位变化 | 更快对数 |
| --- | --- | --- | --- | --- |
| A 河谷 | -0.96% | -0.93% | -0.96% | 9/16 |
| B 庭院 | +0.72% | +3.22% | +1.13% | 5/16 |
| C 密林 | +1.95% | +2.27% | +1.95% | 4/16 |
| D 海岸 | +0.55% | -2.38% | -1.42% | 11/16 |
| E 阶地住宅 | -4.03% | +1.35% | -2.71% | 10/16 |
| F 大型街区 | +2.61% | -2.78% | +1.97% | 7/16 |
| G 果园步道 | +3.49% | +4.65% | +3.92% | 0/16 |
| H 池畔聚落 | +0.49% | +1.56% | +0.72% | 6/16 |
| I 林间营地 | +2.53% | +0.12% | +1.67% | 5/16 |
| J 花市广场 | -1.16% | +0.35% | -0.70% | 9/16 |
| K 溪谷栈桥 | +3.95% | +2.35% | +2.56% | 4/16 |
| L 海滨花街 | +1.79% | +1.38% | +1.75% | 5/16 |

### 分解首测的平均时间

提交阶段可能因驱动阻塞而延长，不能当成纯 JavaScript 耗时。时间单位均为毫秒。

| 场景 | R109 提交 | R110 提交 | R109 等待读回 | R110 等待读回 |
| --- | --- | --- | --- | --- |
| 河谷 | 7.13 | 6.31 | 1,386.56 | 1,323.57 |
| 庭院 | 5.18 | 4.99 | 955.49 | 972.03 |
| 密林 | 6.27 | 5.60 | 2,517.22 | 2,557.45 |
| 海岸 | 3.37 | 3.43 | 942.51 | 925.81 |
| 阶地住宅 | 8.60 | 6.89 | 1,391.36 | 1,372.43 |
| 大型街区 | 31.27 | 13.90 | 2,051.96 | 2,208.49 |
| 果园步道 | 4.87 | 7.79 | 1,793.75 | 1,871.35 |
| 池畔聚落 | 5.60 | 5.55 | 1,186.84 | 1,203.26 |
| 林间营地 | 5.96 | 5.34 | 1,375.21 | 1,391.64 |
| 花市广场 | 3.99 | 3.21 | 1,292.00 | 1,290.46 |
| 溪谷栈桥 | 7.36 | 7.74 | 1,497.52 | 1,492.90 |
| 海滨花街 | 7.05 | 9.84 | 1,408.06 | 1,416.65 |

### R110 尾部时间和资源

每组只有八次采样，最近秩的 P95 和 P99 均为该组最大值。吞吐为 1000 除以同步读回的平均毫秒数。加载和切换为单次观察，未隔离初次着色器编译。资源列为 Three.js 计数，不代表显存字节。未在真实显卡、手机或频繁编辑过程中测试。

| 场景 | 均值 ms | P95/P99 ms | 读回帧/秒 | 绘制调用 | 三角形 | 几何体 | 纹理 | 加载 ms | 切换 ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 1,329.89 | 1,507.70 | 0.75 | 71 | 126011 | 160 | 13 | 9229 | 138 |
| 庭院 | 977.01 | 1,267.80 | 1.02 | 55 | 72381 | 164 | 12 | 15468 | 9 |
| 密林 | 2,563.05 | 2,735.60 | 0.39 | 52 | 321679 | 161 | 12 | 32328 | 18 |
| 海岸 | 929.24 | 966.80 | 1.08 | 36 | 48933 | 126 | 11 | 6860 | 19 |
| 阶地住宅 | 1,379.31 | 1,461.30 | 0.72 | 65 | 95179 | 146 | 10 | 10197 | 46 |
| 大型街区 | 2,222.39 | 2,855.30 | 0.45 | 157 | 327794 | 371 | 15 | 38101 | 8 |
| 果园步道 | 1,879.14 | 1,955.70 | 0.53 | 54 | 139425 | 136 | 12 | 11128 | 8 |
| 池畔聚落 | 1,208.81 | 1,363.00 | 0.83 | 69 | 98186 | 153 | 12 | 8422 | 22 |
| 林间营地 | 1,396.98 | 1,468.80 | 0.72 | 80 | 119210 | 160 | 12 | 11036 | 15 |
| 花市广场 | 1,293.68 | 1,410.40 | 0.77 | 67 | 125445 | 147 | 12 | 9316 | 10 |
| 溪谷栈桥 | 1,500.64 | 1,529.70 | 0.67 | 82 | 147987 | 192 | 12 | 21919 | 26 |
| 海滨花街 | 1,426.49 | 1,457.50 | 0.70 | 49 | 100288 | 169 | 12 | 10786 | 11 |

## 六、工程验证与复现

固定帧与计时使用下列提交。拍摄脚本从编辑器工作树读取提交号。验证和归档脚本使用 f87e7390e16293df22faa6fef3f1777d40defbb8。多智能体并行开展单项试验、证据整理和独立评审。另用本轮脚本复算 R109，结果 JSON 与已发布版本逐字节一致。增量包的基底与跨版本往返测试通过，十种异常输入均被拒绝。

| 用途 | 提交 |
| --- | --- |
| R51 Classic | e2a582f64681765fe6d34721b9de4ef37b0a43ae |
| R95 步行参考脚本 | bf787bf4d88289d8a371f60094aa9524104a827f |
| R32 历史对照 | c01fcff4de2ded228a35bcd7c82b1e838f383f8e |
| R109 对照 | da8c8e9e24cb6c74e9777b4667f61f8cc3d22438 |
| R109 评审脚本 | b73fa83f502f09448c14eb0b9f31124dbca636d0 |
| 树木受光试验 | 13a1505e4445d62622bbacf543dfd7ff46ce88f9 |
| 岛礁距离试验 | f65fa14f4c47dfe9d4c7a5a3a8f03ee58c9bc594 |
| R110 渲染版本 | 3c9ac19ac3adca6b751130501001b268946b5345 |

76 个测试文件中 522 项通过。类型检查、改动的 src 文件 ESLint 和生产构建通过。构建仍提示部分压缩后代码块超过 500 kB。评审页在 1350 × 880 和 375 × 770 两种视口下各验证 36 个机位、24 组滑动对比。同步转镜为 1920 × 1080，共 54 秒、216 帧。生产界面检查覆盖 22 个预设，按 Classic、HQ、Ultra、Classic 的顺序切换，四次都检查正面细节、步行入口和街景退出恢复。编辑器中的庭院和果园分别前进约 1.2 格和 1.2 格，退出相机误差为零。另有 25 种异常注入全部被拒绝，包括改动树种原顶点、种植矩阵、遮光表尺寸、像素、采样方式、片元程序和额外绑定。

### 恢复证据与复算

将 [R92 基底](../../artifacts/PetitMaker-R92-data.zip)、[R93 增量](../../artifacts/PetitMaker-R93-delta.zip)、[R94 增量](../../artifacts/PetitMaker-R94-delta.zip)、[R95 增量](../../artifacts/PetitMaker-R95-delta.zip)、[R96 增量](../../artifacts/PetitMaker-R96-delta.zip)、[R97 增量](../../artifacts/PetitMaker-R97-delta.zip)、[R98 增量](../../artifacts/PetitMaker-R98-delta.zip)、[R99 增量](../../artifacts/PetitMaker-R99-delta.zip)、[R100 增量](../../artifacts/PetitMaker-R100-delta.zip)、[R101 增量](../../artifacts/PetitMaker-R101-delta.zip)、[R102 增量](../../artifacts/PetitMaker-R102-delta.zip)、[R103 增量](../../artifacts/PetitMaker-R103-delta.zip)、[R104 增量](../../artifacts/PetitMaker-R104-delta.zip)、[R105 增量](../../artifacts/PetitMaker-R105-delta.zip)、[R106 增量](../../artifacts/PetitMaker-R106-delta.zip)、[R107 增量](../../artifacts/PetitMaker-R107-delta.zip)、[R108 增量](../../artifacts/PetitMaker-R108-delta.zip)、[R109 增量](../../artifacts/PetitMaker-R109-delta.zip)、[R110 增量](../../artifacts/PetitMaker-R110-delta.zip) 和[结果 JSON](../../artifacts/PetitMaker-R110-results.json)放入仓库的 artifacts 目录。以下 Bash 代码段在同一个 shell 中按顺序执行，从包含本报告的仓库根目录开始。使用 Python 3、Node 24、FFmpeg、ffprobe、项目依赖和支持硬链接的临时目录。复算只依赖归档和脚本，无需启动编辑器或重新评分。

归档有 818 个路径、634 份不同内容，其中 297 份复用旧包。复算结果与原 JSON 逐字节一致。重新生成 12 张图板及盲评材料，核对 24 段转镜摘要、四张步行图板和原尺寸补充观察的 24 张输入图片。附加的三个机位各含两版 Classic 和高清原图及相机记录。P7 和 P10 的原尺寸参考另存在 lens/refs 目录中，供附加图板复算。

~~~bash
set -eu
repo=$PWD
s="$repo/scripts/rendering"
a="$repo/artifacts"
base="$a/PetitMaker-R92-data.zip"
delta="$a/PetitMaker-R110-delta.zip"
previous=()
for n in {93..109}; do
  previous+=(--previous "$a/PetitMaker-R$n-delta.zip")
done
work=$(mktemp -d)
evidence="$work/evidence"
export REVIEW_ROOT="$evidence" SCENES="$evidence/twelve"
python3 "$s/check-review-delta.py"
python3 "$s/review-delta.py" verify "$base" "$delta" "${previous[@]}"
python3 "$s/review-delta.py" restore "$base" "$delta" "$evidence" "${previous[@]}"
node "$s/challenge-originals.mjs" "$evidence" 110
node "$s/verify-round110.mjs" "$evidence" >"$work/recompute.json"
cmp "$work/recompute.json" "$a/PetitMaker-R110-results.json"
for k in B G G-wide; do
  node "$s/lens102/check-pair.mjs" "$evidence/lens/"{109,110}"-$k-"{classic,hq}
  node "$s/lens102/board.mjs" "$k" 109 110 "$evidence/lens" "$evidence/lens/refs" "$work/$k.webp"
done
node "$s/verify-history102.mjs" "$evidence" "3c9ac19ac3adca6b751130501001b268946b5345" EFCD 110 >"$work/history.json"
python3 -B - "$work" <<'PYDATA'
import json, sys
from pathlib import Path
folder = Path(sys.argv[1])
result = json.loads((folder / "recompute.json").read_text())
assert result["history"] == json.loads((folder / "history.json").read_text())
PYDATA
mkdir "$work/artifacts"
(cd "$work" && node "$s/audit-lighting90.mjs" 110)
~~~

庭院和果园的附加观察窗的统计另外使用 NumPy 和 Pillow。以下命令仅在临时目录中链接归档内的全尺寸玩家参考。

~~~bash
mkdir -p "$work/stats/artifacts"
ln -s "$evidence/lens/refs" "$work/stats/artifacts/visual-regression"
OPENBLAS_NUM_THREADS=1 python3 -B "$s/lens102/lens_stats.py" "$work/stats" "$evidence/lens" 109 110 >"$work/play.json"
~~~

### 重建图板、盲评材料、视频与交互页

在新目录中重建，保留最初的证据。参考列使用归档的 640 × 360 单格。盲评图板的字节摘要依赖字体与图像库，本轮使用 Noto Sans CJK SC。视频需要 ffmpeg 和 ffprobe，交互检查需要 Playwright 与 Chromium。交互页支持四图、两种滑动对照、像素差定位和同步放大。

~~~bash
set -eu
rebuilt="$work/rebuilt"
mkdir "$rebuilt"
for name in audit51 audit109 audit110 audit-pairs110 audit-pairs110-reverse history110 players extra-refs ratings twelve lens; do
  ln -s "$evidence/$name" "$rebuilt/$name"
done
for name in order blind-hashes native-order; do
  ln -s "$evidence/$name.json" "$rebuilt/$name.json"
done
mkdir -p "$rebuilt/trials110/probes/lens"
for n in 51 109 110; do
  ln -s "$evidence/trials110/probes/lens/$n" "$rebuilt/trials110/probes/lens/$n"
done
export REVIEW_ROOT="$rebuilt"
node "$s/audit-board.mjs" 110
node "$s/sun-board110.mjs" "$evidence" "$work/sun.png"
cmp "$work/sun.png" "$a/PetitMaker-R110-sun.png"
node "$s/audit-board.mjs" 110 CDGK --close
for k in {A..L}; do
  cmp "$rebuilt/audit-board110/$k.json" "$evidence/audit-board110/$k.json"
done
CHECK_BLIND_HASHES=1 node "$s/blind-review.mjs" "$rebuilt" 110 "$work/blind" "$rebuilt/order.json"
node "$s/review95.mjs" --round=110 "$rebuilt" "$work/recompute.json" "$work/site"
node "$s/check-review95.mjs" --round=110 "$work/site/PetitMaker-R110-review.html"
node "$s/native-pairs110.mjs" "$rebuilt" "$work/native"
node "$s/lens-compare.mjs" "$evidence" 110 "$work/lens.html"
node "$s/check-lens-compare.mjs" "$work/lens.html" 110
node "$s/history-board102.mjs" "$rebuilt" "3c9ac19ac3adca6b751130501001b268946b5345" "$work/history.webp" 110
node "$s/audit-reel.mjs" 110 ABCDEFGHIJKL "$work/reel.mp4"
~~~

### 从归档重新整理公开证据

这一步可选。从还原目录按清单选取固定帧、原始计时、额外机位、补丁和遮光记录，再从重建图板提取玩家参考单格。ZIP 时间戳可能不同，以下核对归档成员的内容。

~~~bash
set -eu
python3 -B "$s/stage-round110.py" "$evidence" "$work/public"
node "$s/stage-reference110.mjs" "$rebuilt" "$work/public"
diff -qr "$evidence" "$work/public"
python3 "$s/review-delta.py" pack "$base" "$work/new-delta.zip" "$work/public" "${previous[@]}"
~~~

### 再次拍摄和正式计时

复拍需要两个已安装依赖的独立工作树。将绝对路径变量 prev 和 next 分别指向 da8c8e9e 和 3c9ac19a。在两个终端依次运行 npm run dev -- --host 127.0.0.1 --strictPort --port 5370 和 npm run dev -- --host 127.0.0.1 --strictPort --port 5371。拍摄脚本使用包含本报告的版本。历史对照另从渲染工作树读取固定摘要的 capture.mjs。复拍会产生新的计时与评审顺序，不能与归档原件混用。计时期间停下其他渲染、构建和测试。

~~~bash
set -eu
test "$(git -C "$prev" rev-parse HEAD)" = da8c8e9e24cb6c74e9777b4667f61f8cc3d22438
test "$(git -C "$next" rev-parse HEAD)" = 3c9ac19ac3adca6b751130501001b268946b5345
out="$work/recapture"
mkdir -p "$out/twelve"
for name in players extra-refs audit51 audit109; do
  ln -s "$evidence/$name" "$out/$name"
done
cp "$evidence"/twelve/?.json "$out/twelve/"
cp "$s/twelve-views.json" "$out/twelve/views.json"
export REVIEW_ROOT="$out" SCENES="$out/twelve"
export PREVIOUS_URL=http://127.0.0.1:5370 EDITOR_URL=http://127.0.0.1:5371
export NODE_DISABLE_COMPILE_CACHE=1 WIDTH=1280 HEIGHT=720 QUALITY=full WARM_SMALL=1 START_POSED=1 SAMPLES=1
t="$out/trials110"
mkdir -p "$t/source" "$t/probes/weather/110" "$t/probes/lens"
ln -s "$evidence/trials110/probes/weather/109" "$t/probes/weather/109"
for n in 51 109; do
  ln -s "$evidence/trials110/probes/lens/$n" "$t/probes/lens/$n"
done
cd "$next"
git diff --exit-code HEAD -- src public
git diff --exit-code 17e7b239 HEAD -- src/assets public src/config/catalog
node "$s/audit-saves.mjs" "$out/catalog"
for k in G C D K; do
  TRAIL_RENDERER_ROOT="$next" TRAIL_SOURCE="" STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_TRAIL=1 MODES=classic,hq TRAIL_VIEW_JSON="$(node -p "JSON.stringify(require('$s/trail-views95.json')['$k'])")" node "$s/capture.mjs" "$t/probes/lens/110" "$k" trail
done
node "$s/audit-board.mjs" 110 CDGK --close
mkdir -p "$out/lens"
for k in G B G-wide; do
  for mode in hq classic; do
    ln -s "$evidence/lens/109-$k-$mode" "$out/lens/109-$k-$mode"
    MODE="$mode" node "$s/lens102/capture.mjs" "$k" "$out/lens/110-$k-$mode"
  done
  node "$s/lens102/check-pair.mjs" "$out/lens/"{109,110}"-$k-"{classic,hq}
done
STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_SETTLE=1 MODES=classic,hq CHECK_ROADS=1 CHECK_LOD=1 MOVIE_VIEW=medium VIDEO_SECONDS=2 VIDEO_FPS=4 SWEEP=8 node "$s/capture.mjs" "$out/audit110" JBEFCGDKLHIA audit
node "$s/audit-board.mjs" 110
node "$s/audit-tree-geometry.mjs" --captures="$out/audit110" >"$out/trees.json"
STRICT_CATALOG=1 STRICT_NORMALS=1 MODES=classic,hq CHECK_SOURCE=1 node "$s/capture.mjs" "$out/first" EFBGACJKDLIH medium
cp "$out/first/"?-sources.json "$t/source/"
node "$s/audit-buried-batches.mjs" "$t/source"
node "$s/audit-local-terrain.mjs" "$t/source" >"$t/source/local.json"
node "$s/audit-margin-terrain.mjs" "$t/source" >"$t/source/margin.json"
STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_SETTLE=1 MODES=night,sunset,snow,ungraded,hq node "$s/capture.mjs" "$t/probes/weather/110" J focus
node "$s/audit-market-weather.mjs" "$t/probes/weather" 110
node "$s/blind-review.mjs" "$out" 110 "$out/blinded" "$out/order.json"
node "$s/native-pairs110.mjs" "$out" "$out/native"
node "$s/check-photo-walk.mjs"
TRAIL_UI=1 TRAIL_MAP=G TRAIL_VIEW_JSON="$(node -p "JSON.stringify(require('$s/trail-views95.json').G)")" node "$s/check-photo-walk.mjs"
CHECK_SETTLE=1 CHECK_ROADS=1 PAIRS=8 node "$s/audit-pairs.mjs" 110 "$prev" AFEGIBDJLKHC
CHECK_SETTLE=1 REVERSE_CLIENTS=1 PAIRS=8 node "$s/audit-pairs.mjs" 110 "$prev" FCDG
~~~

在相同端口重新启动两端服务后，按同一换序设置测余下八景。

~~~bash
cd "$next"
CHECK_SETTLE=1 REVERSE_CLIENTS=1 PAIRS=8 node "$s/audit-pairs.mjs" 110 "$prev" AEIBJLKH
~~~

### 复拍历史对照

正式计时结束后，在 5373 端口启动 R32 的干净工作树，绝对路径记为 OLD32。R110 保持使用 5371 端口。历史复测复用上面新拍的 R110 中景做校验，运行期间暂停其他渲染和构建。

~~~bash
set -eu
test "$(git -C "$OLD32" rev-parse HEAD)" = c01fcff4de2ded228a35bcd7c82b1e838f383f8e
node "$s/history-pairs102.mjs" "$out" "$OLD32" "$next" EFCD 110
node "$s/verify-history102.mjs" "$out" "3c9ac19ac3adca6b751130501001b268946b5345" EFCD 110 >"$out/history.json"
~~~

### 单项试验复拍

以下脚本复拍单项试验。补丁均相对 R109 导出，试验工作树由补丁生成。分别将试验提交检出到带依赖的独立目录，把路径记为 trial。在 5374 端口为该目录单独运行 Vite，保留 5370 的对照服务。重新提交补丁后 Git 标识不同，复拍结果不要覆盖归档。试验提交仅保存在工作区，补丁随证据包提供。

~~~bash
for variant in solar reef; do
  git -C "$prev" apply --check "$evidence/patches/$variant.patch"
done
~~~

在进行正式跨版本采样之外，保留 R109 干净工作树及其 5370 服务，关闭其他渲染及构建任务。以下命令会记录独立的花市同代码对照。两个客户端都运行 R109，脚本在本报告版本目录读取。

~~~bash
EDITOR_URL="$PREVIOUS_URL" node "$s/audit-aa110.mjs" "$prev"
node "$s/verify-aa110.mjs" "$out"
~~~

将 variant 设为相应补丁名，分别把 trial 和 5374 服务指向仅应用该补丁的工作树，执行以下复拍命令。

~~~bash
(
  cd "$trial"
  export EDITOR_URL=http://127.0.0.1:5374 STRICT_NORMALS=1 STRICT_CATALOG=1 MODES=hq CHECK_SETTLE=1
  dir="$out/$variant"
  if test "$variant" = solar; then
    node "$s/capture.mjs" "$dir" J focus
    node "$s/capture.mjs" "$dir" CGI medium
    node "$s/capture.mjs" "$dir" C player
    node "$s/capture.mjs" "$dir" H focus
  elif test "$variant" = reef; then
    node "$s/capture.mjs" "$dir" DLJ medium
    node "$s/capture.mjs" "$dir" D player
    node "$s/capture.mjs" "$dir" L side
    TRAIL_VIEW_JSON=$(node -p "JSON.stringify(require('$s/trail-views95.json').D)") CHECK_TRAIL=1 TRAIL_RENDERER_ROOT="$PWD" MODES=classic,hq node "$s/capture.mjs" "$dir" D trail
  fi
)
~~~

另在干净的 R110 渲染工作树运行测试和生产构建。界面检查需要将生产构建通过 Vite preview 运行在 127.0.0.1 的 5187 端口，检查脚本从包含本报告的工作树读取。

~~~bash
cd "$next"
npm run test:run -- --fsModuleCache=false --maxWorkers=1 --testTimeout=180000 --hookTimeout=180000 src/__tests__/view/map3d src/__tests__/spec/interface/{one-view.test.tsx,scene-views.test.ts,scene-chrome.test.tsx}
node_modules/.bin/tsc -p src/__tests__/tsconfig.json
git diff --name-only -z 340ac9d4 HEAD -- 'src/*.ts' 'src/*.tsx' | xargs -0 node_modules/.bin/eslint
npm run build
~~~

另开终端，在 next 工作树运行 npm run preview -- --host 127.0.0.1 --port 5187 --strictPort。回到原 shell 后执行以下检查。

~~~bash
cd "$next"
PROD_ROUND=110 node "$s/check-street-production.mjs"
cd "$repo"
~~~

本轮图板、视频、交互页、构建差分、结果和增量证据保存在工作区。完整网页 ZIP 在内存中打包并与 dist 逐文件验证，SHA-256 为 d513cdc6616c93afbc546b7fc042487a711d42250358acd38e20810cf045f674。可从 [R92 构建基底](../../artifacts/PetitMaker-R92-web.zip) 和 [R110 构建差分](../../artifacts/PetitMaker-R110-web.zip.zst) 恢复，构建差分的校验值见下表。本轮通过硬链接复用了 408 个相同静态资源和 195 个相同的临时采集文件。R110 的证据增量、dist 文件及部分早期文件通过链接指向本机临时卷。跨机器复核需连同基底与历史增量保存，临时卷释放后原链接不可用。仅本地使用的恢复步骤保存在 /workspace/scratch/r110/recovery.md。未将实机截图、用户蓝图或构建产物推送到 Git。

~~~bash
set -eu
cd "$repo"
zstd -d --long=28 --patch-from=artifacts/PetitMaker-R92-web.zip artifacts/PetitMaker-R110-web.zip.zst -o "$work/PetitMaker-R110-web.zip"
sha256sum "$work/PetitMaker-R110-web.zip"
~~~

## 七、交付文件

| 文件 | MiB | SHA-256 |
| --- | --- | --- |
| PetitMaker-R110-B.webp | 0.68 | `4cf8f2feb30817330bd8749be4893b017a0008312c01c1b786fec5827d0a69b5` |
| PetitMaker-R110-G-wide.webp | 0.51 | `f005e54abd638e12ba25e28cb424a94c221d439ca2b7718ad7c7aab29253b952` |
| PetitMaker-R110-G.webp | 0.45 | `8dec8da4eef21a90ab0b9e14830e9db9ed90b7eb9e0c6397f749ca4618c29314` |
| PetitMaker-R110-delta.zip | 70.03 | `d5875dfbdda192f354bae4a7bba3c4b22cc27393f3a05df7475a397330e09c58` |
| PetitMaker-R110-history.webp | 1.50 | `56fd84b8e3ac0fa0e80dd13630a065152ab20a22c2f0402a37d4d59f5c22d028` |
| PetitMaker-R110-lens.html | 9.25 | `2f09aae19d02e786b0bf908f0c4768b626b88ab3c91bfbb7f26e1f10b73e2551` |
| PetitMaker-R110-lighting.png | 1.67 | `8934df2a7e5a9f61ecee7c584b6f86be6f0d5d1e632907ee9715d8ce76738c05` |
| PetitMaker-R110-reel.mp4 | 20.54 | `097f86c5332c380298aefe9f07ec63531354bac67900ce71cf60fc7dfcfb8ae1` |
| PetitMaker-R110-results.json | 0.30 | `eb029d4b01150cbde8f29a34255aa92d7ac08477cb2e370217a27af4a1e3bdc7` |
| PetitMaker-R110-review.html | 15.12 | `1e9bd8b4a1cfaca2ac6e9ecb578aac0db02059666286772b2cc87a499403b7c0` |
| PetitMaker-R110-sun.png | 1.42 | `375216a2c4becc53806afc0a2b35b0de4bad56cf8c9269a40f5681dee37ca596` |
| PetitMaker-R110-web.zip.zst | 2.47 | `aade48ffa9949104b16eeec21fe2edf5f49e7173d83e5d18370e11574d722df7` |

## 后续验证

优先在溪谷栈桥步行机位保护黄叶背光面的暖色，复查密林与池畔已获偏好的层次。果园选取苹果树与芒果树落地位置测试接触阴影，检查花市九处铺装及天气对照。海岸分开验证前浪和岛脚白带，观察水面变化是否摆脱平行色带。性能试验与调光分开，先对照同版波动，再比较相同完整档的密林与海岸。所有方案保留存档、材质和几何身份。
