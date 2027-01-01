# R104　庭院入口、阶地回退与十二景完整档复测

十二景同口径盲评均分从 65.34 到 65.34。提高 0 景，下降 0 景，持平 12 景。最高为溪谷栈桥 70.87，最低为果园步道 60.41。0/12 达到 95 分。完整档首轮十二景的中位耗时之和变化 +1.02%，96 对中有 50 对更快。换序复测十二景变化 +0.30%，96 对中有 43 对更快。

六景在首次盲评中因草缘变平而失分，正式版已撤回那一项。保留了庭院门前石路的局部光照和太阳阴影采样调整。正式版 32 个高清机位中仅庭院的两个机位出现变化，四个步行机位与 R103 的 PNG 也逐字节相同。两位复评者都未辨认出稳定的画面改善，现阶段还不能通过视觉验收。

[交互评审页](../../artifacts/PetitMaker-R104-review.html) · [转镜对照](../../artifacts/PetitMaker-R104-reel.mp4) · [局部差异图](../../artifacts/PetitMaker-R104-lighting.png) · [实测数据](../../artifacts/PetitMaker-R104-results.json) · [构建](../../artifacts/PetitMaker-R104-web.zip)

## 一、十二景独立复评

四列依次为其他存档的玩家实机、R51 Classic、R103 高清、R104 高清。后三列固定同一存档、相机与时钟，渲染尺寸 1280 × 720。A 至 D 每景两机位，其余每景三机位，共 32 组。玩家图用来判断空间尺度、配色和质感，无法做逐像素配准。

正式评审材料将两版静图和对应转镜逐景随机分配到 X、Y 列，图板固定保留实机和原版两列。每景一张图板，每格 640 × 360，转镜每版两秒，每秒四帧，合计 24 段、192 帧。评审前未提供版本对应关系与历史分数。保留所有分项与文字理由。两版在本轮重评，不能与上一轮不同评审直接相减。四处沿用的步行视角单独列示，不纳入固定场景评分。

| 机位对照 | R103 | R104 | 分差 | R104 匿名列 | 评审首项建议 |
| --- | --- | --- | --- | --- | --- |
| [A 河谷](../../artifacts/visual-regression/audit-board104/A.webp) | 70.59 | 70.59 | +0.00 | Y | 让阶沿草皮略微垂下，柔化水底亮线，给树根和桥头增添接地细节。 |
| [B 庭院](../../artifacts/visual-regression/audit-board104/B.webp) | 60.59 | 60.59 | +0.00 | Y | 给石路加收边，细化花瓣与台阶，扩大入口暖光在地面的柔和过渡。 |
| [C 密林](../../artifacts/visual-regression/audit-board104/C.webp) | 61.00 | 61.00 | +0.00 | Y | 让部分叶片伸出树冠轮廓，调整同种树的侧枝、树冠高宽和叶团间隙，增加轻微风动。 |
| [D 海岸](../../artifacts/visual-regression/audit-board104/D.webp) | 66.74 | 66.74 | +0.00 | X | 分散近岸长条白浪，加强透明浅水下的纹理，降低沙面黄亮度并补船坞边角结构。 |
| [E 阶地住宅](../../artifacts/visual-regression/audit-board104/E.webp) | 63.50 | 63.50 | +0.00 | X | 加厚阶地草沿，柔化屋瓦和叶片的折面，拉开河水与草地的色差。 |
| [F 大型街区](../../artifacts/visual-regression/audit-board104/F.webp) | 66.50 | 66.50 | +0.00 | X | 细化树干根部和分枝，打破平顶树冠的重复轮廓，补充路肩草边。 |
| [G 果园步道](../../artifacts/visual-regression/audit-board104/G.webp) | 60.41 | 60.41 | +0.00 | Y | 给果实增加可见的短枝和遮挡，处理树根与路肩，适当降低机位展示林下细节。 |
| [H 池畔聚落](../../artifacts/visual-regression/audit-board104/H.webp) | 68.48 | 68.48 | +0.00 | Y | 让花树外围出现可辨花瓣与叶片，给直筒形树干补根部起伏，打散水帘下的白线。 |
| [I 林间营地](../../artifacts/visual-regression/audit-board104/I.webp) | 66.77 | 66.77 | +0.00 | Y | 给林木补根部、侧枝和树下低矮草叶，让土路边缘更松散，增强火苗摆动。 |
| [J 花市广场](../../artifacts/visual-regression/audit-board104/J.webp) | 61.30 | 61.30 | +0.00 | Y | 减弱石路对比，沿边铺收口石，柔化圆顶反光并用暖光突出摊位细节。 |
| [K 溪谷栈桥](../../artifacts/visual-regression/audit-board104/K.webp) | 70.87 | 70.87 | +0.00 | Y | 柔化河岸转角，补草皮厚度，减少树冠整齐叠层并加强落水泡沫的流动。 |
| [L 海滨花街](../../artifacts/visual-regression/audit-board104/L.webp) | 67.28 | 67.28 | +0.00 | Y | 保留沙草交界的自然碎边，降低石径的纹理反差和远海灰雾，增加花枝轻摆。 |

按九项指标加权，单项满分 10 分。每列分别排除不可见项，再以可见项的加权平均乘以 10，四舍五入到百分制小数点后两位。下表仅在两版均可见的场景内取分项平均。Classic 作为原始资产和构图基线，未参加匿名版本评分。

| 指标 | 权重 | 可见景数 | R103 | R104 |
| --- | --- | --- | --- | --- |
| 地形与草皮 | 15% | 12 | 6.39 | 6.39 |
| 植被与树木 | 20% | 12 | 6.21 | 6.21 |
| 水体与瀑布 | 15% | 12 | 6.60 | 6.60 |
| 建筑与物体 | 15% | 11 | 6.71 | 6.71 |
| 光照与阴影 | 15% | 12 | 6.83 | 6.83 |
| 色彩与材质 | 8% | 12 | 6.49 | 6.49 |
| 相机与空间 | 5% | 12 | 6.98 | 6.98 |
| 环境氛围 | 4% | 12 | 6.77 | 6.77 |
| 动态表现 | 3% | 12 | 6.01 | 6.01 |

两次盲评的共同基准 R103 在首次评审中为 70.93 分，在正式复评中为 65.34 分，说明不同评审对距玩家画面还有多远的判断本身约相差 5.6 分。两次各自保留同一批次的配对基线。正式复评中，密林两个机位看不到可以独立判断的建筑与物体，两列均按缺项重分权重。其余维度均有记录。两列九维评分逐项相同。

本轮的光照改动局限在门前。按玩家视角构图，中心区域只提高约 2.52 个亮度色阶，未使评审改变对整幅画面的判断。得分最低的果园步道和庭院更需要解决树冠和果实遮挡、树根接地、石路边缘和材质明暗关系。这些意见用于下一轮选题，保留原存档材质和放置记录。


## 二、沿用四处步行机位

从 3D 自由视角将画心对准路面、桥面或近岸水面，从“标定”选择“从这里逛”。R104 使用与 R103 相同的[起始视角](../../scripts/rendering/trail-views95.json)，独立选择落脚点。对照使用 R103 已归档的实拍，另保留 R51 在同一落脚点回放的原版照片。

逐项核对三版的投影和视图矩阵、存档物件数、镜头方向、时钟及落脚方案。眼高为站立面上方 1.3 格。R104 的两种模式共八次退出相机记录均还原，两版 Classic 在四处机位与 R51 的 PNG 逐字节相同。下表记录 R104 的三次选点查询，单位为毫秒，可能包含首次碰撞索引构建，不含绘制。像素差取 R103 和 R104 高清画面。

| 步行机位 | 眼位 x、y、z | 俯角 | Classic 三次 | 高清三次 | 变化像素 | 最大通道差 |
| --- | --- | --- | --- | --- | --- | --- |
| [C 密林](../../artifacts/visual-regression/audit-board104/C-trail.webp) | -23.24 / 1.38 / -19.72 | 6.40° | 85.70 / 20.20 / 26.00 | 2.20 / 1.10 / 9.00 | 0 | 0 |
| [D 海岸](../../artifacts/visual-regression/audit-board104/D-trail.webp) | -14.82 / 1.38 / 56.37 | 3.42° | 34.70 / 2.80 / 1.10 | 4.10 / 3.40 / 2.80 | 0 | 0 |
| [G 果园步道](../../artifacts/visual-regression/audit-board104/G-trail.webp) | -25.70 / 1.38 / -22.45 | 6.40° | 58.80 / 5.80 / 3.40 | 6.10 / 3.40 / 2.40 | 0 | 0 |
| [K 溪谷栈桥](../../artifacts/visual-regression/audit-board104/K-trail.webp) | -21.28 / 1.38 / -23.00 | 0.74° | 42.10 / 4.20 / 2.90 | 4.90 / 1.10 / 1.20 | 0 | 0 |

### 原尺寸补充观察

另一位独立评审查看八组原尺寸静帧。沿用阶地住宅、池畔聚落、溪谷栈桥近景，河谷中景，密林玩家构图，海岸与溪谷栈桥步行镜头。本轮把果园近景换成庭院玩家构图，以观察门前台阶和路口。每组含一张玩家参考和两版各自的高清画面。评审前分别打乱两版的顺序。这项观察只用于判断局部光照与空间层次，不重算正式成绩。


| 机位 | X / Y | 偏好 | 理由 | 主要问题 |
| --- | --- | --- | --- | --- |
| 阶地住宅近景 | R103 / R104 | 持平 | 台阶、路灯投影和草坡边缘的清晰度看不出差别。 | 坡面土层的深色条纹反复出现，草边像连续的尖齿。 |
| 河谷中景 | R104 / R103 | 持平 | 远处三级水帘的亮度和桥下水纹的层次相近。 | 远处草丛像零碎的亮点，和模糊的地表不太协调。 |
| 池畔聚落近景 | R104 / R103 | 持平 | 两图的水面亮纹、瀑布白沫和树影看起来一致。 | 下层瀑布左端与草岸交接处有突兀的深色三角缺口。 |
| 溪谷栈桥近景 | R103 / R104 | 持平 | 桥边水波、两层瀑布及右岸树影都看不出明显差异。 | 上游水面偏平，下游水纹密集，两者过渡生硬。 |
| 庭院玩家构图 | R104 / R103 | 持平 | 门灯暖光、屋瓦明暗和石路细节的观感相同。 | 路边的卵石被直线切断，石路像平铺在草上的贴图。 |
| 密林玩家构图 | R103 / R104 | 持平 | 金色树冠的高光和林下暗部层次没有明显差别。 | 多棵金色树冠呈相同的三层圆盘形，重复感强。 |
| 海岸步行 | R104 / R103 | 持平 | 近岸水线、沙面明暗和石头投影看起来一样。 | 海面像平直的色带，岸边浪花和湿沙层次较弱。 |
| 溪谷栈桥步行 | R104 / R103 | 持平 | 木桥扶手、树干纹理和远景雾色没有明显差异。 | 近处桥板木纹模糊，横向条带过于均匀。 |

## 三、原始材质与存档

图鉴及原资产对照 17e7b239 与 R51。十二份公开测试存档有 170 种条目、7,224 个放置项，其中有 3,908 个道路格、3,316 个模型实例。核对加载、Classic、高清、恢复 Classic 的记录，规范化临时 UUID 后保留引用关系。未将私人蓝图纳入公开测试证据。

核对 325 组模型、56 组树木数据、169 组受光绑定和 15 批道路，包含材质和纹理引用、模型顶点及法线、涂装、道路 UV、物件摆放和恢复状态。R103 与 R104 各 32 张固定机位 Classic 合计 64 张与 R51 的 PNG 字节一致。复算还校验 R51 的原始像素、相机和旧版资产绑定的固定摘要，避免两版一起改动仍被判为一致。

逐格核对 283,920 格地形，14 批地表被完全遮盖，3 批为大型街区的底层补面。每个存档按原版和高清两组进行核对，24 组地块检查各拒绝两项异常。下表中的高清变化像素是逐景所有正式机位的总数。它反映画面差异，资产身份由上述记录和原始摘要单独检查。

| 场景 | 物件组 | 树木流 | 受光绑定 | 道路批次 | 高清变化像素 | 最大差值 |
| --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 15 | 5 | 9 | 1 | 0 | 0 |
| 庭院 | 15 | 3 | 10 | 1 | 24,879 | 33 |
| 密林 | 12 | 5 | 9 | 1 | 0 | 0 |
| 海岸 | 8 | 1 | 5 | 0 | 0 | 0 |
| 阶地住宅 | 16 | 0 | 13 | 1 | 0 | 0 |
| 大型街区 | 151 | 12 | 37 | 5 | 0 | 0 |
| 果园步道 | 15 | 6 | 11 | 1 | 0 | 0 |
| 池畔聚落 | 16 | 5 | 12 | 1 | 0 | 0 |
| 林间营地 | 16 | 3 | 12 | 1 | 0 | 0 |
| 花市广场 | 25 | 5 | 21 | 1 | 0 | 0 |
| 溪谷栈桥 | 16 | 5 | 13 | 1 | 0 | 0 |
| 海滨花街 | 20 | 6 | 17 | 1 | 0 | 0 |

### J 花市广场

三个机位各三个铺装检查框合计 99,274 个像素，R104 高清与 R103 高清相差 0 个。近景另取门面、柜台、招牌、花坛、横路和路口六框，每种模式检查 131,309 个位置。两套区域有重叠，不能直接相加。各框均检查零差异，整帧变化点单列。

| 模式 | 全帧变化点 | 门面 | 柜台 | 招牌 | 花坛 | 横路 | 路口 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| night | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| sunset | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| snow | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ungraded | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| hq | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

## 四、庭院与果园的 Play 视角

[原尺寸滑动对比](../../artifacts/PetitMaker-R104-lens.html) · [庭院门廊](../../artifacts/PetitMaker-R104-B.webp) · [果园人物尺度](../../artifacts/PetitMaker-R104-G.webp) · [果园双树间距](../../artifacts/PetitMaker-R104-G-wide.webp)

三张附加图板使用玩家参考原图和两版各自进入 Play 后的实拍，分别校验同一机位的相机矩阵与存档摘要。两版 Classic 图像逐字节相同，合并展示。附加机位不参与盲评。

[庭院、阶地住宅和溪谷的原尺寸对比](../../artifacts/PetitMaker-R104-detail.png)按玩家参考、R51 Classic、R103、R104 排列。后三列九个裁片均核对过原图像素。玩家图为不同地图，保留构图供观察。

### 庭院门前的石路

B 和 J 共用的花园石面贴图自带浅色砖缝。庭院台阶与铺装间的原始空隙为 0.0825 格。保留笔直路口和原铺装边界。暖光只在原住宅门前同高度的原生铺装上生效，沿门前中心最亮，向侧边和交叉口衰减。沿用原石面颜色以及透明度。白天启用接触光和调色时，以当前住宅的实际朝向、位置和台阶宽度限制照射区域。自定义绘图、图案和预览外的材质不接收这项灯光。

从两版同机位的逆视图和投影矩阵将像素中心反投影到路面。按原铺装格与台阶外沿计算受光范围。多重采样与泛光的边界容差为画高乘以 0.008 向上取整再加 2 像素，单独统计。中心和两侧数值为窗口内全体像素的平均亮度变化，单位为 8 位色阶。路口一列只计交叉口窗口内变化的像素数，包含在同一帧统计中。

| 机位 | 全帧变化 | 石路内 | 容差内 | 范围外 | 中心 | 左侧 | 右侧 | 路口 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 中景 | 6,978 | 6,926 | 52 | 0 | +2.56 | -12.08 | -12.32 | 1,502 |
| 玩家构图 | 17,901 | 17,870 | 31 | 0 | +2.52 | -12.21 | -11.71 | 4,152 |
| 步行 | 74,605 | 74,556 | 49 | 0 | +2.47 | -12.21 | -12.27 | 15,543 |

三个机位的门板、两侧草地和远处路面四个控制区均为零变化。黄色圆柱是编辑器自身的步行站位标记。

### 阶地的露土宽度和边界起伏

回退后，阶地住宅与溪谷栈桥各三个高清机位的 PNG 均与 R103 逐字节相同。以下记录的两处断面用于检查是否恢复了原版草缘厚度。候选版的对应测量和评审结果单列在后文。

沿 R103 预选的无遮挡区间逐列取土色连续带。土色限定为红通道不低于绿通道减 3，绿通道大于蓝通道加 14。表内宽度为每列连续带的像素数中位数。相邻两列的边界高度差达到 2 像素记一次跳变。数据反映草土分界在图像中的变化，不能说明存档高度或世界空间尺寸发生变化。

| 场景 | 横向像素 | 有效列数 | 露土宽度 | 上缘跳变 | 下缘跳变 |
| --- | --- | ---: | ---: | ---: | ---: |
| 阶地住宅 | 80–277 | 198 → 198 | 32 → 32 | 20 → 20 | 11 → 11 |
| 溪谷栈桥 | 32–415 | 384 → 384 | 38 → 38 | 63 → 63 | 53 → 53 |

以下命令在第六节还原证据并重建对照图板后运行。原尺寸画面的复查使用含本报告的工作树中的原始图鉴文件。

~~~bash
cd "$repo"
node "$s/check-landing104.mjs" "$evidence" f3fc8e3812db6c9f30a0641fa199087663e4991e >"$work/landing.json"
node "$s/measure-terraces104.mjs" "$evidence" 103 104
node "$s/approach-board104.mjs" "$rebuilt" f3fc8e3812db6c9f30a0641fa199087663e4991e "$work/detail.png"
cmp "$work/detail.png" artifacts/PetitMaker-R104-detail.png
~~~

### 未采用的候选 R104a

第一次盲评有六景下降、六景持平，没有一景提高。R103 与候选的十二景均分分别为 70.93、70.40。六景减分全部来自权重 15% 的地形与草皮。候选压平了阶地草沿的起伏，露出的土带更宽，评审却更难看出草皮覆盖土层的厚度。因此从候选 `cbe2739c` 回退阶地着色和对应测试，正式渲染提交 `f3fc8e38` 沿用 R103 的阶地草沿，保留门前铺装受光和太阳阴影采样调整。

[庭院、阶地与溪谷局部图](../../artifacts/PetitMaker-R104-trial.png)及下表链接均指向未采用的版本。候选图中标为 R104 的一列对应这里的 R104a。玩家图来自不同地图，另三列使用同一存档、机位和时间。下表两版在第一次盲评中共同打分，与正式版的复评分开记录。

| 候选机位对照 | R103 得分 | R104a 得分 | 分差 | R103 单帧 ms | R104a 单帧 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| [A 河谷](../../artifacts/visual-regression/reject104/A.webp) | 74.83 | 74.08 | -0.75 | 1,451.0 | 1,387.1 |
| [B 庭院](../../artifacts/visual-regression/reject104/B.webp) | 66.88 | 66.88 | +0.00 | 1,318.4 | 1,292.8 |
| [C 密林](../../artifacts/visual-regression/reject104/C.webp) | 67.52 | 67.52 | +0.00 | 4,639.5 | 4,197.7 |
| [D 海岸](../../artifacts/visual-regression/reject104/D.webp) | 71.84 | 71.84 | +0.00 | 1,110.1 | 1,082.7 |
| [E 阶地住宅](../../artifacts/visual-regression/reject104/E.webp) | 70.09 | 68.74 | -1.35 | 2,815.9 | 1,936.0 |
| [F 大型街区](../../artifacts/visual-regression/reject104/F.webp) | 70.95 | 70.05 | -0.90 | 4,425.3 | 2,605.8 |
| [G 果园步道](../../artifacts/visual-regression/reject104/G.webp) | 67.64 | 67.64 | +0.00 | 3,701.7 | 4,086.8 |
| [H 池畔聚落](../../artifacts/visual-regression/reject104/H.webp) | 73.34 | 71.99 | -1.35 | 1,787.3 | 1,376.6 |
| [I 林间营地](../../artifacts/visual-regression/reject104/I.webp) | 72.96 | 72.36 | -0.60 | 1,597.6 | 1,518.3 |
| [J 花市广场](../../artifacts/visual-regression/reject104/J.webp) | 68.83 | 68.83 | +0.00 | 2,672.4 | 2,317.9 |
| [K 溪谷栈桥](../../artifacts/visual-regression/reject104/K.webp) | 75.27 | 73.77 | -1.50 | 1,964.4 | 1,874.1 |
| [L 海滨花街](../../artifacts/visual-regression/reject104/L.webp) | 71.06 | 71.06 | +0.00 | 1,670.8 | 1,548.7 |

时间取自各景完整档高清中景记录 `<场景代号>-medium-hq.json` 的 `times[0]`。每版每景仅一帧，两个批次的系统负载不同，没有交替采样。这里不计算耗时中位数、加速比或胜率，不能据此判断性能变化。完整档正式测试单独比较 R103 与最终 R104。

**按减分从多到少看原因**

| 场景 | 分差 | 候选画面的问题 |
| --- | ---: | --- |
| K 溪谷栈桥 | −1.50 | 近景左侧草顶过于平直，草皮下垂的厚度和毛边消失。 |
| E 阶地住宅 | −1.35 | 草顶和坡脚都收成细线，地层仍可辨，草皮显薄。 |
| H 池畔聚落 | −1.35 | 池后两级草台露土过于均匀，上下边缘少了变化。 |
| F 大型街区 | −0.90 | 近景右下的土层像等宽色带，与宽路的直边并排出现。 |
| A 河谷 | −0.75 | 河岸还保留立体感，但平滑的浅土带让上方草层显薄。 |
| I 林间营地 | −0.60 | 树后土坎上方连成暗直线，草皮厚薄变化减少。 |

**断面测量和原尺寸复核**

[断面测量脚本](../../scripts/rendering/measure-terraces104.mjs)在 1280 × 720 近景中逐列识别连续露土区。E 取横坐标 80 至 277，K 取 32 至 415。相邻列的边缘高度相差至少 2 像素记为一次跳变。下表从 R103 指向 R104a，宽度取每列可见土带的屏幕像素中位数，与地图地形高度无关。

| 机位 | 采样列 | 露土宽度 px | 坡顶跳变次数 | 坡脚跳变次数 |
| --- | ---: | ---: | ---: | ---: |
| 阶地住宅近景 | 198 | 32 → 36 | 20 → 0 | 11 → 2 |
| 溪谷栈桥近景 | 384 | 38 → 42 | 63 → 7 | 53 → 19 |

另一位评审独立查看八组原尺寸静帧。E 近景、K 近景和 K 步行更偏好 R103，原因是细碎草尖、垂下的草层和不规则的深色底边更容易表现厚度。H 近景的判断不同，评审偏好候选保留在瀑布两侧的连续浅土带。A 中景、B 与 C 的玩家构图、D 步行持平。补充观察不计入分数。E、K 的跳变减少与偏好下降同时出现，因此不能把跳变越少直接当作画质越好。

候选步行图板包括 [C 密林](../../artifacts/visual-regression/reject104/C-trail.webp)、[D 海岸](../../artifacts/visual-regression/reject104/D-trail.webp)、[G 果园步道](../../artifacts/visual-regression/reject104/G-trail.webp)、[K 溪谷栈桥](../../artifacts/visual-regression/reject104/K-trail.webp)。

[候选证据包](../../artifacts/PetitMaker-R104-trial.zip)收录 177 个文件及清单。manifest.json 的 sha256 记录包内文件，sameAsR103 记录另 63 个与 R103 相同的文件及其 SHA-256，按第六节恢复上一轮数据后可取得。候选渲染版本为 `cbe2739cfc57cff2375aecc84d3a354ee6dfc1da`。正式增量包、分数和交替计时只使用回退草缘后的版本。


### 同机位的整帧绘制量

从证据包 audit103 和 audit104 的逐帧记录中，对比 32 个高清机位的绘制调用、三角形、几何体和纹理数量。四项均相同的有 32 个机位，存在变化的有 0 个机位。整帧还包括地面和建筑，不能把这些变化直接归给树木。资源计数与图鉴资产身份分别检查。


### 树木间遮光

[遮光表校验](../../scripts/rendering/verify-grove97.mjs)逐一核对原模型顶点、变换摘要、采样器、绑定对象和已链接的着色器。通过独立的邻树配对算法复算每个字节，并校验 R92 保留的资产摘要。共 11 张表，1,096,128 字节，2,567 个方向通道非零。树木顶点共有 21 处绑定。


### 局部变化

下表沿用上轮七个 400 × 200 像素观察窗，并在[机位清单](../../scripts/rendering/details104.mjs)中增加庭院玩家构图的门前石路和路口，左上角坐标为 (456, 286)。本轮新增的窗口按 R103 原图预先选定。果园近景和花市侧景继续用于局部观察。明度按 RGB 三通道乘以 0.2126、0.7152、0.0722 求和。离线页的差异图从无损 PNG 取每 2 × 2 区域的最大通道差，WebP 只用作查看。

| 机位 | 变化点 | 通道差至少 8 | 最大通道差 | 明度均值变化 |
| --- | --- | --- | --- | --- |
| B-player | 17901 | 4371 | 33 | -0.741 |
| E-focus | 0 | 0 | 0 | +0.000 |
| A-medium | 0 | 0 | 0 | +0.000 |
| H-focus | 0 | 0 | 0 | +0.000 |
| K-focus | 0 | 0 | 0 | +0.000 |
| G-focus | 0 | 0 | 0 | +0.000 |
| C-player | 0 | 0 | 0 | +0.000 |
| J-side | 0 | 0 | 0 | +0.000 |

### 同机位画面统计

逐帧从无损 PNG 计算，结果 JSON 中的 metrics 包含 36 个机位、三版共 108 帧。每帧提供 RGB、明度、HSV 饱和度的 16 档直方图。下表只对正式机位求等权平均，同一格按 R103 / R104 排列。局部对比为水平和竖直两侧邻点的平均绝对明度差。边缘指横纵两侧差构成的向量长度至少 24。高频残差是中心与上下左右均值的绝对差。绿色占比指 G 同时高出 R、B 超过 8 的像素比例，无法直接换算植被覆盖。未按画面明暗推断实际阴影覆盖，也未对不同存档的玩家图套用像素相似度评分。

| 场景 | 平均明度 | 平均饱和度 % | 局部对比 | 边缘 % | 高频残差 | 绿色 % |
| --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 138.288 / 138.288 | 46.513 / 46.513 | 5.539 / 5.539 | 9.850 / 9.850 | 1.809 / 1.809 | 74.469 / 74.469 |
| 庭院 | 151.154 / 151.108 | 41.175 / 41.183 | 5.972 / 5.963 | 12.323 / 12.308 | 1.929 / 1.928 | 69.244 / 69.245 |
| 密林 | 124.780 / 124.780 | 47.305 / 47.305 | 7.186 / 7.186 | 12.801 / 12.801 | 2.508 / 2.508 | 55.581 / 55.581 |
| 海岸 | 162.215 / 162.215 | 41.955 / 41.955 | 4.232 / 4.232 | 6.404 / 6.404 | 1.342 / 1.342 | 43.931 / 43.931 |
| 阶地住宅 | 146.995 / 146.995 | 40.016 / 40.016 | 4.863 / 4.863 | 8.839 / 8.839 | 1.653 / 1.653 | 63.870 / 63.870 |
| 大型街区 | 140.696 / 140.696 | 47.367 / 47.367 | 6.343 / 6.343 | 12.185 / 12.185 | 2.233 / 2.233 | 52.064 / 52.064 |
| 果园步道 | 113.179 / 113.179 | 46.978 / 46.978 | 5.671 / 5.671 | 8.973 / 8.973 | 1.917 / 1.917 | 66.542 / 66.542 |
| 池畔聚落 | 138.520 / 138.520 | 44.290 / 44.290 | 5.515 / 5.515 | 9.684 / 9.684 | 1.766 / 1.766 | 72.695 / 72.695 |
| 林间营地 | 127.808 / 127.808 | 47.258 / 47.258 | 5.557 / 5.557 | 9.249 / 9.249 | 1.939 / 1.939 | 72.176 / 72.176 |
| 花市广场 | 145.894 / 145.894 | 38.252 / 38.252 | 8.544 / 8.544 | 18.342 / 18.342 | 2.713 / 2.713 | 47.667 / 47.667 |
| 溪谷栈桥 | 137.943 / 137.943 | 44.656 / 44.656 | 5.629 / 5.629 | 9.746 / 9.746 | 1.918 / 1.918 | 67.167 / 67.167 |
| 海滨花街 | 152.438 / 152.438 | 38.076 / 38.076 | 6.463 / 6.463 | 12.518 / 12.518 | 2.131 / 2.131 | 44.401 / 44.401 |

## 五、完整档性能

Chromium 的 ANGLE Vulkan SwiftShader 软件光栅化，1280 × 720，时钟固定为 2 秒，完整档，Ultra 关闭。渲染后同步读回一个像素，单位为毫秒，越短越好。Classic 为上版恢复原版后采样，并与 R51 对照。读回等待包含队列与驱动成本，不能代表实体显卡帧率。

### 果树遮光分支单项试验

在 R103 上应用 `patches/screen.patch`，保留原有图鉴网格和受光公式。试验将果树的两个条件分支改为用 step 生成权重，先计算叶面折叠的遮光修正，再让银杏的二次遮光权重归零。候选补丁的 SHA-256 为 `74e0d756910666cc4e33671e44cdeb325b2a5fc8fc324322864d629015ab5ff0`。

海岸、密林、果园和花市分别实拍高清中景。四张 PNG 与 R103 对应机位逐字节相同。海岸、密林、果园各计六对高清和六次 Classic，共 54 次。花市仅用于检查画面。三景高清中位耗时之和变化 -0.93%，6/18 对更快。单项试验独立计时，不计入后面的十二景正式统计。

| 场景 | Classic | R103 | 候选 | 变化 | 更快对数 | 去一对范围 |
| --- | --- | --- | --- | --- | --- | --- |
| D 海岸 | 481.25 | 971.70 | 991.15 | +2.00% | 2/6 | -2.73% 至 +7.02% |
| C 密林 | 1,715.40 | 2,879.85 | 2,822.85 | -1.98% | 2/6 | -5.12% 至 +1.32% |
| G 果园步道 | 1,093.40 | 1,973.05 | 1,956.70 | -0.83% | 2/6 | -5.59% 至 +4.30% |

### 太阳阴影采样单项试验

另在相同 R103 上独立应用 `patches/solar.patch`，用布尔向量选取相邻的深度通道，保留九点采样和滤波权重。补丁的 SHA-256 为 `42c8bc90db584662a647de7d6f37532505f68ee7474f77c1b7d865a5393a29d0`。海岸、密林、果园和花市的高清中景 PNG 均与 R103 逐字节相同。

海岸、密林和果园另计 54 次，花市只检查画面。三景高清中位耗时之和变化 -2.48%，10/18 对更快。这组试验单独启动服务。两组试验都以原 R103 为基线，耗时变化不能相加。

| 场景 | Classic | R103 | 候选 | 变化 | 更快对数 | 去一对范围 |
| --- | --- | --- | --- | --- | --- | --- |
| D 海岸 | 462.50 | 1,090.80 | 1,061.05 | -2.73% | 3/6 | -4.78% 至 -0.66% |
| C 密林 | 1,755.30 | 2,799.05 | 2,727.30 | -2.56% | 3/6 | -4.35% 至 -0.72% |
| G 果园步道 | 1,169.05 | 2,007.30 | 1,962.65 | -2.22% | 4/6 | -4.47% 至 +0.08% |

第一项试验将芒果、苹果和李树的背光条件改为数值遮罩。三景各有两对更快，去一对区间全部跨零。以每对变化率的中位数计，三景都更慢，未合入这项改动。原版受光选择和纹理均保持不变。

第二项试验把太阳阴影四次纹理读取中的通道选择改为布尔向量选择，只有走备用路径时才计算边界索引。保留原有九个深度比较及权重。四种中心奇偶组合的取样核测试通过，三景的中位耗时均下降。海岸、密林去掉任意一对结果仍同向，故在本轮采用这项优化。海岸逐对变化随测量顺序在约正负 8% 之间波动，六对内各胜三次。三景共 10/18 对更快。本轮的完整档基准同时包含庭院门前受光改动，不能用来单独估算阴影优化的收益。


### R104 与 R103 交替采样

每景停稳后采八对高清，再采八次 Classic，首轮共 288 个计时。第二轮交换浏览器启动顺序和每景首对的测量次序。换序首批为大型街区、密林、海岸与果园，共 96 次。另八景也预先安排复测，共 192 次，全部正式计时共 576 次。首轮十二景的中位耗时之和变化 +1.02%，96 对中有 50 对更快。换序复测十二景变化 +0.30%，96 对中有 43 对更快。

第一批四景中位耗时之和变化为 +2.38% 和 +0.15%。另八景变化为 +0.08% 和 +0.40%。后八景使用独立进程复测，结果见 followup。合并的复测数据见 allReverse。

首测 Classic、R103、R104 的场景中位耗时之和分别为 11,333.30、18,962.40、19,156.05 毫秒。十二景换序复测分别为 10,973.10、18,630.55、18,686.65 毫秒。首测中位耗时下降的有 庭院、果园步道、池畔聚落、林间营地、花市广场、海滨花街。增加的有 河谷、密林、海岸、阶地住宅、大型街区、溪谷栈桥。“去一对范围”逐一去掉一对再重算变化率。若范围不跨零，表示这批数据的变化方向对单个样本不敏感，不能排除跨批次调度波动。

| 场景 | Classic | R103 | R104 | 变化 | 更快对数 | 去一对范围 | 复测 R103 | 复测 R104 | 复测变化 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A 河谷 | 710.10 | 1,396.10 | 1,518.00 | +8.73% | 3/8 | +2.63% 至 +15.03% | 1,329.05 | 1,390.70 | +4.64% |
| B 庭院 | 482.80 | 951.00 | 906.85 | -4.64% | 5/8 | -5.31% 至 -3.97% | 921.80 | 932.35 | +1.14% |
| C 密林 | 1,646.25 | 2,638.30 | 2,651.60 | +0.50% | 4/8 | -0.79% 至 +1.80% | 2,610.30 | 2,599.65 | -0.41% |
| D 海岸 | 457.10 | 981.15 | 1,060.15 | +8.05% | 3/8 | +6.02% 至 +10.05% | 973.90 | 936.25 | -3.87% |
| E 阶地住宅 | 733.75 | 1,606.95 | 1,619.10 | +0.76% | 4/8 | -2.55% 至 +4.23% | 1,390.25 | 1,434.75 | +3.20% |
| F 大型街区 | 2,159.75 | 2,125.35 | 2,220.20 | +4.46% | 2/8 | +2.20% 至 +6.74% | 2,023.00 | 2,067.70 | +2.21% |
| G 果园步道 | 1,201.85 | 2,024.60 | 2,022.10 | -0.12% | 2/8 | -1.05% 至 +0.81% | 1,856.80 | 1,871.30 | +0.78% |
| H 池畔聚落 | 723.15 | 1,289.00 | 1,259.25 | -2.31% | 5/8 | -2.89% 至 -1.72% | 1,297.10 | 1,313.30 | +1.25% |
| I 林间营地 | 813.05 | 1,497.55 | 1,475.40 | -1.48% | 6/8 | -2.12% 至 -0.83% | 1,485.10 | 1,508.20 | +1.56% |
| J 花市广场 | 733.15 | 1,377.85 | 1,369.20 | -0.63% | 5/8 | -1.83% 至 +0.60% | 1,406.30 | 1,408.75 | +0.17% |
| K 溪谷栈桥 | 873.80 | 1,588.80 | 1,598.50 | +0.61% | 5/8 | -0.87% 至 +2.09% | 1,837.10 | 1,754.40 | -4.50% |
| L 海滨花街 | 798.55 | 1,485.75 | 1,455.70 | -2.02% | 6/8 | -4.38% 至 +0.41% | 1,499.85 | 1,469.30 | -2.04% |

全部十二景中，两次均快的有 L 海滨花街。两次均慢的有 F 大型街区、A 河谷、E 阶地住宅。结果方向改变或至少一次持平的有 密林、海岸、果园步道、林间营地、庭院、花市广场、溪谷栈桥、池畔聚落。

将每景两批各八对数据合并后，分别取各版 16 次耗时的中位数，再把十二景相加。R103 为 18,786.60 ms，R104 为 18,832.65 ms，变化 +0.25%。192 对中 93 对更快。河谷两批均慢，且逐对变化的中位数为 +5.79%。阶地住宅合并中位耗时增加 5.77%，逐对变化中位数为 +0.72%，16 对中更快 8 对。大型街区 16 对中仅 5 对更快。三景都需要进一步排查。海滨花街两批各约快 2%，16 对中 11 对更快。海岸和密林的两批变化方向相反，尚不能确认它们相对 R103 有稳定改善。

单测阴影通道选择得到的收益没有在完整场景里稳定复现。下一轮应在同一份高清代码中单独切换阴影和门前光照两项，避免把它们和批次间漂移混在一起。

### 两批合并的完整档耗时

表中单位为毫秒。两版的列分别取 16 帧中位数，变化率在四舍五入前计算。

| 场景 | R103 | R104 | 变化 | 更快对数 |
| --- | ---: | ---: | ---: | ---: |
| A 河谷 | 1358.5 | 1426.0 | +4.97% | 5/16 |
| B 庭院 | 942.6 | 919.4 | -2.47% | 8/16 |
| C 密林 | 2628.7 | 2619.6 | -0.34% | 5/16 |
| D 海岸 | 979.6 | 961.8 | -1.81% | 9/16 |
| E 阶地住宅 | 1414.3 | 1495.9 | +5.77% | 8/16 |
| F 大型街区 | 2080.2 | 2122.8 | +2.05% | 5/16 |
| G 果园步道 | 1958.4 | 1948.9 | -0.49% | 7/16 |
| H 池畔聚落 | 1289.2 | 1282.6 | -0.51% | 7/16 |
| I 林间营地 | 1489.1 | 1504.9 | +1.06% | 7/16 |
| J 花市广场 | 1383.2 | 1386.0 | +0.21% | 10/16 |
| K 溪谷栈桥 | 1763.1 | 1698.9 | -3.64% | 11/16 |
| L 海滨花街 | 1499.8 | 1465.9 | -2.26% | 11/16 |

### 与 R32 同机交替实测

[四景历史基线对照](../../artifacts/PetitMaker-R104-history.webp)

两版均固定同一份存档、相机与时钟，晴天中景 1280 × 720。每景六对，合计 48 次。R104 相对 R32 的四景中位耗时之和变化 -12.59%，18/24 对更快。表中耗时单位为毫秒，负变化表示更快。此结论只覆盖这四个机位与本机的软件渲染。

| 场景 | R32 | R104 | 变化 | 更快 | 逐对中位变化 | 去一对范围 | 绘制次数 | 三角形 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| E 阶地住宅 | 1,935.00 | 1,642.35 | -15.12% | 6/6 | -17.07% | -18.46% 至 -11.71% | 79 / 65 | 146,597 / 95,179 |
| F 大型街区 | 3,160.95 | 2,123.05 | -32.84% | 6/6 | -32.00% | -34.65% 至 -30.94% | 279 / 157 | 2,181,441 / 327,794 |
| C 密林 | 2,296.70 | 2,692.45 | +17.23% | 0/6 | +16.21% | +15.04% 至 +19.45% | 64 / 52 | 444,483 / 321,679 |
| D 海岸 | 1,120.40 | 983.80 | -12.19% | 6/6 | -11.28% | -13.05% 至 -11.32% | 45 / 36 | 84,600 / 48,933 |

绘制次数与三角形各按 R32 / R104 排列。R32 海岸使用替代苔石模型，R104 保留存档原模型。另三景两端的替换记录均为空。旧版没有 remodel 开关，日照和天空填充参数也不同。两端地图和镜头一致，几何与受光工作量不同。所有 R104 对照帧均与正式高清中景 PNG 逐字节相同。


### 每对内的耗时变化

另外按每对中的先后顺序分开检查，降低批内运行时长漂移对判断的影响。每对先用 R104 耗时除以该对 R103 耗时，再减一并转为百分数。合并两批后按 R104 先画和后画各取八对，报告各自中位数，并列出全部十六对中位数与获胜对数。此表与十二景两版各自取中位数再相除的口径不同。两组同向也无法排除系统负载波动。

| 场景 | R104 先画 | R104 后画 | 十六对中位变化 | 更快对数 |
| --- | --- | --- | --- | --- |
| A 河谷 | +3.91% | +5.79% | +5.79% | 5/16 |
| B 庭院 | +0.03% | +0.08% | +0.08% | 8/16 |
| C 密林 | +1.40% | +0.22% | +0.66% | 5/16 |
| D 海岸 | +1.83% | -2.39% | -1.20% | 9/16 |
| E 阶地住宅 | -1.63% | +3.38% | +0.72% | 8/16 |
| F 大型街区 | +4.44% | +0.18% | +0.56% | 5/16 |
| G 果园步道 | +0.16% | +1.02% | +1.02% | 7/16 |
| H 池畔聚落 | +2.00% | -1.47% | +0.77% | 7/16 |
| I 林间营地 | +0.14% | +0.75% | +0.53% | 7/16 |
| J 花市广场 | +0.05% | -1.31% | -0.88% | 10/16 |
| K 溪谷栈桥 | -1.75% | -3.92% | -2.22% | 11/16 |
| L 海滨花街 | -1.84% | -1.98% | -1.95% | 11/16 |

### 分解首测的平均时间

提交阶段可能因驱动阻塞而延长，不能当成纯 JavaScript 耗时。时间单位均为毫秒。

| 场景 | R103 提交 | R104 提交 | R103 等待读回 | R104 等待读回 |
| --- | --- | --- | --- | --- |
| 河谷 | 6.83 | 11.16 | 1,467.55 | 1,508.36 |
| 庭院 | 4.91 | 3.72 | 943.28 | 919.49 |
| 密林 | 3.86 | 4.35 | 2,635.36 | 2,649.01 |
| 海岸 | 2.96 | 2.99 | 1,051.94 | 1,082.15 |
| 阶地住宅 | 6.49 | 22.04 | 1,625.44 | 1,582.03 |
| 大型街区 | 13.04 | 12.01 | 2,231.61 | 2,239.46 |
| 果园步道 | 6.79 | 6.28 | 2,013.71 | 2,044.05 |
| 池畔聚落 | 10.05 | 6.49 | 1,272.86 | 1,249.86 |
| 林间营地 | 5.19 | 8.16 | 1,521.14 | 1,516.33 |
| 花市广场 | 5.47 | 6.46 | 1,379.84 | 1,382.84 |
| 溪谷栈桥 | 3.92 | 4.84 | 1,614.28 | 1,635.45 |
| 海滨花街 | 5.38 | 4.48 | 1,502.06 | 1,458.40 |

### R104 尾部时间和资源

每组只有八次采样，最近秩的 P95 和 P99 均为该组最大值。吞吐为 1000 除以同步读回的平均毫秒数。加载和切换为单次观察，未隔离初次着色器编译。资源列为 Three.js 计数，不代表显存字节。未在真实显卡、手机或频繁编辑过程中测试。

| 场景 | 均值 ms | P95/P99 ms | 读回帧/秒 | 绘制调用 | 三角形 | 几何体 | 纹理 | 加载 ms | 切换 ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 1,519.52 | 1,694.20 | 0.66 | 71 | 126011 | 160 | 13 | 11134 | 363 |
| 庭院 | 923.21 | 1,002.80 | 1.08 | 55 | 72381 | 164 | 12 | 10119 | 18 |
| 密林 | 2,653.36 | 2,720.00 | 0.38 | 52 | 321679 | 161 | 12 | 31063 | 30 |
| 海岸 | 1,085.14 | 1,266.70 | 0.92 | 36 | 48933 | 126 | 11 | 6481 | 12 |
| 阶地住宅 | 1,604.06 | 1,815.70 | 0.62 | 65 | 95179 | 146 | 10 | 14192 | 9 |
| 大型街区 | 2,251.47 | 2,491.90 | 0.44 | 157 | 327794 | 371 | 15 | 39134 | 16 |
| 果园步道 | 2,050.33 | 2,284.10 | 0.49 | 54 | 139425 | 136 | 12 | 10787 | 10 |
| 池畔聚落 | 1,256.35 | 1,296.00 | 0.80 | 69 | 98186 | 153 | 12 | 10791 | 9 |
| 林间营地 | 1,524.49 | 1,791.30 | 0.66 | 80 | 119210 | 160 | 12 | 12530 | 16 |
| 花市广场 | 1,389.30 | 1,571.10 | 0.72 | 67 | 125445 | 147 | 12 | 10330 | 12 |
| 溪谷栈桥 | 1,640.29 | 1,914.90 | 0.61 | 82 | 147987 | 192 | 12 | 16410 | 8 |
| 海滨花街 | 1,462.88 | 1,510.60 | 0.68 | 49 | 100288 | 169 | 12 | 21927 | 9 |

## 六、工程验证与复现

固定帧与计时使用下列提交。拍摄脚本从编辑器工作树读取提交号。验证和归档脚本使用 571cccc3b84195bfcf5569d2785bbac4cb0d8279。多智能体并行开展单项试验、证据整理和独立评审。另用本轮脚本复算 R103，结果 JSON 与已发布版本逐字节一致。增量包的基底与跨版本往返测试通过，十种异常输入均被拒绝。

| 用途 | 提交 |
| --- | --- |
| R51 Classic | e2a582f64681765fe6d34721b9de4ef37b0a43ae |
| R95 步行参考脚本 | bf787bf4d88289d8a371f60094aa9524104a827f |
| R32 历史对照 | c01fcff4de2ded228a35bcd7c82b1e838f383f8e |
| R103 对照 | 813835ff2af1143c284258e003f675976bc7daef |
| R103 评审脚本 | 304352d4d8423f95e667f7cecc33c405b7338fd2 |
| 果树遮光分支单项试验 | b6b7d9d557e56b427fb2591b62b308e34e81575b |
| 太阳阴影采样单项试验 | 4c2852950419a6507863ed31c542cb7590ba6d77 |
| R104 渲染版本 | f3fc8e3812db6c9f30a0641fa199087663e4991e |

73 个测试文件中 504 项通过。类型检查、改动文件的 ESLint 和生产构建通过。构建仍提示部分压缩后代码块超过 500 kB。评审页在 1350 × 880 和 375 × 770 两种视口下各验证 36 个机位、24 组滑动对比。同步转镜为 1920 × 1080，共 54 秒、216 帧。生产界面检查覆盖 22 个预设，按 Classic、HQ、Ultra、Classic 的顺序切换，四次都检查正面细节、步行入口和街景退出恢复。编辑器中的庭院和果园分别前进约 1.2 格和 1.2 格，退出相机误差为零。另有 21 种异常注入全部被拒绝，包括改动树种原顶点、种植矩阵、遮光表尺寸、像素、采样方式、片元程序和额外绑定。

### 恢复证据与复算

将 [R92 基底](../../artifacts/PetitMaker-R92-data.zip)、[R93 增量](../../artifacts/PetitMaker-R93-delta.zip)、[R94 增量](../../artifacts/PetitMaker-R94-delta.zip)、[R95 增量](../../artifacts/PetitMaker-R95-delta.zip)、[R96 增量](../../artifacts/PetitMaker-R96-delta.zip)、[R97 增量](../../artifacts/PetitMaker-R97-delta.zip)、[R98 增量](../../artifacts/PetitMaker-R98-delta.zip)、[R99 增量](../../artifacts/PetitMaker-R99-delta.zip)、[R100 增量](../../artifacts/PetitMaker-R100-delta.zip)、[R101 增量](../../artifacts/PetitMaker-R101-delta.zip)、[R102 增量](../../artifacts/PetitMaker-R102-delta.zip)、[R103 增量](../../artifacts/PetitMaker-R103-delta.zip)、[R104 增量](../../artifacts/PetitMaker-R104-delta.zip) 和[结果 JSON](../../artifacts/PetitMaker-R104-results.json)放入仓库的 artifacts 目录。以下 Bash 代码段在同一个 shell 中按顺序执行，从包含本报告的仓库根目录开始。使用 Python 3、Node 24、项目依赖和支持硬链接的临时目录。复算只依赖归档和脚本，无需启动编辑器或重新评分。

归档有 836 个路径、588 份不同内容，其中 297 份复用旧包。复算结果与原 JSON 逐字节一致。重新生成 12 张图板及盲评材料，核对 24 段转镜摘要、四张步行图板和原尺寸补充观察的 24 张输入图片。附加的三个机位各含两版 Classic 和高清原图及相机记录。P7 和 P10 的原尺寸参考另存在 lens/refs 目录中，供附加图板复算。

~~~bash
set -eu
repo=$PWD
s="$repo/scripts/rendering"
a="$repo/artifacts"
base="$a/PetitMaker-R92-data.zip"
delta="$a/PetitMaker-R104-delta.zip"
previous=()
for n in {93..103}; do
  previous+=(--previous "$a/PetitMaker-R$n-delta.zip")
done
work=$(mktemp -d)
evidence="$work/evidence"
export REVIEW_ROOT="$evidence" SCENES="$evidence/twelve"
python3 "$s/check-review-delta.py"
python3 "$s/review-delta.py" verify "$base" "$delta" "${previous[@]}"
python3 "$s/review-delta.py" restore "$base" "$delta" "$evidence" "${previous[@]}"
node "$s/challenge-originals.mjs" "$evidence" 104
node "$s/verify-round104.mjs" "$evidence" >"$work/recompute.json"
cmp "$work/recompute.json" "$a/PetitMaker-R104-results.json"
for k in B G G-wide; do
  node "$s/lens102/check-pair.mjs" "$evidence/lens/"{103,104}"-$k-"{classic,hq}
  node "$s/lens102/board.mjs" "$k" 103 104 "$evidence/lens" "$evidence/lens/refs" "$work/$k.webp"
done
for k in D C G J; do
  cmp "$evidence/audit103/$k-medium-hq.png" "$evidence/isolated/check/$k-medium-hq.png"
done
for k in D C G J; do
  cmp "$evidence/audit103/$k-medium-hq.png" "$evidence/compact/check/$k-medium-hq.png"
done
node "$s/verify-history102.mjs" "$evidence" "f3fc8e3812db6c9f30a0641fa199087663e4991e" EFCD 104 >"$work/history.json"
python3 -B - "$work" <<'PYDATA'
import json, sys
from pathlib import Path
folder = Path(sys.argv[1])
result = json.loads((folder / "recompute.json").read_text())
assert result["history"] == json.loads((folder / "history.json").read_text())
PYDATA
mkdir "$work/artifacts"
(cd "$work" && node "$s/audit-lighting90.mjs" 104)
~~~

果园三处观察窗的统计另外使用 NumPy 和 Pillow。以下命令仅在临时目录中链接归档内的全尺寸玩家参考。

~~~bash
mkdir -p "$work/stats/artifacts"
ln -s "$evidence/lens/refs" "$work/stats/artifacts/visual-regression"
OPENBLAS_NUM_THREADS=1 python3 -B "$s/lens102/lens_stats.py" "$work/stats" "$evidence/lens" 103 104 >"$work/play.json"
~~~

### 重建图板、盲评材料、视频与交互页

在新目录中重建，保留最初的证据。参考列使用归档的 640 × 360 单格。盲评图板的字节摘要依赖字体与图像库，本轮使用 Noto Sans CJK SC。视频需要 ffmpeg 和 ffprobe，交互检查需要 Playwright 与 Chromium。交互页支持四图、两种滑动对照、像素差定位和同步放大。

~~~bash
set -eu
rebuilt="$work/rebuilt"
mkdir "$rebuilt"
for name in audit51 audit103 audit104 audit-pairs104 audit-pairs104-reverse history104 players extra-refs ratings twelve lens; do
  ln -s "$evidence/$name" "$rebuilt/$name"
done
for name in order blind-hashes native-order; do
  ln -s "$evidence/$name.json" "$rebuilt/$name.json"
done
mkdir -p "$rebuilt/trials104/probes/lens"
for n in 51 103 104; do
  ln -s "$evidence/trials104/probes/lens/$n" "$rebuilt/trials104/probes/lens/$n"
done
export REVIEW_ROOT="$rebuilt"
node "$s/audit-board.mjs" 104
node "$s/audit-board.mjs" 104 CDGK --close
for k in {A..L}; do
  cmp "$rebuilt/audit-board104/$k.json" "$evidence/audit-board104/$k.json"
done
CHECK_BLIND_HASHES=1 node "$s/blind-review.mjs" "$rebuilt" 104 "$work/blind" "$rebuilt/order.json"
node "$s/review95.mjs" --round=104 "$rebuilt" "$work/recompute.json" "$work/site"
node "$s/check-review95.mjs" --round=104 "$work/site/PetitMaker-R104-review.html"
node "$s/native-pairs104.mjs" "$rebuilt" "$work/native"
node "$s/lens-compare.mjs" "$evidence" 104 "$work/lens.html"
node "$s/check-lens-compare.mjs" "$work/lens.html" 104
node "$s/history-board102.mjs" "$rebuilt" "f3fc8e3812db6c9f30a0641fa199087663e4991e" "$work/history.webp" 104
node "$s/audit-reel.mjs" 104 ABCDEFGHIJKL "$work/reel.mp4"
~~~

### 从归档重新整理公开证据

这一步可选。从还原目录按清单选取固定帧、原始计时、额外机位、补丁和遮光记录，再从重建图板提取玩家参考单格。ZIP 时间戳可能不同，以下核对归档成员的内容。

~~~bash
set -eu
python3 -B "$s/stage-round104.py" "$evidence" "$work/public"
node "$s/stage-reference104.mjs" "$rebuilt" "$work/public"
diff -qr "$evidence" "$work/public"
python3 "$s/review-delta.py" pack "$base" "$work/new-delta.zip" "$work/public" "${previous[@]}"
~~~

### 再次拍摄和正式计时

复拍需要两个已安装依赖的独立工作树。将绝对路径变量 prev 和 next 分别指向 813835ff 和 f3fc8e38。在两个终端依次运行 npm run dev -- --host 127.0.0.1 --strictPort --port 5370 和 npm run dev -- --host 127.0.0.1 --strictPort --port 5371。拍摄脚本使用包含本报告的版本。历史对照另从渲染工作树读取固定摘要的 capture.mjs。复拍会产生新的计时与评审顺序，不能与归档原件混用。计时期间停下其他渲染、构建和测试。

~~~bash
set -eu
test "$(git -C "$prev" rev-parse HEAD)" = 813835ff2af1143c284258e003f675976bc7daef
test "$(git -C "$next" rev-parse HEAD)" = f3fc8e3812db6c9f30a0641fa199087663e4991e
out="$work/recapture"
mkdir -p "$out/twelve"
for name in players extra-refs audit51 audit103; do
  ln -s "$evidence/$name" "$out/$name"
done
cp "$evidence"/twelve/?.json "$out/twelve/"
cp "$s/twelve-views.json" "$out/twelve/views.json"
export REVIEW_ROOT="$out" SCENES="$out/twelve"
export PREVIOUS_URL=http://127.0.0.1:5370 EDITOR_URL=http://127.0.0.1:5371
export NODE_DISABLE_COMPILE_CACHE=1 WIDTH=1280 HEIGHT=720 QUALITY=full WARM_SMALL=1 START_POSED=1 SAMPLES=1
t="$out/trials104"
mkdir -p "$t/source" "$t/probes/weather/104" "$t/probes/lens"
ln -s "$evidence/trials104/probes/weather/103" "$t/probes/weather/103"
for n in 51 103; do
  ln -s "$evidence/trials104/probes/lens/$n" "$t/probes/lens/$n"
done
cd "$next"
git diff --exit-code HEAD -- src public
git diff --exit-code 17e7b239 HEAD -- src/assets public src/config/catalog
node "$s/audit-saves.mjs" "$out/catalog"
for k in G C D K; do
  TRAIL_RENDERER_ROOT="$next" TRAIL_SOURCE="" STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_TRAIL=1 MODES=classic,hq TRAIL_VIEW_JSON="$(node -p "JSON.stringify(require('$s/trail-views95.json')['$k'])")" node "$s/capture.mjs" "$t/probes/lens/104" "$k" trail
done
node "$s/audit-board.mjs" 104 CDGK --close
mkdir -p "$out/lens"
for k in G B G-wide; do
  for mode in hq classic; do
    ln -s "$evidence/lens/103-$k-$mode" "$out/lens/103-$k-$mode"
    MODE="$mode" node "$s/lens102/capture.mjs" "$k" "$out/lens/104-$k-$mode"
  done
  node "$s/lens102/check-pair.mjs" "$out/lens/"{103,104}"-$k-"{classic,hq}
done
STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_SETTLE=1 MODES=classic,hq CHECK_ROADS=1 CHECK_LOD=1 MOVIE_VIEW=medium VIDEO_SECONDS=2 VIDEO_FPS=4 SWEEP=8 node "$s/capture.mjs" "$out/audit104" JBEFCGDKLHIA audit
node "$s/audit-board.mjs" 104
node "$s/audit-tree-geometry.mjs" --captures="$out/audit104" >"$out/trees.json"
STRICT_CATALOG=1 STRICT_NORMALS=1 MODES=classic,hq CHECK_SOURCE=1 node "$s/capture.mjs" "$out/first" EFBGACJKDLIH medium
cp "$out/first/"?-sources.json "$t/source/"
node "$s/audit-buried-batches.mjs" "$t/source"
node "$s/audit-local-terrain.mjs" "$t/source" >"$t/source/local.json"
node "$s/audit-margin-terrain.mjs" "$t/source" >"$t/source/margin.json"
STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_SETTLE=1 MODES=night,sunset,snow,ungraded,hq node "$s/capture.mjs" "$t/probes/weather/104" J focus
node "$s/audit-market-weather.mjs" "$t/probes/weather" 104
node "$s/blind-review.mjs" "$out" 104 "$out/blinded" "$out/order.json"
node "$s/native-pairs104.mjs" "$out" "$out/native"
node "$s/check-photo-walk.mjs"
TRAIL_UI=1 TRAIL_MAP=G TRAIL_VIEW_JSON="$(node -p "JSON.stringify(require('$s/trail-views95.json').G)")" node "$s/check-photo-walk.mjs"
CHECK_SETTLE=1 CHECK_ROADS=1 PAIRS=8 node "$s/audit-pairs.mjs" 104 "$prev" AFEGIBDJLKHC
CHECK_SETTLE=1 REVERSE_CLIENTS=1 PAIRS=8 node "$s/audit-pairs.mjs" 104 "$prev" FCDG
~~~

在相同端口重新启动两端服务后，按同一换序设置测余下八景。

~~~bash
cd "$next"
CHECK_SETTLE=1 REVERSE_CLIENTS=1 PAIRS=8 node "$s/audit-pairs.mjs" 104 "$prev" AEIBJLKH
~~~

### 复拍历史对照

正式计时结束后，在 5373 端口启动 R32 的干净工作树，绝对路径记为 OLD32。R104 保持使用 5371 端口。历史复测复用上面新拍的 R104 中景做校验，运行期间暂停其他渲染和构建。

~~~bash
set -eu
test "$(git -C "$OLD32" rev-parse HEAD)" = c01fcff4de2ded228a35bcd7c82b1e838f383f8e
node "$s/history-pairs102.mjs" "$out" "$OLD32" "$next" EFCD 104
node "$s/verify-history102.mjs" "$out" "f3fc8e3812db6c9f30a0641fa199087663e4991e" EFCD 104 >"$out/history.json"
~~~

### 单项试验复拍

保留 R103 服务。在另一份 R103 干净工作树 trial 中应用证据包内的 patches/screen.patch，提交后在端口 5374 启动 Vite。应用命令为 git apply "$evidence/patches/screen.patch"，只提交这一份补丁。重新提交会产生不同的 Git 版本号，归档校验仍固定原提交。

~~~bash
set -eu
cd "$trial"
test "$(git rev-parse HEAD^)" = 813835ff2af1143c284258e003f675976bc7daef
git diff --quiet HEAD -- src
git show --format= HEAD | cmp "$evidence/patches/screen.patch" -
export REVIEW_ROOT="$work/isolated" EDITOR_URL=http://127.0.0.1:5374 SCENES="$evidence/twelve"
mkdir -p "$REVIEW_ROOT/check"
for k in 51 103; do ln -s "$evidence/audit$k" "$REVIEW_ROOT/audit$k"; done
selection=DCG
MODES=hq CHECK_SETTLE=1 STRICT_CATALOG=1 STRICT_NORMALS=1 node "$s/capture.mjs" "$REVIEW_ROOT/check" DCGJ medium
for k in D C G J; do
  cmp "$REVIEW_ROOT/audit103/$k-medium-hq.png" "$REVIEW_ROOT/check/$k-medium-hq.png"
done
ln -s "$REVIEW_ROOT/check" "$REVIEW_ROOT/audit104"
CHECK_SETTLE=1 PAIRS=6 node "$s/audit-pairs.mjs" 104 "$prev" "$selection"
~~~

另取从 R103 创建的工作树 suntrial，单独应用 patches/solar.patch 并提交，避免叠加前一个试验。重启两版服务，5370 保留 R103，5374 改为 suntrial。两次单项试验的计时目录分别保存。

~~~bash
set -eu
cd "$suntrial"
test "$(git rev-parse HEAD^)" = 813835ff2af1143c284258e003f675976bc7daef
git diff --quiet HEAD -- src
git show --format= HEAD | cmp "$evidence/patches/solar.patch" -
export REVIEW_ROOT="$work/compact" EDITOR_URL=http://127.0.0.1:5374 SCENES="$evidence/twelve"
mkdir -p "$REVIEW_ROOT/check"
for k in 51 103; do ln -s "$evidence/audit$k" "$REVIEW_ROOT/audit$k"; done
MODES=hq CHECK_SETTLE=1 STRICT_CATALOG=1 STRICT_NORMALS=1 node "$s/capture.mjs" "$REVIEW_ROOT/check" DCGJ medium
for k in D C G J; do
  cmp "$REVIEW_ROOT/audit103/$k-medium-hq.png" "$REVIEW_ROOT/check/$k-medium-hq.png"
done
ln -s "$REVIEW_ROOT/check" "$REVIEW_ROOT/audit104"
CHECK_SETTLE=1 PAIRS=6 node "$s/audit-pairs.mjs" 104 "$prev" DCG
~~~

### 工程测试和构建恢复

另在干净的 R104 渲染工作树运行测试和生产构建。界面检查需要将生产构建通过 Vite preview 运行在 127.0.0.1 的 5187 端口，检查脚本从包含本报告的工作树读取。

~~~bash
cd "$next"
npm run test:run -- --fsModuleCache=false --maxWorkers=1 --testTimeout=180000 --hookTimeout=180000 src/__tests__/view/map3d src/__tests__/spec/interface/{one-view.test.tsx,scene-views.test.ts,scene-chrome.test.tsx}
node_modules/.bin/tsc -p src/__tests__/tsconfig.json
git diff --name-only -z 93e26cc4 HEAD -- 'src/*.ts' 'src/*.tsx' | xargs -0 node_modules/.bin/eslint
npm run build
~~~

另开终端，在 next 工作树运行 npm run preview -- --host 127.0.0.1 --port 5187 --strictPort。回到原 shell 后执行以下检查。

~~~bash
cd "$next"
PROD_ROUND=104 node "$s/check-street-production.mjs"
cd "$repo"
~~~

本轮图板、视频、交互页、构建差分、结果和增量证据保存在工作区。完整网页 ZIP 通过临时卷提供，可从 [R92 构建基底](../../artifacts/PetitMaker-R92-web.zip) 和 [R104 构建差分](../../artifacts/PetitMaker-R104-web.zip.zst) 恢复，校验值见下表。本轮通过硬链接复用了 408 个相同静态资源和 202 个相同的临时采集文件。为保持磁盘有足够的验证空间，将 R45 历史源码包的原路径改为指向临时卷的同字节副本。R45、R47 源码包都保留了以 R50 源码 ZIP 为基底的持久差分。用 `python3 -B /workspace/scratch/r103/sources.py offload 45 47` 可按原 SHA-256 重建副本，空间充足时用 restore 45 47 恢复到持久卷。

已清理上轮运行结束的 Node 和 Vite 编译缓存，回收四份无未提交修改的试验工作树，保留分支与工作区内的 /workspace/scratch/r104/restore-worktrees.sh。核验可以逐字节重建后回收 36 张 R101 至 R103 的临时合成图。交付图板、实拍原帧与存档保留。临时合成图可在仓库根目录运行 `python3 -B /workspace/scratch/r104/temp_composites.py restore 101 102 103` 重建。

还回收了两份 R104 临时试验工作树和 59 份与匿名评审原图相同的回放副本，分别保留分支及 /workspace/scratch/r104/restore-lab.sh、两组补丁和哈希清单。在仓库根目录用 `python3 -B /workspace/scratch/r104/space/native104.py restore --confirm ff35e1a06116082036a75219546e5a22c2ce047eff77772d4f04469b9ce32d94` 可恢复这些临时副本。

补拍后又回收了一份干净的临时工作树、已停用的开发缓存和两组评审的临时重复文件。保留回退分支及 /workspace/scratch/r104/restore-keep.sh。十二张未采用方案的临时合成图经逐一验证可重建，重建命令为 `python3 -B /workspace/scratch/r104/temp_trial.py restore 104`。未采用方案的公开图板和原图保留。

~~~bash
set -eu
cd "$repo"
zstd -d --long=28 --patch-from=artifacts/PetitMaker-R92-web.zip artifacts/PetitMaker-R104-web.zip.zst -o "$work/PetitMaker-R104-web.zip"
sha256sum "$work/PetitMaker-R104-web.zip"
~~~

## 七、交付文件

| 文件 | MiB | SHA-256 |
| --- | --- | --- |
| PetitMaker-R104-B.webp | 0.68 | `11cb5d339a361291a84c921fdeae3707da6aa071d9a145482fa9ba8db44fdde3` |
| PetitMaker-R104-E.webp | 0.74 | `1e9de31e6c260c7a664c6bc91f59657cb59fecbbcd0a6edaa6582d7716fe6ac9` |
| PetitMaker-R104-G-wide.webp | 0.51 | `0945c92e750b8c581827fe0d0e4a3a21cd98418611ac232cce7bdab937eb1569` |
| PetitMaker-R104-G.webp | 0.45 | `cb228ec151ce2a052c08e6b27c5d277341adde97771d43a3f625497921dd4e03` |
| PetitMaker-R104-delta.zip | 8.63 | `dd48ecfdabbc2736ee840d2682a0ffe451618f36304206efda2068f13534af76` |
| PetitMaker-R104-detail.png | 1.65 | `236a295e1529ec730540fbb1bf79a1c96fee77b8d10b55cff221d9fd8069d95d` |
| PetitMaker-R104-history.webp | 1.50 | `eff53838962b8108ccd10890582387509daacba30f51424835d7937b8598cfe6` |
| PetitMaker-R104-lens.html | 7.47 | `e994366810528bee5617a586c1a437c77b2b08e1dbcf545e5750dd945a01d35a` |
| PetitMaker-R104-lighting.png | 1.41 | `382022fc06f3531ad00e40accbeab3c0f462e02f159f97afe6ef919c1e996f52` |
| PetitMaker-R104-reel.mp4 | 20.52 | `003a6199a566bb00eef7a9bb2bca0af4bc2a1c25f4874fc9b263de3336f7d243` |
| PetitMaker-R104-results.json | 0.27 | `d74a9eb64d6633dbb421e97c41e5af261336cf659353e60021e1f8407bb55d55` |
| PetitMaker-R104-review.html | 15.61 | `ab0c3e322cc2c02a415dd55a01f994438a887791337f78b52b0da1469639b02c` |
| PetitMaker-R104-trial-B.webp | 0.68 | `bf06abf1f34238e5ce31080fc66b268f893a1ff3f9c0ebcb0a3022613f35e845` |
| PetitMaker-R104-trial-G-wide.webp | 0.51 | `4c0cd8bebf5f8c2dee22b954b89d1d51909065c11dc17ec00caf0a99f60f7467` |
| PetitMaker-R104-trial-G.webp | 0.45 | `3d9016b4e1f1d679d4755879ce532bd748fedefedc96e1c030a499578133ad5a` |
| PetitMaker-R104-trial-lens.html | 7.47 | `7b63004ec93b55bd012a2bbc25c1b9f0579333127cd63bc213c1a798647598f9` |
| PetitMaker-R104-trial-lighting.png | 1.50 | `edc585b2d2cde0c4dc8cf965327863cb6237f197e637a44939b553542b5b953f` |
| PetitMaker-R104-trial.png | 1.71 | `2ef9facc837f09faf972c574516f2c9e11cdcca997b3ce5058c3f487f8423007` |
| PetitMaker-R104-trial.zip | 35.11 | `9e8f13ec7609724ae250499a07fc634e8b326ca94a180e18a2fa13318702cfcd` |
| PetitMaker-R104-web.zip | 113.41 | `7b573751e166c14083f58eed2ed53e2acffd9d1974860537252369f1d8cd6bd0` |
| PetitMaker-R104-web.zip.zst | 2.39 | `fc80e3cc2753d433c11ea68f05ad943060862d5e2fffaa4bf40220b0b89f9230` |

## 后续验证

密林相对 R32 六对均慢，优先单独测量树冠阴影重烘、原树木绘制和等待读回。河谷、阶地住宅和大型街区相对 R103 两批均慢，先拆开本轮的两处改动复测。画面上先检查果园步道、密林、营地和大型街区的林下光斑。固定树冠、地面材质与太阳方向，只改变已有树影遮罩的采样间距，分别检查叶影连片程度、果实及树干漏光、移动时闪烁和重烘耗时。用花市的原铺装检查框限制影响范围。另需检查远景雾、瀑布下缘与海岸湿沙，避免再以平直度代替实际观感。
