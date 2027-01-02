# R114　树冠受光、林下透光与晴空雾色开销

独立盲评中，R113 均分 67.11，R114 均分 67.23。6 景上升，2 景下降，4 景同分。最高为溪谷栈桥 71.35，最低为果园步道 63.28。0/12 达到 95 分。完整档首轮十二景的中位耗时之和变化 -0.02%，96 对中有 54 对更快。换序复测十二景变化 -0.08%，96 对中有 45 对更快。

各景合并两批后，十二景中位耗时之和从 18,635.10 ms 到 18,527.30 ms，变化 -0.58%，R114 在 99/192 对中更快。

R114 的两处改动限于图鉴树的受光。先用树冠静止姿态、原种植方向和枝叶位置计算跨层侧光，让相邻叶层共享明暗变化。再让每棵阔叶树的投影透光阈值固定在 0.602 至 0.642 之间。针叶树保留 0.66。阈值仅影响投影，未裁掉可见叶片，也没有增加纹理采样。另测的晴空雾色分支使密林和池畔变慢，未合入。

本轮以前一轮实测后留下的 fa8a81ce 为对照。R113 当时的完整试验提交是 c2bb7162，其中一项树冠计算已经撤销。这里沿用留用版的固定帧和视频，并在留用版工作树补齐资产记录、五种天气、步行和游玩机位。两版都由本轮评审重新打分，不把不同评审的绝对分数连成趋势。

[交互评审页](../../artifacts/PetitMaker-R114-review.html) · [转镜对照](../../artifacts/PetitMaker-R114-reel.mp4) · [局部差异图](../../artifacts/PetitMaker-R114-lighting.png) · [实测数据](../../artifacts/PetitMaker-R114-results.json) · [构建差分](../../artifacts/PetitMaker-R114-web.zip.zst)

## 一、十二景独立复评

四列依次为其他存档的玩家实机、R51 Classic、R113 高清、R114 高清。后三列固定同一存档、相机与时钟，渲染尺寸 1280 × 720。A 至 D 每景两机位，其余每景三机位，共 32 组。玩家图用来判断空间尺度、配色和质感，无法做逐像素配准。

正式评审材料将两版静图和对应转镜逐景随机分配到 X、Y 列，图板固定保留实机和原版两列。每景一张图板，每格 640 × 360，转镜每版两秒，每秒四帧，合计 24 段、192 帧。评审前未提供版本对应关系与历史分数。保留所有分项与文字理由。两版在本轮重评，不能与上一轮不同评审直接相减。四处沿用的步行视角单独列示，不纳入固定场景评分。

| 机位对照 | R113 | R114 | 分差 | R114 匿名列 | 评审首项建议 |
| --- | --- | --- | --- | --- | --- |
| [A 河谷](../../artifacts/visual-regression/audit-board114/A.webp) | 70.55 | 70.85 | +0.30 | X | 减轻河岸的暗色硬边，让落水的白沫与河面光纹渐变衔接 |
| [B 庭院](../../artifacts/visual-regression/audit-board114/B.webp) | 63.86 | 63.86 | +0.00 | Y | 给卵石路加边石与过渡草丛，减少截断的石块 |
| [C 密林](../../artifacts/visual-regression/audit-board114/C.webp) | 62.81 | 63.34 | +0.53 | Y | 打散金叶树整齐的水平分层，让外叶伸出轮廓 |
| [D 海岸](../../artifacts/visual-regression/audit-board114/D.webp) | 69.05 | 69.35 | +0.30 | Y | 增加浅滩水下纹理与岸边碎泡，错开两层浪线的长度和速度 |
| [E 阶地住宅](../../artifacts/visual-regression/audit-board114/E.webp) | 65.35 | 65.35 | +0.00 | X | 细化阶地草缘和砖路与台阶的接缝 |
| [F 大型街区](../../artifacts/visual-regression/audit-board114/F.webp) | 68.09 | 67.79 | -0.30 | X | 增加树干收分、分枝和树冠下缘的层次 |
| [G 果园步道](../../artifacts/visual-regression/audit-board114/G.webp) | 62.98 | 63.28 | +0.30 | Y | 增加树根外扩和枝干分叉，让果柄接入小枝 |
| [H 池畔聚落](../../artifacts/visual-regression/audit-board114/H.webp) | 68.78 | 69.08 | +0.30 | Y | 在瀑布入池处增加逐渐展开的短波纹与破碎白沫 |
| [I 林间营地](../../artifacts/visual-regression/audit-board114/I.webp) | 69.11 | 68.81 | -0.30 | Y | 给火焰增加弯曲的轮廓和明暗跳动，保留木头内侧暖光 |
| [J 花市广场](../../artifacts/visual-regression/audit-board114/J.webp) | 65.79 | 65.79 | +0.00 | Y | 在路缘加碎草和收边石，减轻卵石纹理的重复感 |
| [K 溪谷栈桥](../../artifacts/visual-regression/audit-board114/K.webp) | 71.35 | 71.35 | +0.00 | X | 弱化溪岸等距弯折和深色边线，让亮沫离开瀑底后渐淡 |
| [L 海滨花街](../../artifacts/visual-regression/audit-board114/L.webp) | 67.56 | 67.86 | +0.30 | Y | 补充树冠外缘的散花、分枝和树根细节 |

按九项指标加权，单项满分 10 分。每列分别排除不可见项，再以可见项的加权平均乘以 10，四舍五入到百分制小数点后两位。下表仅在两版均可见的场景内取分项平均。Classic 作为原始资产和构图基线，未参加匿名版本评分。

| 指标 | 权重 | 可见景数 | R113 | R114 |
| --- | --- | --- | --- | --- |
| 地形与草皮 | 15% | 12 | 6.67 | 6.67 |
| 植被与树木 | 20% | 12 | 6.28 | 6.28 |
| 水体与瀑布 | 15% | 12 | 6.52 | 6.52 |
| 建筑与物体 | 15% | 11 | 6.82 | 6.82 |
| 光照与阴影 | 15% | 12 | 7.08 | 7.15 |
| 色彩与材质 | 8% | 12 | 6.79 | 6.79 |
| 相机与空间 | 5% | 12 | 7.56 | 7.56 |
| 环境氛围 | 4% | 12 | 7.02 | 7.02 |
| 动态表现 | 3% | 12 | 6.63 | 6.63 |

原尺寸复核的八组中，河谷中景、池畔近景、庭院玩家构图和栈桥步行选了 R114。密林玩家构图选了 R113，原因是黄树保留一侧阴影时前后关系更清楚。阶地近景、栈桥近景与海岸步行持平。密林全景评分上升与单个机位偏好不同，两条记录独立保留。大型街区和林间营地各退 0.30 分，不能用其他场景的增幅冲抵。

## 二、沿用四处步行机位

从 3D 自由视角将画心对准路面、桥面或近岸水面，从“标定”选择“从这里逛”。R114 使用与 R113 相同的[起始视角](../../scripts/rendering/trail-views95.json)，独立选择落脚点。对照使用 R113 已归档的实拍，另保留 R51 在同一落脚点回放的原版照片。

逐项核对三版的投影和视图矩阵、存档物件数、镜头方向、时钟及落脚方案。眼高为站立面上方 1.3 格。R114 的两种模式共八次退出相机记录均还原，两版 Classic 在四处机位与 R51 的 PNG 逐字节相同。下表记录 R114 的三次选点查询，单位为毫秒，可能包含首次碰撞索引构建，不含绘制。像素差取 R113 和 R114 高清画面。

| 步行机位 | 眼位 x、y、z | 俯角 | Classic 三次 | 高清三次 | 变化像素 | 最大通道差 |
| --- | --- | --- | --- | --- | --- | --- |
| [C 密林](../../artifacts/visual-regression/audit-board114/C-trail.webp) | -23.24 / 1.38 / -19.72 | 6.40° | 58.30 / 2.90 / 1.10 | 2.00 / 1.20 / 1.40 | 241,612 | 127 |
| [D 海岸](../../artifacts/visual-regression/audit-board114/D-trail.webp) | -14.82 / 1.38 / 56.37 | 3.42° | 35.90 / 3.40 / 1.20 | 1.30 / 0.80 / 0.90 | 0 | 0 |
| [G 果园步道](../../artifacts/visual-regression/audit-board114/G-trail.webp) | -25.70 / 1.38 / -22.45 | 6.40° | 39.10 / 1.20 / 0.90 | 1.40 / 0.60 / 0.80 | 240,130 | 123 |
| [K 溪谷栈桥](../../artifacts/visual-regression/audit-board114/K-trail.webp) | -21.28 / 1.38 / -23.00 | 0.74° | 16.30 / 1.20 / 1.20 | 2.50 / 0.80 / 0.60 | 144,035 | 99 |

### 原尺寸补充观察

另一位独立评审查看八组原尺寸静帧。沿用阶地住宅、池畔聚落、溪谷栈桥近景，河谷中景，密林玩家构图，海岸与溪谷栈桥步行镜头。另保留庭院玩家构图，观察门前台阶和路口。八处均与 R113 的补充观察机位一致。每组含一张玩家参考和两版各自的高清画面。评审前分别打乱两版的顺序。这项观察只用于判断局部水体、光照与空间层次，不重算正式成绩。

| 机位 | X / Y | 偏好 | 理由 | 主要问题 |
| --- | --- | --- | --- | --- |
| 阶地住宅近景 | R113 / R114 | 持平 | 屋顶、台阶和草坡的明暗与边缘清晰度看不出明显差别。 | 远处草丛细碎，草坡侧面的土层纹理重复。 |
| 河谷中景 | R114 / R113 | R114 | 左侧树影中透出零散亮斑，前景黄树的层间明暗更柔和。 | 远处台地的土壁偏糊，草地和远景间有一条明显的直线。 |
| 池畔聚落近景 | R113 / R114 | R114 | 左树下的斑驳透光和右侧树干的亮面让林荫更自然。 | 近处瀑布的水线偏糊，花冠上的白色花块棱角突出。 |
| 溪谷栈桥近景 | R113 / R114 | 持平 | 右上黄叶和远处水面树影略有变化，主体瀑布和木桥的质感相当。 | 上游水面偏平，近处桥板的平行纹路过于规整。 |
| 庭院玩家构图 | R114 / R113 | R114 | 长椅后方的树影有疏密变化，右侧花树的亮部和暗部衔接更柔和。 | 石路边缘把卵石整齐切断，路面可见浅色接缝。 |
| 密林玩家构图 | R114 / R113 | R113 | 前排黄树左侧落在阴影里，亮面集中在右侧，与邻树的前后关系更清楚。 | 黄树树冠的层层圆盘形状过于相似，果实与枝叶连接生硬。 |
| 海岸步行 | R113 / R114 | 持平 | 两图海面、石块和沙滩投影的观感相同。 | 海面呈平行横带，岸边浪花缺少泡沫细节，岩石表面像织物。 |
| 溪谷栈桥步行 | R114 / R113 | R114 | 左侧两棵黄树的背光面仍有清晰的叶片纹理，树冠层次更易辨认。 | 近处桥板纹理拉伸，栏杆接头棱角生硬。 |

## 三、原始材质与存档

图鉴及原资产对照 17e7b239 与 R51。十二份公开测试存档有 170 种条目、7,224 个放置项，其中有 3,908 个道路格、3,316 个模型实例。核对加载、Classic、高清、恢复 Classic 的记录，规范化临时 UUID 后保留引用关系。未将私人蓝图纳入公开测试证据。

核对 325 组模型、56 组树木数据、169 组受光绑定和 15 批道路，包含材质和纹理引用、模型顶点及法线、涂装、道路 UV、物件摆放和恢复状态。R113 与 R114 各 32 张固定机位 Classic 合计 64 张与 R51 的 PNG 字节一致。复算还校验 R51 的原始像素、相机和旧版资产绑定的固定摘要，避免两版一起改动仍被判为一致。

[水面属性](../../scripts/rendering/verify-wake-streams107.mjs)沿用 R113 的独立重建摘要。两版高清逐景核对归一化单字节波纹流、分块清单、顶点几何与流向。十二份结果与本轮重新复算的 R113 水面摘要一致。树皮标记只在着色器的插值通道中携带额外光照信息。测试遍历图鉴两档树木，要求每个三角形的原始树皮标记一致。

逐格核对 283,920 格地形，14 批地表被完全遮盖，3 批为大型街区的底层补面。每个存档按原版和高清两组进行核对，24 组地块检查各拒绝两项异常。下表中的高清变化像素是逐景所有正式机位的总数。它反映画面差异，资产身份由上述记录和原始摘要单独检查。

| 场景 | 物件组 | 树木流 | 受光绑定 | 道路批次 | 高清变化像素 | 最大差值 |
| --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 15 | 5 | 9 | 1 | 322,445 | 120 |
| 庭院 | 15 | 3 | 10 | 1 | 116,494 | 80 |
| 密林 | 12 | 5 | 9 | 1 | 1,021,369 | 150 |
| 海岸 | 8 | 1 | 5 | 0 | 165,266 | 82 |
| 阶地住宅 | 16 | 0 | 13 | 1 | 0 | 0 |
| 大型街区 | 151 | 12 | 37 | 5 | 286,748 | 125 |
| 果园步道 | 15 | 6 | 11 | 1 | 1,515,859 | 119 |
| 池畔聚落 | 16 | 5 | 12 | 1 | 422,517 | 98 |
| 林间营地 | 16 | 3 | 12 | 1 | 402,648 | 147 |
| 花市广场 | 25 | 5 | 21 | 1 | 176,710 | 104 |
| 溪谷栈桥 | 16 | 5 | 13 | 1 | 381,297 | 138 |
| 海滨花街 | 20 | 6 | 17 | 1 | 461,017 | 115 |

### J 花市广场

三个机位各三个铺装检查框合计 99,274 个像素，R114 高清与 R113 高清相差 0 个。近景另取门面、柜台、招牌、花坛、横路和路口六框，每种模式检查 131,309 个位置。两套区域有重叠，不能直接相加。各框均检查零差异，整帧变化点单列。

| 模式 | 全帧变化点 | 门面 | 柜台 | 招牌 | 花坛 | 横路 | 路口 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| night | 9761 | 0 | 0 | 0 | 0 | 0 | 0 |
| sunset | 10754 | 0 | 0 | 0 | 0 | 0 | 0 |
| snow | 10291 | 0 | 0 | 0 | 0 | 0 | 0 |
| ungraded | 73826 | 0 | 0 | 0 | 0 | 0 | 0 |
| hq | 73786 | 0 | 0 | 0 | 0 | 0 | 0 |

## 四、附加视角与固定区域测量

### 庭院与果园的 Play 视角

[原尺寸滑动对比](../../artifacts/PetitMaker-R114-lens.html) · [庭院门廊](../../artifacts/PetitMaker-R114-B.webp) · [果园人物尺度](../../artifacts/PetitMaker-R114-G.webp) · [果园双树间距](../../artifacts/PetitMaker-R114-G-wide.webp)

三张附加图板使用玩家参考原图和两版各自进入 Play 后的实拍，分别校验同一机位的相机矩阵与存档摘要。本轮三处的两版 Classic 图像逐字节相同，合并展示。高清对照分别保留两版原图。附加机位不参与盲评。

[三处原尺寸裁片](../../artifacts/PetitMaker-R114-crowns.png)中，栈桥银杏下缘的变化最明显。该窗平均亮度增加 18.86，旁边树干均值不变，树冠下缘有更多可辨的叶纹。果园侧枝和林下稍亮。密林果树均值下降 5.44，花树下降 3.55，黄树最亮的部分也变暗。密林前排的叶层仍像叠放的圆盘，果园左右两排树干分叉相似。更细的树影没有消除重复轮廓。花市石路仍是存档铺装，两侧草地和路面的交界依然较直。

### 同机位的整帧绘制量

从证据包 audit113 和 audit114 的逐帧记录中，对比 32 个高清机位的绘制调用、三角形、几何体和纹理数量。四项均相同的有 32 个机位，存在变化的有 0 个机位。整帧还包括地面和建筑。资源计数不能证明原资产身份，因此另行检查绑定。

### 树木间遮光

[遮光表校验](../../scripts/rendering/verify-grove97.mjs)逐一核对原模型顶点、变换摘要、采样器、绑定对象和已链接的着色器。通过独立的邻树配对算法复算每个字节，并校验 R92 保留的资产摘要。共 11 张表，1,096,128 字节，2,567 个方向通道非零。树木顶点共有 21 处绑定。

### 局部变化

下表沿用既有七个 400 × 200 像素观察窗，及[机位清单](../../scripts/rendering/details104.mjs)中的庭院玩家构图的门前石路和路口，左上角坐标为 (456, 286)。八处窗口均沿用 R113 机位与坐标。果园近景和花市侧景继续用于局部观察。明度按 RGB 三通道乘以 0.2126、0.7152、0.0722 求和。离线页的差异图从无损 PNG 取每 2 × 2 区域的最大通道差，WebP 只用作查看。

| 机位 | 变化点 | 通道差至少 8 | 最大通道差 | 明度均值变化 |
| --- | --- | --- | --- | --- |
| B-player | 0 | 0 | 0 | +0.000 |
| E-focus | 0 | 0 | 0 | +0.000 |
| A-medium | 12656 | 6322 | 53 | +0.958 |
| H-focus | 6552 | 3429 | 56 | +1.033 |
| K-focus | 0 | 0 | 0 | +0.000 |
| G-focus | 51935 | 35620 | 43 | +2.525 |
| C-player | 67426 | 42004 | 119 | +3.557 |
| J-side | 0 | 0 | 0 | +0.000 |

### 同机位画面统计

逐帧从无损 PNG 计算，结果 JSON 中的 metrics 包含 36 个机位、三版共 108 帧。每帧提供 RGB、明度、HSV 饱和度的 16 档直方图。下表只对正式机位求等权平均，同一格按 R113 / R114 排列。局部对比为水平和竖直两侧邻点的平均绝对明度差。边缘指横纵两侧差构成的向量长度至少 24。高频残差是中心与上下左右均值的绝对差。绿色占比指 G 同时高出 R、B 超过 8 的像素比例，无法直接换算植被覆盖。未按画面明暗推断实际阴影覆盖，也未对不同存档的玩家图套用像素相似度评分。

| 场景 | 平均明度 | 平均饱和度 % | 局部对比 | 边缘 % | 高频残差 | 绿色 % |
| --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 138.337 / 139.384 | 45.537 / 45.703 | 5.608 / 5.676 | 10.109 / 10.255 | 1.811 / 1.836 | 73.701 / 74.040 |
| 庭院 | 150.927 / 151.107 | 40.914 / 40.934 | 5.964 / 5.981 | 12.324 / 12.358 | 1.923 / 1.928 | 68.941 / 69.006 |
| 密林 | 126.339 / 128.258 | 44.804 / 45.138 | 7.087 / 7.188 | 12.612 / 12.788 | 2.441 / 2.504 | 53.595 / 54.471 |
| 海岸 | 161.574 / 161.749 | 41.814 / 41.822 | 4.186 / 4.200 | 6.330 / 6.355 | 1.326 / 1.329 | 42.962 / 43.261 |
| 阶地住宅 | 146.871 / 146.871 | 40.067 / 40.067 | 4.874 / 4.874 | 8.869 / 8.869 | 1.656 / 1.656 | 64.001 / 64.001 |
| 大型街区 | 140.507 / 140.881 | 47.001 / 47.100 | 6.377 / 6.403 | 12.311 / 12.361 | 2.233 / 2.244 | 52.098 / 52.123 |
| 果园步道 | 115.762 / 117.037 | 44.089 / 44.076 | 5.548 / 5.654 | 8.671 / 8.826 | 1.857 / 1.895 | 63.778 / 65.280 |
| 池畔聚落 | 138.095 / 138.612 | 43.835 / 43.879 | 5.585 / 5.629 | 9.885 / 9.959 | 1.772 / 1.781 | 72.316 / 72.573 |
| 林间营地 | 127.998 / 128.731 | 46.417 / 46.555 | 5.663 / 5.697 | 9.665 / 9.696 | 1.952 / 1.971 | 70.244 / 70.582 |
| 花市广场 | 145.897 / 146.023 | 38.137 / 38.152 | 8.558 / 8.563 | 18.396 / 18.389 | 2.716 / 2.720 | 47.693 / 47.902 |
| 溪谷栈桥 | 137.734 / 138.920 | 43.815 / 44.044 | 5.734 / 5.844 | 10.172 / 10.452 | 1.931 / 1.971 | 66.347 / 66.551 |
| 海滨花街 | 151.915 / 151.644 | 37.734 / 37.823 | 6.469 / 6.462 | 12.550 / 12.494 | 2.128 / 2.128 | 44.176 / 44.319 |

## 五、完整档性能

Chromium 的 ANGLE Vulkan SwiftShader 软件光栅化，1280 × 720，时钟固定为 2 秒，完整档，Ultra 关闭。渲染后同步读回一个像素，单位为毫秒，越短越好。Classic 为上版恢复原版后采样，并与 R51 对照。读回等待包含队列与驱动成本，不能代表实体显卡帧率。

### 计时口径与对照

### 树冠和穿透光

[三景原尺寸裁片](../../artifacts/PetitMaker-R114-crowns.png)沿用 [R112 的七个窗口](../../scripts/rendering/crowns112.mjs)。密林取玩家构图，果园与栈桥取步行视角。逐帧核实落点、相机矩阵、投影、时刻、模型数量、绘制次数和三角形，锁定上一版 PNG 摘要。测量使用 8 位图像的 0.299 R + 0.587 G + 0.114 B，水平相隔八像素的绝对亮度差只在窗口内同一行计算。亮度增大不意味着质量提高。

| 位置 | 左上至右下，不含右下 | 平均亮度 R113 / R114 | P05 至 P95，R113 / R114 | 相隔八像素的平均亮度差 R113 / R114 |
|---|---|---:|---:|---:|
| 密林黄叶 | (536,424) 至 (662,499) | 178.22 / 178.52 | 120.5–221.2 / 124.0–215.1 | 18.44 / 18.07 |
| 密林果树 | (730,390) 至 (818,480) | 92.96 / 87.52 | 30.4–142.5 / 32.5–134.4 | 13.95 / 12.62 |
| 密林花树 | (760,112) 至 (898,166) | 157.65 / 154.10 | 85.3–209.5 / 84.7–202.2 | 22.82 / 22.49 |
| 果园侧枝 | (0,18) 至 (365,145) | 41.69 / 44.61 | 19.2–103.0 / 21.6–104.5 | 6.81 / 7.42 |
| 果园林下 | (108,241) 至 (170,343) | 82.45 / 85.15 | 56.9–152.5 / 58.8–152.5 | 17.22 / 17.48 |
| 栈桥黄叶下缘 | (74,233) 至 (302,285) | 66.07 / 84.93 | 52.1–83.5 / 64.2–117.1 | 4.81 / 7.09 |
| 栈桥树干 | (155,341) 至 (221,450) | 84.39 / 84.39 | 71.6–96.3 / 71.6–96.3 | 7.37 / 7.37 |

R113 的四个步行机位第一次采集使用了 R114 工作目录，脚本提交号与渲染器不同，校验拒绝了这批记录。换到 fa8a81ce 工作树重新采集，八张 Classic 和高清图片、四张对照板与第一次的像素文件逐字节一致。正式证据只收录重拍记录。

### 单测晴天雾色分支

在 R113 留用版上单独测试 [0413f0ce 补丁](../../artifacts/PetitMaker-R114-air.patch)。当晴空修正权重为零时跳过三组运算。密林、池畔、果园三景各交替测量六对，基准和试验的高清图、相机和绑定检查通过。此试验未进入 R114，也不计入下一节的正式计时。

| 场景 | R113 留用版 ms | 雾色试验 ms | 变化 | 胜出 | 逐一剔除一对后的变化范围 |
|---|---:|---:|---:|---:|---:|
| C | 2601.90 | 2676.65 | +2.87% | 2/6 | +1.71% 至 +4.05% |
| H | 1160.40 | 1186.35 | +2.24% | 2/6 | +1.16% 至 +3.33% |
| G | 1886.55 | 1843.40 | -2.29% | 5/6 | -4.14% 至 -0.39% |

试验在 9/18 对中更快，三个场景的中位数之和变化 +1.02%。果园变快，但密林和池畔都变慢。剔除任意一对后各景方向仍不变，故放弃这个分支。

### R114 与 R113 交替采样

每景停稳后采八对高清，再采八次 Classic，首轮共 288 个计时。第二轮交换浏览器启动顺序和每景首对的测量次序。换序首批为大型街区、密林、海岸与果园，共 96 次。另八景也预先安排复测，共 192 次，两批各含 192 次高清和 96 次 Classic 计时，另有 48 次 R32 历史复测，共 624 次。花市的同版本对照另计 32 次。首轮十二景的中位耗时之和变化 -0.02%，96 对中有 54 对更快。换序复测十二景变化 -0.08%，96 对中有 45 对更快。

上述四景首轮与换序的中位耗时之和变化分别为 +1.72% 和 -1.36%。另八景变化为 -1.22% 和 +0.89%。后八景使用独立进程复测，结果见 followup。合并的复测数据见 allReverse。

首测 Classic、R113、R114 的场景中位耗时之和分别为 11,420.50、18,957.85、18,953.75 毫秒。十二景换序复测分别为 10,962.80、18,613.55、18,598.55 毫秒。首测中位耗时下降的有庭院、海岸、阶地住宅、果园步道、池畔聚落、林间营地、花市广场、溪谷栈桥、海滨花街。增加的有河谷、密林、大型街区。“去一对范围”逐一去掉一对再重算变化率。若范围不跨零，表示这批数据的变化方向对单个样本不敏感，不能排除跨批次调度波动。

| 场景 | Classic | R113 | R114 | 变化 | 更快对数 | 去一对范围 | 复测 R113 | 复测 R114 | 复测变化 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A 河谷 | 718.25 | 1,306.95 | 1,390.85 | +6.42% | 3/8 | +5.93% 至 +6.92% | 1,299.85 | 1,280.65 | -1.48% |
| B 庭院 | 479.65 | 986.10 | 926.90 | -6.00% | 6/8 | -9.14% 至 -2.66% | 919.10 | 976.80 | +6.28% |
| C 密林 | 1,730.60 | 2,736.55 | 2,890.95 | +5.64% | 2/8 | +4.86% 至 +6.43% | 2,663.40 | 2,679.80 | +0.62% |
| D 海岸 | 479.90 | 1,004.75 | 992.85 | -1.18% | 3/8 | -2.79% 至 +0.42% | 942.60 | 931.25 | -1.20% |
| E 阶地住宅 | 676.20 | 1,527.15 | 1,471.65 | -3.63% | 6/8 | -4.56% 至 -2.71% | 1,444.45 | 1,396.55 | -3.32% |
| F 大型街区 | 2,307.30 | 2,121.95 | 2,123.75 | +0.08% | 5/8 | -0.35% 至 +0.52% | 2,529.75 | 2,444.50 | -3.37% |
| G 果园步道 | 1,136.70 | 1,849.75 | 1,838.20 | -0.62% | 4/8 | -2.46% 至 +1.28% | 1,866.45 | 1,837.50 | -1.55% |
| H 池畔聚落 | 618.20 | 1,213.90 | 1,209.50 | -0.36% | 5/8 | -0.63% 至 -0.10% | 1,228.80 | 1,230.90 | +0.17% |
| I 林间营地 | 813.75 | 1,490.15 | 1,486.60 | -0.24% | 5/8 | -1.77% 至 +1.31% | 1,474.10 | 1,522.45 | +3.28% |
| J 花市广场 | 759.60 | 1,443.70 | 1,394.90 | -3.38% | 6/8 | -6.14% 至 -0.48% | 1,338.15 | 1,364.75 | +1.99% |
| K 溪谷栈桥 | 896.90 | 1,633.40 | 1,627.75 | -0.35% | 5/8 | -1.97% 至 +1.33% | 1,497.40 | 1,522.40 | +1.67% |
| L 海滨花街 | 803.45 | 1,643.50 | 1,599.85 | -2.66% | 4/8 | -4.08% 至 -1.22% | 1,409.50 | 1,411.00 | +0.11% |

按变化率保留两位小数判断方向。全部十二景中，两次均快的有 D 海岸、G 果园步道、E 阶地住宅。两次均慢的有 C 密林。结果方向改变或至少一次持平的有大型街区、河谷、林间营地、庭院、花市广场、海滨花街、溪谷栈桥、池畔聚落。

### 两批合并的完整档耗时

各景合并两批后，十二景中位耗时之和从 18,635.10 ms 到 18,527.30 ms，变化 -0.58%，R114 在 99/192 对中更快。每景每版合并 16 次读数后取中位数。单位为毫秒。先算百分比，再做显示舍入。

两批的中位耗时都下降的场景为海岸、阶地住宅、果园步道。两批都上升的场景为密林。其余场景随测量顺序改变了方向。

| 场景 | Classic | R113 | R114 | 变化 | 更快 |
| --- | ---: | ---: | ---: | ---: | ---: |
| A 河谷 | 705.8 | 1,307.0 | 1,321.3 | +1.10% | 6/16 |
| B 庭院 | 475.7 | 944.1 | 932.5 | -1.23% | 9/16 |
| C 密林 | 1,652.5 | 2,725.5 | 2,689.8 | -1.31% | 7/16 |
| D 海岸 | 475.3 | 947.4 | 952.6 | +0.56% | 8/16 |
| E 阶地住宅 | 676.1 | 1,469.9 | 1,457.0 | -0.88% | 10/16 |
| F 大型街区 | 2,194.4 | 2,274.4 | 2,185.2 | -3.92% | 11/16 |
| G 果园步道 | 1,105.2 | 1,865.6 | 1,838.1 | -1.47% | 9/16 |
| H 池畔聚落 | 624.4 | 1,216.4 | 1,216.9 | +0.04% | 9/16 |
| I 林间营地 | 815.4 | 1,480.0 | 1,505.9 | +1.75% | 8/16 |
| J 花市广场 | 743.6 | 1,391.2 | 1,381.3 | -0.70% | 8/16 |
| K 溪谷栈桥 | 903.4 | 1,551.8 | 1,561.3 | +0.61% | 6/16 |
| L 海滨花街 | 775.5 | 1,462.0 | 1,485.4 | +1.60% | 8/16 |

分批和合并得到的方向可能不同。密林两批分别慢 5.64%、0.62%，合并中位数却快 1.31%，逐对变化中位数为 +0.14%，16 对里只赢了 7 对。海岸两批分别快 1.18%、1.20%，合并中位数反而慢 0.56%，逐对中位数为 −0.16%。同一批中两版各取中位、合并十六次取中位、各对先算比例再取中位，三种算法的排序和取值不同。这两景都没有稳定加速证据。大型街区合并下降最多，但第一批没有下降。全体首批、复批的场景中位数之和分别只降 0.02%、0.08%。本轮保留局部受光调整，完整档性能仍待改善。

### 与 R32 同机交替实测

[四景历史基线对照](../../artifacts/PetitMaker-R114-history.webp)

两版均固定同一份存档、相机与时钟，晴天中景 1280 × 720。每景六对，合计 48 次。R114 相对 R32 的四景中位耗时之和变化 -11.53%，17/24 对更快。表中耗时单位为毫秒，负变化表示更快。此结论只覆盖这四个机位与本机的软件渲染。

| 场景 | R32 | R114 | 变化 | 更快 | 逐对中位变化 | 去一对范围 | 绘制次数 | 三角形 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| E 阶地住宅 | 1,607.40 | 1,388.05 | -13.65% | 4/6 | -12.75% | -13.89% 至 -13.40% | 79 / 65 | 146,597 / 95,179 |
| F 大型街区 | 3,026.25 | 2,092.90 | -30.84% | 6/6 | -31.61% | -32.20% 至 -29.47% | 279 / 157 | 2,181,441 / 327,794 |
| C 密林 | 2,353.70 | 2,639.60 | +12.15% | 1/6 | +14.90% | +9.08% 至 +15.28% | 64 / 52 | 444,483 / 321,679 |
| D 海岸 | 1,116.60 | 1,048.85 | -6.07% | 6/6 | -5.42% | -6.74% 至 -5.39% | 45 / 36 | 84,600 / 48,933 |

绘制次数与三角形各按 R32 / R114 排列。R32 海岸使用替代苔石模型，R114 保留存档原模型。另三景两端的替换记录均为空。旧版没有 remodel 开关，日照和天空填充参数也不同。两端地图和镜头一致，几何与受光工作量不同。所有 R114 对照帧均与正式高清中景 PNG 逐字节相同。

### 每对内的耗时变化

另外按每对中的先后顺序分开检查，降低批内运行时长漂移对判断的影响。每对先用 R114 耗时除以该对 R113 耗时，再减一并转为百分数。合并两批后按 R114 先画和后画各取八对，报告各自中位数，并列出全部十六对中位数与获胜对数。此表与十二景两版各自取中位数再相除的口径不同。两组同向也无法排除系统负载波动。

| 场景 | R114 先画 | R114 后画 | 十六对中位变化 | 更快对数 |
| --- | --- | --- | --- | --- |
| A 河谷 | +3.74% | +0.39% | +1.51% | 6/16 |
| B 庭院 | +2.18% | -5.34% | -0.97% | 9/16 |
| C 密林 | -0.35% | +2.52% | +0.14% | 7/16 |
| D 海岸 | +1.85% | -1.20% | -0.16% | 8/16 |
| E 阶地住宅 | -3.34% | +0.19% | -2.32% | 10/16 |
| F 大型街区 | -2.14% | -0.79% | -0.83% | 11/16 |
| G 果园步道 | +0.17% | -2.78% | -0.31% | 9/16 |
| H 池畔聚落 | -2.45% | +1.33% | -1.01% | 9/16 |
| I 林间营地 | -0.05% | +0.27% | -0.05% | 8/16 |
| J 花市广场 | -1.08% | +1.71% | +0.18% | 8/16 |
| K 溪谷栈桥 | -1.12% | +3.02% | +0.59% | 6/16 |
| L 海滨花街 | +2.13% | -0.93% | -0.13% | 8/16 |

### 分解首测的平均时间

提交阶段可能因驱动阻塞而延长，不能当成纯 JavaScript 耗时。时间单位均为毫秒。

| 场景 | R113 提交 | R114 提交 | R113 等待读回 | R114 等待读回 |
| --- | --- | --- | --- | --- |
| 河谷 | 6.06 | 14.04 | 1,466.52 | 1,491.79 |
| 庭院 | 4.12 | 4.50 | 1,015.31 | 923.83 |
| 密林 | 7.63 | 9.61 | 2,717.38 | 2,830.30 |
| 海岸 | 4.93 | 5.08 | 1,015.35 | 1,003.51 |
| 阶地住宅 | 5.81 | 11.31 | 1,502.65 | 1,469.00 |
| 大型街区 | 17.29 | 8.85 | 2,124.00 | 2,111.12 |
| 果园步道 | 5.04 | 5.75 | 1,891.81 | 1,877.56 |
| 池畔聚落 | 4.14 | 5.91 | 1,211.65 | 1,212.85 |
| 林间营地 | 6.79 | 6.26 | 1,533.90 | 1,509.53 |
| 花市广场 | 5.09 | 6.20 | 1,444.86 | 1,407.65 |
| 溪谷栈桥 | 9.58 | 6.85 | 1,639.80 | 1,644.85 |
| 海滨花街 | 4.56 | 3.04 | 1,590.29 | 1,617.74 |

### R114 尾部时间和资源

每组只有八次采样，最近秩的 P95 和 P99 均为该组最大值。吞吐为 1000 除以同步读回的平均毫秒数。加载和切换为单次观察，未隔离初次着色器编译。资源列为 Three.js 计数，不代表显存字节。未在真实显卡、手机或频繁编辑过程中测试。

| 场景 | 均值 ms | P95/P99 ms | 读回帧/秒 | 绘制调用 | 三角形 | 几何体 | 纹理 | 加载 ms | 切换 ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 1,505.83 | 2,184.30 | 0.66 | 71 | 126011 | 160 | 13 | 10358 | 208 |
| 庭院 | 928.33 | 988.50 | 1.08 | 55 | 72381 | 164 | 12 | 13291 | 9 |
| 密林 | 2,839.91 | 3,020.00 | 0.35 | 52 | 321679 | 161 | 12 | 18951 | 9 |
| 海岸 | 1,008.59 | 1,116.50 | 0.99 | 36 | 48933 | 126 | 11 | 6900 | 14 |
| 阶地住宅 | 1,480.31 | 1,567.90 | 0.68 | 65 | 95179 | 146 | 10 | 11517 | 13 |
| 大型街区 | 2,119.98 | 2,186.10 | 0.47 | 157 | 327794 | 371 | 15 | 44175 | 16 |
| 果园步道 | 1,883.31 | 2,051.10 | 0.53 | 54 | 139425 | 136 | 12 | 11224 | 17 |
| 池畔聚落 | 1,218.76 | 1,270.30 | 0.82 | 69 | 98186 | 153 | 12 | 10928 | 20 |
| 林间营地 | 1,515.79 | 1,736.20 | 0.66 | 80 | 119210 | 160 | 12 | 12112 | 10 |
| 花市广场 | 1,413.85 | 1,515.10 | 0.71 | 67 | 125445 | 147 | 12 | 10846 | 9 |
| 溪谷栈桥 | 1,651.70 | 1,870.50 | 0.61 | 82 | 147987 | 192 | 12 | 26526 | 16 |
| 海滨花街 | 1,620.78 | 1,841.20 | 0.62 | 49 | 100288 | 169 | 12 | 13433 | 11 |

## 六、工程验证与复现

固定帧与计时使用下列提交。拍摄脚本从编辑器工作树读取提交号。验证和归档脚本使用 0b574e27c4f2b456ef9312c607bcbdae4753c2b9。多智能体并行开展植被受光与雾色试验、证据整理和独立评审。开工时先复算 R113 试验版和留用版，结果 JSON 与已发布版本逐字节一致。增量包的基底与跨版本往返测试通过，十种异常输入均被拒绝。

| 用途 | 提交 |
| --- | --- |
| R51 Classic | e2a582f64681765fe6d34721b9de4ef37b0a43ae |
| R95 步行参考脚本 | bf787bf4d88289d8a371f60094aa9524104a827f |
| R32 历史对照 | c01fcff4de2ded228a35bcd7c82b1e838f383f8e |
| R113 留用版对照 | fa8a81ce250aa11c3987593cc082abbb07f17ae9 |
| R113 评审脚本 | b7c188858b6c37c21ae2a45de161c87f663f59f3 |
| 树木修改 | f6d95018 |
| R114 渲染版本 | 920905478ec86f51877a7d762885ce8aa4ed8db4 |

77 个测试文件中 527 项通过。另有两项树冠测量测试通过，复核取样边界和亮度差。旧版测量结果逐字节一致。类型检查、改动的 src 文件 ESLint 和生产构建通过。构建仍提示部分压缩后代码块超过 500 kB。评审页在 1350 × 880 和 375 × 770 两种视口下各验证 36 个机位、24 组滑动对比。同步转镜为 1920 × 1080，共 54 秒、216 帧。生产界面检查覆盖 22 个预设，按 Classic、HQ、Ultra、Classic 的顺序切换，四次都检查正面细节、步行入口和街景退出恢复。编辑器中的庭院和果园分别前进约 1.2 格和 1.2 格，退出相机误差为零。另有 25 种异常注入全部被拒绝，包括改动树种原顶点、种植矩阵、遮光表尺寸、像素、采样方式、片元程序和额外绑定。

### 恢复证据与复算

将 [R92 基底](../../artifacts/PetitMaker-R92-data.zip)、[R93 增量](../../artifacts/PetitMaker-R93-delta.zip)、[R94 增量](../../artifacts/PetitMaker-R94-delta.zip)、[R95 增量](../../artifacts/PetitMaker-R95-delta.zip)、[R96 增量](../../artifacts/PetitMaker-R96-delta.zip)、[R97 增量](../../artifacts/PetitMaker-R97-delta.zip)、[R98 增量](../../artifacts/PetitMaker-R98-delta.zip)、[R99 增量](../../artifacts/PetitMaker-R99-delta.zip)、[R100 增量](../../artifacts/PetitMaker-R100-delta.zip)、[R101 增量](../../artifacts/PetitMaker-R101-delta.zip)、[R102 增量](../../artifacts/PetitMaker-R102-delta.zip)、[R103 增量](../../artifacts/PetitMaker-R103-delta.zip)、[R104 增量](../../artifacts/PetitMaker-R104-delta.zip)、[R105 增量](../../artifacts/PetitMaker-R105-delta.zip)、[R106 增量](../../artifacts/PetitMaker-R106-delta.zip)、[R107 增量](../../artifacts/PetitMaker-R107-delta.zip)、[R108 增量](../../artifacts/PetitMaker-R108-delta.zip)、[R109 增量](../../artifacts/PetitMaker-R109-delta.zip)、[R110 增量](../../artifacts/PetitMaker-R110-delta.zip)、[R111 增量](../../artifacts/PetitMaker-R111-delta.zip)、[R112 增量](../../artifacts/PetitMaker-R112-delta.zip)、[R113 增量](../../artifacts/PetitMaker-R113-delta.zip)、[R114 增量](../../artifacts/PetitMaker-R114-delta.zip) 和[结果 JSON](../../artifacts/PetitMaker-R114-results.json)放入仓库的 artifacts 目录。以下 Bash 代码段在同一个 shell 中按顺序执行，从包含本报告的仓库根目录开始。使用 Python 3、Node 24、FFmpeg、ffprobe、项目依赖和支持硬链接的临时目录。复算只依赖归档和脚本，无需启动编辑器或重新评分。

归档有 797 个路径、614 份不同内容，其中 166 份复用旧包。复算结果与原 JSON 逐字节一致。重新生成 12 张图板及盲评材料，核对 24 段转镜摘要、四张步行图板和原尺寸补充观察的 24 张输入图片。附加的三个机位各含两版 Classic 和高清原图及相机记录。P7 和 P10 的原尺寸参考另存在 lens/refs 目录中，供附加图板复算。

~~~bash
set -eu
repo=$PWD
s="$repo/scripts/rendering"
a="$repo/artifacts"
base="$a/PetitMaker-R92-data.zip"
delta="$a/PetitMaker-R114-delta.zip"
previous=()
for n in {93..113}; do
  previous+=(--previous "$a/PetitMaker-R$n-delta.zip")
done
work=$(mktemp -d)
evidence="$work/evidence"
export REVIEW_ROOT="$evidence" SCENES="$evidence/twelve"
python3 "$s/check-review-delta.py"
python3 "$s/review-delta.py" verify "$base" "$delta" "${previous[@]}"
python3 "$s/review-delta.py" restore "$base" "$delta" "$evidence" "${previous[@]}"
node "$s/challenge-originals.mjs" "$evidence" 114
node "$s/verify-round114.mjs" "$evidence" >"$work/recompute.json"
cmp "$work/recompute.json" "$a/PetitMaker-R114-results.json"
for k in B G G-wide; do
  node "$s/lens102/check-pair.mjs" "$evidence/lens/"{113,114}"-$k-"{classic,hq}
  node "$s/lens102/board.mjs" "$k" 113 114 "$evidence/lens" "$evidence/lens/refs" "$work/$k.webp"
done
node "$s/verify-history102.mjs" "$evidence" "920905478ec86f51877a7d762885ce8aa4ed8db4" EFCD 114 >"$work/history.json"
python3 -B - "$work" <<'PYDATA'
import json, sys
from pathlib import Path
folder = Path(sys.argv[1])
result = json.loads((folder / "recompute.json").read_text())
assert result["history"] == json.loads((folder / "history.json").read_text())
PYDATA
mkdir "$work/artifacts"
(cd "$work" && node "$s/audit-lighting90.mjs" 114)
~~~

庭院和果园的附加观察窗的统计另外使用 NumPy 和 Pillow。以下命令仅在临时目录中链接归档内的全尺寸玩家参考。

~~~bash
mkdir -p "$work/stats/artifacts"
ln -s "$evidence/lens/refs" "$work/stats/artifacts/visual-regression"
OPENBLAS_NUM_THREADS=1 python3 -B "$s/lens102/lens_stats.py" "$work/stats" "$evidence/lens" 113 114 >"$work/play.json"
~~~

### 重建图板、盲评材料、视频与交互页

在新目录中重建，保留最初的证据。参考列使用归档的 640 × 360 单格。盲评图板的字节摘要依赖字体与图像库，本轮使用 Noto Sans CJK SC。视频需要 ffmpeg 和 ffprobe，交互检查需要 Playwright 与 Chromium。交互页支持四图、两种滑动对照、像素差定位和同步放大。

~~~bash
set -eu
rebuilt="$work/rebuilt"
mkdir "$rebuilt"
for name in audit51 audit113 audit114 audit-pairs114 audit-pairs114-reverse history114 isolated players extra-refs ratings twelve lens; do
  ln -s "$evidence/$name" "$rebuilt/$name"
done
for name in order blind-hashes native-order; do
  ln -s "$evidence/$name.json" "$rebuilt/$name.json"
done
mkdir -p "$rebuilt/trials114/probes/lens"
for n in 51 113 114; do
  ln -s "$evidence/trials114/probes/lens/$n" "$rebuilt/trials114/probes/lens/$n"
done
export REVIEW_ROOT="$rebuilt"
node "$s/audit-board.mjs" 114
node --test "$s/crowns112.test.mjs"
node "$s/crowns114.mjs" "$evidence" "$work/crowns.png"
cmp "$work/crowns.png" "$a/PetitMaker-R114-crowns.png"
node "$s/audit-board.mjs" 114 CDGK --close
for k in {A..L}; do
  cmp "$rebuilt/audit-board114/$k.json" "$evidence/audit-board114/$k.json"
done
CHECK_BLIND_HASHES=1 node "$s/blind-review.mjs" "$rebuilt" 114 "$work/blind" "$rebuilt/order.json"
node "$s/review95.mjs" --round=114 "$rebuilt" "$work/recompute.json" "$work/site"
node "$s/check-review95.mjs" --round=114 "$work/site/PetitMaker-R114-review.html"
node "$s/native-pairs114.mjs" "$rebuilt" "$work/native"
node "$s/lens-compare.mjs" "$evidence" 114 "$work/lens.html"
node "$s/check-lens-compare.mjs" "$work/lens.html" 114
node "$s/history-board102.mjs" "$rebuilt" "920905478ec86f51877a7d762885ce8aa4ed8db4" "$work/history.webp" 114
node "$s/audit-reel.mjs" 114 ABCDEFGHIJKL "$work/reel.mp4"
~~~

### 从归档重新整理公开证据

这一步可选。从还原目录按清单选取固定帧、原始计时、额外机位和遮光记录，再从重建图板提取玩家参考单格。ZIP 时间戳可能不同，以下核对归档成员的内容。

~~~bash
set -eu
python3 -B "$s/stage-round114.py" "$evidence" "$work/public"
node "$s/stage-reference114.mjs" "$rebuilt" "$work/public"
diff -qr "$evidence" "$work/public"
python3 "$s/review-delta.py" pack "$base" "$work/new-delta.zip" "$work/public" "${previous[@]}"
~~~

### 再次拍摄和正式计时

复拍需要两个已安装依赖的独立工作树。将绝对路径变量 prev 和 next 分别指向 fa8a81ce 和 92090547。在两个终端依次运行 npm run dev -- --host 127.0.0.1 --strictPort --port 5370 和 npm run dev -- --host 127.0.0.1 --strictPort --port 5371。拍摄脚本使用包含本报告的版本。历史对照另从渲染工作树读取固定摘要的 capture.mjs。复拍会产生新的计时与评审顺序，不能与归档原件混用。计时期间停下其他渲染、构建和测试。

~~~bash
set -eu
test "$(git -C "$prev" rev-parse HEAD)" = fa8a81ce250aa11c3987593cc082abbb07f17ae9
test "$(git -C "$next" rev-parse HEAD)" = 920905478ec86f51877a7d762885ce8aa4ed8db4
out="$work/recapture"
mkdir -p "$out/twelve"
for name in players extra-refs audit51 audit113; do
  ln -s "$evidence/$name" "$out/$name"
done
cp "$evidence"/twelve/?.json "$out/twelve/"
cp "$s/twelve-views.json" "$out/twelve/views.json"
export REVIEW_ROOT="$out" SCENES="$out/twelve"
export PREVIOUS_URL=http://127.0.0.1:5370 EDITOR_URL=http://127.0.0.1:5371
export NODE_DISABLE_COMPILE_CACHE=1 WIDTH=1280 HEIGHT=720 QUALITY=full WARM_SMALL=1 START_POSED=1 SAMPLES=1
t="$out/trials114"
mkdir -p "$t/source" "$t/probes/weather/114" "$t/probes/lens"
ln -s "$evidence/trials114/probes/weather/113" "$t/probes/weather/113"
for n in 51 113; do
  ln -s "$evidence/trials114/probes/lens/$n" "$t/probes/lens/$n"
done
cd "$next"
git diff --exit-code HEAD -- src public
git diff --exit-code 17e7b239 HEAD -- src/assets public src/config/catalog
node "$s/audit-saves.mjs" "$out/catalog"
for k in G C D K; do
  TRAIL_RENDERER_ROOT="$next" TRAIL_SOURCE="" STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_TRAIL=1 MODES=classic,hq TRAIL_VIEW_JSON="$(node -p "JSON.stringify(require('$s/trail-views95.json')['$k'])")" node "$s/capture.mjs" "$t/probes/lens/114" "$k" trail
done
node "$s/audit-board.mjs" 114 CDGK --close
mkdir -p "$out/lens"
for k in G B G-wide; do
  for mode in hq classic; do
    ln -s "$evidence/lens/113-$k-$mode" "$out/lens/113-$k-$mode"
    MODE="$mode" node "$s/lens102/capture.mjs" "$k" "$out/lens/114-$k-$mode"
  done
  node "$s/lens102/check-pair.mjs" "$out/lens/"{113,114}"-$k-"{classic,hq}
done
STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_SETTLE=1 MODES=classic,hq CHECK_ROADS=1 CHECK_LOD=1 MOVIE_VIEW=medium VIDEO_SECONDS=2 VIDEO_FPS=4 SWEEP=8 node "$s/capture.mjs" "$out/audit114" JBEFCGDKLHIA audit
node "$s/audit-board.mjs" 114
node "$s/audit-tree-geometry.mjs" --captures="$out/audit114" >"$out/trees.json"
STRICT_CATALOG=1 STRICT_NORMALS=1 MODES=classic,hq CHECK_SOURCE=1 node "$s/capture.mjs" "$out/first" EFBGACJKDLIH medium
cp "$out/first/"?-sources.json "$t/source/"
node "$s/audit-buried-batches.mjs" "$t/source"
node "$s/audit-local-terrain.mjs" "$t/source" >"$t/source/local.json"
node "$s/audit-margin-terrain.mjs" "$t/source" >"$t/source/margin.json"
STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_SETTLE=1 MODES=night,sunset,snow,ungraded,hq node "$s/capture.mjs" "$t/probes/weather/114" J focus
node "$s/audit-market-weather.mjs" "$t/probes/weather" 114
node "$s/blind-review.mjs" "$out" 114 "$out/blinded" "$out/order.json"
node "$s/native-pairs114.mjs" "$out" "$out/native"
node "$s/check-photo-walk.mjs"
TRAIL_UI=1 TRAIL_MAP=G TRAIL_VIEW_JSON="$(node -p "JSON.stringify(require('$s/trail-views95.json').G)")" node "$s/check-photo-walk.mjs"
CHECK_SETTLE=1 CHECK_ROADS=1 PAIRS=8 node "$s/audit-pairs.mjs" 114 "$prev" AFEGIBDJLKHC
CHECK_SETTLE=1 REVERSE_CLIENTS=1 PAIRS=8 node "$s/audit-pairs.mjs" 114 "$prev" FCDG
~~~

在相同端口重新启动两端服务后，按同一换序设置测余下八景。

~~~bash
cd "$next"
CHECK_SETTLE=1 REVERSE_CLIENTS=1 PAIRS=8 node "$s/audit-pairs.mjs" 114 "$prev" AEIBJLKH
~~~

### 复拍历史对照

正式计时结束后，在 5373 端口启动 R32 的干净工作树，绝对路径记为 OLD32。R114 保持使用 5371 端口。历史复测复用上面新拍的 R114 中景做校验，运行期间暂停其他渲染和构建。

~~~bash
set -eu
test "$(git -C "$OLD32" rev-parse HEAD)" = c01fcff4de2ded228a35bcd7c82b1e838f383f8e
node "$s/history-pairs102.mjs" "$out" "$OLD32" "$next" EFCD 114
node "$s/verify-history102.mjs" "$out" "920905478ec86f51877a7d762885ce8aa4ed8db4" EFCD 114 >"$out/history.json"
~~~

### 单独重做雾色计时

[独立试验补丁](../../artifacts/PetitMaker-R114-air.patch)基于 fa8a81ce。归档的原试验提交为 0413f0ce2efe108cdbfed1b0e7766ad7ff6a7e09。下列命令在单独工作树套用补丁并保留作者与时间。请先完成上面的正式计时，避免同时运行多个测试进程。另开终端在 fog 工作树启动 Vite，端口设为 5374。用新提交号核验新数据，原始证据中的提交号不变。

~~~bash
cd "$repo"
fog="$work/air"
git worktree add --detach "$fog" fa8a81ce250aa11c3987593cc082abbb07f17ae9
git -C "$fog" am --committer-date-is-author-date "$a/PetitMaker-R114-air.patch"
ln -s "$repo/node_modules" "$fog/node_modules"
~~~

~~~bash
cd "$fog"
export FOG_SHA=$(git rev-parse HEAD)
mkdir -p "$out/isolated"
ln -s "$out/audit51" "$out/isolated/audit51"
ln -s "$out/audit113" "$out/isolated/audit113"
ln -s "$out/audit113" "$out/isolated/audit114"
CHECK_SETTLE=1 CHECK_ROADS=1 PAIRS=6 REVIEW_ROOT="$out/isolated" EDITOR_URL=http://127.0.0.1:5374 node "$s/audit-pairs.mjs" 114 "$prev" CHG
cd "$repo"
node --input-type=module -e "import {checkPairs} from './scripts/rendering/verify-paired-cost.mjs';console.log(checkPairs(process.env.REVIEW_ROOT,114,'CHG',{count:6,trial:process.env.FOG_SHA}))"
~~~

另在干净的 R114 渲染工作树运行测试和生产构建。界面检查需要将生产构建通过 Vite preview 运行在 127.0.0.1 的 5187 端口，检查脚本从包含本报告的工作树读取。

~~~bash
cd "$next"
npm run test:run -- --fsModuleCache=false --maxWorkers=1 --testTimeout=180000 --hookTimeout=180000 src/__tests__/view/map3d src/__tests__/spec/interface/{one-view.test.tsx,scene-views.test.ts,scene-chrome.test.tsx}
node_modules/.bin/tsc -p src/__tests__/tsconfig.json
git diff --name-only -z c0681bd6 HEAD -- 'src/*.ts' 'src/*.tsx' | xargs -0 node_modules/.bin/eslint
npm run build
~~~

另开终端，在 next 工作树运行 npm run preview -- --host 127.0.0.1 --port 5187 --strictPort。回到原 shell 后执行以下检查。

~~~bash
cd "$next"
PROD_ROUND=114 node "$s/check-street-production.mjs"
cd "$repo"
~~~

本轮图板、视频、交互页、构建差分、结果和增量证据在当前云端工作区可用。完整网页 ZIP 在内存中打包并与 dist 逐文件验证，SHA-256 为 c0e55302acb163e2947bb4d2091fe18c207b2d6b9be0c5f32e791d60a08e5b5a。可从 [R92 构建基底](../../artifacts/PetitMaker-R92-web.zip) 和 [R114 构建差分](../../artifacts/PetitMaker-R114-web.zip.zst) 恢复，构建差分的校验值见下表。本轮通过硬链接复用了 408 个相同静态资源和 212 个相同的临时采集文件。本轮保留历史正式包和公开报告链接。工作区的旧实验和计时临时副本在比对归档字节、硬链接和本地引用后回收，历史核验请从下列完整基底与增量链恢复到新目录。归档回放对每个对象先解码再计算摘要，同一内容允许在只读临时目录共享硬链接。

~~~bash
set -eu
cd "$repo"
zstd -d --long=28 --patch-from=artifacts/PetitMaker-R92-web.zip artifacts/PetitMaker-R114-web.zip.zst -o "$work/PetitMaker-R114-web.zip"
sha256sum "$work/PetitMaker-R114-web.zip"
~~~

## 七、交付文件

| 文件 | MiB | SHA-256 |
| --- | --- | --- |
| PetitMaker-R114-B.webp | 0.68 | `b2aff82162b31c5d63f239ea9e59fdf05f5cf95decef6c38f3d1f4c06b133e8a` |
| PetitMaker-R114-G-wide.webp | 0.51 | `45923f3e5a9f4a8566c71b0c12a91a759a94e722ba02e051a46478d0cfd064db` |
| PetitMaker-R114-G.webp | 0.46 | `60cf92bd5249b29032cb97c419cfcc5bdf057d414d80cc3565edfccd7134d74b` |
| PetitMaker-R114-air.patch | 0.00 | `0719629f8c6f72ebe80e91c0d33d3d0c4cee92d13adef2789df1d3e07873beea` |
| PetitMaker-R114-crowns.png | 1.75 | `f3c5987cff316e5c576067bc86cedcd6cea9569ee378d199c8a1580cae9637fd` |
| PetitMaker-R114-delta.zip | 69.59 | `ab1f51d9083e3c9a7d31c944f1b79f1dd8c78e89d6bfdb04a0a0ee7db4c5c2c0` |
| PetitMaker-R114-history.webp | 1.50 | `035cda474a3950d8a5b66c64c4f2e56d080c26a4958e12d28fe9bdbe72524ac1` |
| PetitMaker-R114-lens.html | 8.48 | `b599aaed2ee955161dca57957373a4a39132ffffc44a999c99a38aba33f8eb0c` |
| PetitMaker-R114-lighting.png | 1.65 | `90e9cfeab7b73e23920715ab1421b5d6cd611c912ebea3323fc1b112f3d5f805` |
| PetitMaker-R114-reel.mp4 | 20.38 | `617179150899e05e70e536c6b7031942d388729cbdccb43425d27d8072f195aa` |
| PetitMaker-R114-results.json | 0.27 | `fb16f8f81adce6da273cd322c4171948d3e1916a71b52ffd224d8f830666dfbd` |
| PetitMaker-R114-review.html | 15.32 | `f4ad0e078ac51efe4003d326c55668eb4a31f358f49e1601b29941c5fc234e21` |
| PetitMaker-R114-web.zip.zst | 2.44 | `726b64edebe8eeb17af310c044e1e2eb99ef41548c446581a64b35790b216195` |

## 后续验证

下一轮先处理密林。相对 R32，绘制次数从 64 降到 52，三角形从 444,483 降到 321,679，耗时仍增加 12.15%。用同一密林近景和中景分别计量树冠深度投影、叶面着色和透明叠绘的开销，再以正反序计时复核。保持道路、树种、种植位置和图鉴模型，针对黄树的明暗边界、花树重复和路口接缝逐项做遮罩对照。大型街区、林间营地单独复查光影扣分。海岸和池畔继续观察折角岸线、瀑布底部暗带与白沫扩散。
