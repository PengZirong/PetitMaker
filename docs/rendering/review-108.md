# R108　瀑脚白沫与密林树冠绘制顺序

独立盲评中，R107 与 R108 十二景均分同为 63.44，每景两版同分。最高为溪谷栈桥 68.30，最低为庭院、果园步道，均为 58.45。0/12 达到 95 分。完整档首轮十二景的中位耗时之和变化 -0.99%，96 对中有 47 对更快。换序复测十二景变化 -1.60%，96 对中有 50 对更快。

各景合并两批后，十二景中位耗时之和从 19,942.45 ms 到 19,960.80 ms，变化 +0.09%，R108 在 97/192 对中更快。

最明确的收益是池畔近景的水花收拢和阶地住宅的完整档耗时下降。密林在本版与上一版之间仅快 0.43%，对 R32 却慢 17.57%，六对均慢。海岸对 R32 快 13.21%，旧版使用了替代苔石。没有一个场景达到 95 分。

两批分别计算均小幅变快，合并全部样本后略慢。原因是每景的 16 次中位数由合并排序后的第八与第九个样本决定，不能用两批各自中位数的平均替代。庭院、花市也出现这种方向变化。192 对中仅有 97 对更快，尚不能确认整体提速。

十二份存档均通过本轮原资产检查。花市三个机位的高清、Classic 和转镜文件均与 R107 逐字节相同。五种环境整帧也无变化。最终版保留了原铺装和河床光纹。未将宽光纹试验及树皮遮罩试验并入正式版本。

[交互评审页](../../artifacts/PetitMaker-R108-review.html) · [转镜对照](../../artifacts/PetitMaker-R108-reel.mp4) · [局部差异图](../../artifacts/PetitMaker-R108-lighting.png) · [实测数据](../../artifacts/PetitMaker-R108-results.json) · [构建](../../artifacts/PetitMaker-R108-web.zip)

## 一、十二景独立复评

四列依次为其他存档的玩家实机、R51 Classic、R107 高清、R108 高清。后三列固定同一存档、相机与时钟，渲染尺寸 1280 × 720。A 至 D 每景两机位，其余每景三机位，共 32 组。玩家图用来判断空间尺度、配色和质感，无法做逐像素配准。

正式评审材料将两版静图和对应转镜逐景随机分配到 X、Y 列，图板固定保留实机和原版两列。每景一张图板，每格 640 × 360，转镜每版两秒，每秒四帧，合计 24 段、192 帧。评审前未提供版本对应关系与历史分数。保留所有分项与文字理由。两版在本轮重评，不能与上一轮不同评审直接相减。四处沿用的步行视角单独列示，不纳入固定场景评分。

| 机位对照 | R107 | R108 | 分差 | R108 匿名列 | 评审首项建议 |
| --- | --- | --- | --- | --- | --- |
| [A 河谷](../../artifacts/visual-regression/audit-board108/A.webp) | 67.88 | 67.88 | +0.00 | X | 减少水面亮纹的均匀度，给不同落差设置不同泡沫宽度 |
| [B 庭院](../../artifacts/visual-regression/audit-board108/B.webp) | 58.45 | 58.45 | +0.00 | X | 弱化石路对比，增加台阶边饰与门口暖光 |
| [C 密林](../../artifacts/visual-regression/audit-board108/C.webp) | 59.45 | 59.45 | +0.00 | X | 打散层叠圆盘轮廓，增加有方向的叶簇和轻微错相摆动 |
| [D 海岸](../../artifacts/visual-regression/audit-board108/D.webp) | 64.14 | 64.14 | +0.00 | Y | 细化码头木板、立柱和护栏，让浪花随沙滩坡度宽窄变化 |
| [E 阶地住宅](../../artifacts/visual-regression/audit-board108/E.webp) | 61.20 | 61.20 | +0.00 | Y | 增加崖侧分层和草缘碎叶，拉开河面与草地色相 |
| [F 大型街区](../../artifacts/visual-regression/audit-board108/F.webp) | 64.39 | 64.39 | +0.00 | X | 为平顶树补分枝和下垂叶簇，柔化土路边缘 |
| [G 果园步道](../../artifacts/visual-regression/audit-board108/G.webp) | 58.45 | 58.45 | +0.00 | X | 加粗树根并分出树杈，让果实与叶片互相遮挡 |
| [H 池畔聚落](../../artifacts/visual-regression/audit-board108/H.webp) | 66.36 | 66.36 | +0.00 | X | 强化瀑底向外传播的涟漪，拆开樱花团并补细枝 |
| [I 林间营地](../../artifacts/visual-regression/audit-board108/I.webp) | 64.67 | 64.67 | +0.00 | Y | 给火堆补不规则火舌和移动暖光，弱化土路几何边界 |
| [J 花市广场](../../artifacts/visual-regression/audit-board108/J.webp) | 63.04 | 63.04 | +0.00 | X | 细化摊位灯光与木制接缝，缩小石路纹样并处理草边 |
| [K 溪谷栈桥](../../artifacts/visual-regression/audit-board108/K.webp) | 68.30 | 68.30 | +0.00 | X | 打散瀑底泡沫带，给水岸转折加细草和圆角 |
| [L 海滨花街](../../artifacts/visual-regression/audit-board108/L.webp) | 64.92 | 64.92 | +0.00 | X | 细化码头边缘和摊位陈设，给花树增加细枝和零星落瓣 |

按九项指标加权，单项满分 10 分。每列分别排除不可见项，再以可见项的加权平均乘以 10，四舍五入到百分制小数点后两位。下表仅在两版均可见的场景内取分项平均。Classic 作为原始资产和构图基线，未参加匿名版本评分。

| 指标 | 权重 | 可见景数 | R107 | R108 |
| --- | --- | --- | --- | --- |
| 地形与草皮 | 15% | 12 | 6.47 | 6.47 |
| 植被与树木 | 20% | 12 | 5.90 | 5.90 |
| 水体与瀑布 | 15% | 12 | 6.14 | 6.14 |
| 建筑与物体 | 15% | 11 | 6.28 | 6.28 |
| 光照与阴影 | 15% | 12 | 6.90 | 6.90 |
| 色彩与材质 | 8% | 12 | 6.42 | 6.42 |
| 相机与空间 | 5% | 12 | 7.16 | 7.16 |
| 环境氛围 | 4% | 12 | 6.70 | 6.70 |
| 动态表现 | 3% | 12 | 5.32 | 5.32 |

正式评审在十二景均未看出可稳定辨认的质量差异。32 张高清静帧中有 12 张出现像素变化。中景转镜只有大型街区的编码文件发生变化。八组原尺寸补评中，池畔聚落一票偏向 R108，理由是下层瀑布的白色长条反光减少，水底纹理更清晰。其余七组平票。局部改善尚不足以提高整景评分。

两个 58.45 分场景的短板不同。庭院的门口暖光与台阶细节不足，原石路对比偏强。果园的枝杈、根部和果实遮挡缺乏层次。下一轮应分别核验近景受光和树冠轮廓。保留现有铺装及模型，不靠替换资产缩短与参考图之间的差距。


## 二、沿用四处步行机位

从 3D 自由视角将画心对准路面、桥面或近岸水面，从“标定”选择“从这里逛”。R108 使用与 R107 相同的[起始视角](../../scripts/rendering/trail-views95.json)，独立选择落脚点。对照使用 R107 已归档的实拍，另保留 R51 在同一落脚点回放的原版照片。

逐项核对三版的投影和视图矩阵、存档物件数、镜头方向、时钟及落脚方案。眼高为站立面上方 1.3 格。R108 的两种模式共八次退出相机记录均还原，两版 Classic 在四处机位与 R51 的 PNG 逐字节相同。下表记录 R108 的三次选点查询，单位为毫秒，可能包含首次碰撞索引构建，不含绘制。像素差取 R107 和 R108 高清画面。

| 步行机位 | 眼位 x、y、z | 俯角 | Classic 三次 | 高清三次 | 变化像素 | 最大通道差 |
| --- | --- | --- | --- | --- | --- | --- |
| [C 密林](../../artifacts/visual-regression/audit-board108/C-trail.webp) | -23.24 / 1.38 / -19.72 | 6.40° | 59.60 / 5.30 / 2.40 | 3.30 / 2.30 / 1.90 | 0 | 0 |
| [D 海岸](../../artifacts/visual-regression/audit-board108/D-trail.webp) | -14.82 / 1.38 / 56.37 | 3.42° | 49.60 / 3.80 / 0.90 | 1.90 / 1.50 / 4.60 | 0 | 0 |
| [G 果园步道](../../artifacts/visual-regression/audit-board108/G-trail.webp) | -25.70 / 1.38 / -22.45 | 6.40° | 43.50 / 2.70 / 1.00 | 1.50 / 0.70 / 0.90 | 0 | 0 |
| [K 溪谷栈桥](../../artifacts/visual-regression/audit-board108/K-trail.webp) | -21.28 / 1.38 / -23.00 | 0.74° | 22.60 / 1.20 / 2.40 | 1.30 / 0.80 / 1.20 | 0 | 0 |

### 原尺寸补充观察

另一位独立评审查看八组原尺寸静帧。沿用阶地住宅、池畔聚落、溪谷栈桥近景，河谷中景，密林玩家构图，海岸与溪谷栈桥步行镜头。另保留庭院玩家构图，观察门前台阶和路口。八处均与 R107 的补充观察机位一致。每组含一张玩家参考和两版各自的高清画面。评审前分别打乱两版的顺序。这项观察只用于判断局部水体、光照与空间层次，不重算正式成绩。


| 机位 | X / Y | 偏好 | 理由 | 主要问题 |
| --- | --- | --- | --- | --- |
| 阶地住宅近景 | R107 / R108 | 持平 | 屋顶、石路和桥边水纹的观感都很接近。 | 草坡侧面的尖齿纹重复明显，草丛边缘偏硬。 |
| 河谷中景 | R107 / R108 | 持平 | 远看三级瀑布的亮度、桥下水纹和树影没有明显优劣。 | 最上方水面较平，三道瀑布的白色水花形态雷同。 |
| 池畔聚落近景 | R107 / R108 | R108 | 下层瀑布前方的白色长条反光较少，水底的光纹更清楚，更接近参照的通透感。 | 瀑布立面的竖条纹偏糊，两侧水岸有明显暗边。 |
| 溪谷栈桥近景 | R108 / R107 | 持平 | 近处落水点的白纹略有区别，整段河道的明暗层次与清晰度相近。 | 顶层水面几乎没有细纹，与下方水面质感差距较大。 |
| 庭院玩家构图 | R108 / R107 | 持平 | 门廊暖光、屋瓦明暗和小路细节看不出明显差异。 | 近景卵石纹理偏糊，路边石块被直线齐齐截断。 |
| 密林玩家构图 | R108 / R107 | 持平 | 树冠的叠叶、果实颜色和林下阴影观感一致。 | 黄树冠层层堆叠的轮廓重复，树叶边缘较硬。 |
| 海岸步行 | R107 / R108 | 持平 | 两图的沙滩受光、岸边白浪与远山层次很接近。 | 海面呈平直色带，浅水区缺少参照中交织的光纹和碎浪。 |
| 溪谷栈桥步行 | R107 / R108 | 持平 | 桥板与栏杆的明暗、岸边树木和两角水面没有明显优劣。 | 近处桥板纹理拉成横带，栏杆棱角生硬。 |

## 三、原始材质与存档

图鉴及原资产对照 17e7b239 与 R51。十二份公开测试存档有 170 种条目、7,224 个放置项，其中有 3,908 个道路格、3,316 个模型实例。核对加载、Classic、高清、恢复 Classic 的记录，规范化临时 UUID 后保留引用关系。未将私人蓝图纳入公开测试证据。

核对 325 组模型、56 组树木数据、169 组受光绑定和 15 批道路，包含材质和纹理引用、模型顶点及法线、涂装、道路 UV、物件摆放和恢复状态。R107 与 R108 各 32 张固定机位 Classic 合计 64 张与 R51 的 PNG 字节一致。复算还校验 R51 的原始像素、相机和旧版资产绑定的固定摘要，避免两版一起改动仍被判为一致。

[水面属性](../../scripts/rendering/verify-wake-streams107.mjs)沿用 R107 的独立重建摘要。两版高清逐景核对归一化单字节波纹流、分块清单、顶点几何与流向。十二份结果与本轮重新复算的 R107 水面摘要一致。树冠排序只作用于绘制提交，在结束或抛错时恢复原始顺序。隐藏的相机图层不参与近远判断。

逐格核对 283,920 格地形，14 批地表被完全遮盖，3 批为大型街区的底层补面。每个存档按原版和高清两组进行核对，24 组地块检查各拒绝两项异常。下表中的高清变化像素是逐景所有正式机位的总数。它反映画面差异，资产身份由上述记录和原始摘要单独检查。

| 场景 | 物件组 | 树木流 | 受光绑定 | 道路批次 | 高清变化像素 | 最大差值 |
| --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 15 | 5 | 9 | 1 | 44,084 | 53 |
| 庭院 | 15 | 3 | 10 | 1 | 0 | 0 |
| 密林 | 12 | 5 | 9 | 1 | 0 | 0 |
| 海岸 | 8 | 1 | 5 | 0 | 0 | 0 |
| 阶地住宅 | 16 | 0 | 13 | 1 | 0 | 0 |
| 大型街区 | 151 | 12 | 37 | 5 | 2,494 | 86 |
| 果园步道 | 15 | 6 | 11 | 1 | 0 | 0 |
| 池畔聚落 | 16 | 5 | 12 | 1 | 164,211 | 71 |
| 林间营地 | 16 | 3 | 12 | 1 | 10,538 | 24 |
| 花市广场 | 25 | 5 | 21 | 1 | 0 | 0 |
| 溪谷栈桥 | 16 | 5 | 13 | 1 | 61,726 | 62 |
| 海滨花街 | 20 | 6 | 17 | 1 | 0 | 0 |

### J 花市广场

三个机位各三个铺装检查框合计 99,274 个像素，R108 高清与 R107 高清相差 0 个。近景另取门面、柜台、招牌、花坛、横路和路口六框，每种模式检查 131,309 个位置。两套区域有重叠，不能直接相加。各框均检查零差异，整帧变化点单列。

| 模式 | 全帧变化点 | 门面 | 柜台 | 招牌 | 花坛 | 横路 | 路口 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| night | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| sunset | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| snow | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ungraded | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| hq | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

## 四、附加视角和水面动效

### 庭院与果园的 Play 视角

[原尺寸滑动对比](../../artifacts/PetitMaker-R108-lens.html) · [庭院门廊](../../artifacts/PetitMaker-R108-B.webp) · [果园人物尺度](../../artifacts/PetitMaker-R108-G.webp) · [果园双树间距](../../artifacts/PetitMaker-R108-G-wide.webp)

三张附加图板使用玩家参考原图和两版各自进入 Play 后的实拍，分别校验同一机位的相机矩阵与存档摘要。本轮三处的两版 Classic 图像逐字节相同，合并展示。两版高清的三对原图也逐字节相同。附加机位不参与盲评。

### 瀑布回流的四个时刻

[跌水四帧原尺寸对照](../../artifacts/PetitMaker-R108-wake.png) · [复核程序](../../scripts/rendering/verify-water108.mjs)

从 2.00 秒到 2.75 秒，每 0.25 秒取一帧。每格为 336 × 224 的原尺寸裁片，输出后重新解码并逐行核对。原版和实机可在第一节的池畔、栈桥近景图板中查看。栈桥步行机位面向桥面，无法代替瀑脚观察。

本轮让近处回流的波峰变宽、外缘衰减更快，并减轻波谷暗带。保留贴近水帘的接触白沫，远处按屏幕像素覆盖平滑回到原效果。下表取下层落水池顶边上方 20 行到下方 24 行。亮度采用 0.2126 R + 0.7152 G + 0.0722 B，阈值为 220。分离亮段指同一列白色之间至少隔一处低于阈值的像素，计数跨四帧累加。框内可含水帘、浪花和反光，无法单独分割泡沫，不能把数值下降直接折算为得分。

| 位置 | 亮像素 R107 → R108 | 有多段高亮的列 R107 → R108 |
| --- | ---: | ---: |
| 池畔聚落 | 1,278 → 238 | 96 → 0 |
| 溪谷栈桥 | 1,040 → 749 | 111 → 73 |

两处上游及岸边检查框均无像素变化，栈桥北侧另有一处净水检查框也保持一致。两层水帘与两个落水池在每对相邻时刻都有运动。夜景阶地住宅整帧相同，栈桥近景有 38,266 处变化，最大通道差为 45。四帧不足以判断长时间闪烁。

### 取消放宽河床光纹的试验

在独立试验中，同时改变了回流和白天内陆水底的光纹。将试拍与 R107 随机分列，另一名评审以实机图为参照，未提前看到版本信息。河谷的 X 为 R107，池畔和栈桥的 X 为试拍。河谷选 X，认为原版河床石子和断续光纹更清楚。池畔小幅偏好 X，认为宽亮弧收敛后白沫更集中。栈桥选 Y，认为桥前水底石纹深浅更自然。河谷试拍中景改变了 64,298 个像素，海岸中景无变化。

因此只保留回流变化，八张日景落点图和两张夜景均从最终渲染提交重拍。两处夜景与试拍逐像素一致。三组试拍的偏好不计入正式得分。[独立核验](../../scripts/rendering/verify-bed108.mjs)按三版各自的源图计算差异，结果保留在 JSON 的 bed.rows 内。

### 大型街区花丛旁的水花

侧景在正式比较中发现 2,494 处变化。按差异分布事后划定三个不重叠检查框，左侧瀑脚 1,765 处、花丛边缘 84 处、右下水道 645 处。仅在独立浏览器内将水花片元程序的近距离系数设为零，保留新版水面和树冠排序，所得 PNG 与 R107 原图逐字节一致。花丛边缘的变化也随之消失。这里能定位变化来源，仍需检查水花在堤岸边的覆盖范围是否自然。

[单独复拍](../../scripts/rendering/return-control108.mjs)需要 Node 24，在固定的 R108 渲染工作树运行，使用报告版本的脚本。[复核程序](../../scripts/rendering/verify-return108.mjs)按三张原图和相机、模型记录重算，结果见 districtReturn。附加试验不进入评分及计时。



### 同机位的整帧绘制量

从证据包 audit107 和 audit108 的逐帧记录中，对比 32 个高清机位的绘制调用、三角形、几何体和纹理数量。四项均相同的有 32 个机位，存在变化的有 0 个机位。整帧还包括地面和建筑。资源计数不能证明原资产身份，因此另行检查绑定。


### 树木间遮光

[遮光表校验](../../scripts/rendering/verify-grove97.mjs)逐一核对原模型顶点、变换摘要、采样器、绑定对象和已链接的着色器。通过独立的邻树配对算法复算每个字节，并校验 R92 保留的资产摘要。共 11 张表，1,096,128 字节，2,567 个方向通道非零。树木顶点共有 21 处绑定。


### 局部变化

下表沿用既有七个 400 × 200 像素观察窗，及[机位清单](../../scripts/rendering/details104.mjs)中的庭院玩家构图的门前石路和路口，左上角坐标为 (456, 286)。八处窗口均沿用 R107 机位与坐标。果园近景和花市侧景继续用于局部观察。明度按 RGB 三通道乘以 0.2126、0.7152、0.0722 求和。离线页的差异图从无损 PNG 取每 2 × 2 区域的最大通道差，WebP 只用作查看。

| 机位 | 变化点 | 通道差至少 8 | 最大通道差 | 明度均值变化 |
| --- | --- | --- | --- | --- |
| B-player | 0 | 0 | 0 | +0.000 |
| E-focus | 0 | 0 | 0 | +0.000 |
| A-medium | 0 | 0 | 0 | +0.000 |
| H-focus | 23142 | 4825 | 46 | +0.033 |
| K-focus | 5359 | 2064 | 54 | -0.214 |
| G-focus | 0 | 0 | 0 | +0.000 |
| C-player | 0 | 0 | 0 | +0.000 |
| J-side | 0 | 0 | 0 | +0.000 |

### 同机位画面统计

逐帧从无损 PNG 计算，结果 JSON 中的 metrics 包含 36 个机位、三版共 108 帧。每帧提供 RGB、明度、HSV 饱和度的 16 档直方图。下表只对正式机位求等权平均，同一格按 R107 / R108 排列。局部对比为水平和竖直两侧邻点的平均绝对明度差。边缘指横纵两侧差构成的向量长度至少 24。高频残差是中心与上下左右均值的绝对差。绿色占比指 G 同时高出 R、B 超过 8 的像素比例，无法直接换算植被覆盖。未按画面明暗推断实际阴影覆盖，也未对不同存档的玩家图套用像素相似度评分。

| 场景 | 平均明度 | 平均饱和度 % | 局部对比 | 边缘 % | 高频残差 | 绿色 % |
| --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 138.171 / 138.159 | 46.425 / 46.461 | 5.638 / 5.615 | 10.114 / 10.071 | 1.835 / 1.829 | 74.303 / 74.355 |
| 庭院 | 150.937 / 150.937 | 41.213 / 41.213 | 5.965 / 5.965 | 12.295 / 12.295 | 1.927 / 1.927 | 69.348 / 69.348 |
| 密林 | 125.013 / 125.013 | 47.323 / 47.323 | 7.214 / 7.214 | 12.932 / 12.932 | 2.516 / 2.516 | 55.829 / 55.829 |
| 海岸 | 161.812 / 161.812 | 42.032 / 42.032 | 4.195 / 4.195 | 6.329 / 6.329 | 1.332 / 1.332 | 43.687 / 43.687 |
| 阶地住宅 | 146.949 / 146.949 | 40.027 / 40.027 | 4.868 / 4.868 | 8.841 / 8.841 | 1.654 / 1.654 | 63.983 / 63.983 |
| 大型街区 | 140.944 / 140.933 | 47.373 / 47.375 | 6.375 / 6.369 | 12.295 / 12.283 | 2.242 / 2.240 | 52.068 / 52.077 |
| 果园步道 | 114.002 / 114.002 | 46.976 / 46.976 | 5.734 / 5.734 | 9.111 / 9.111 | 1.933 / 1.933 | 66.872 / 66.872 |
| 池畔聚落 | 138.536 / 138.513 | 44.111 / 44.213 | 5.616 / 5.575 | 9.900 / 9.823 | 1.785 / 1.778 | 72.493 / 72.584 |
| 林间营地 | 128.323 / 128.321 | 47.267 / 47.270 | 5.616 / 5.613 | 9.427 / 9.422 | 1.958 / 1.957 | 72.025 / 72.027 |
| 花市广场 | 145.953 / 145.953 | 38.272 / 38.272 | 8.557 / 8.557 | 18.372 / 18.372 | 2.717 / 2.717 | 47.844 / 47.844 |
| 溪谷栈桥 | 137.909 / 137.901 | 44.589 / 44.619 | 5.744 / 5.725 | 10.118 / 10.074 | 1.946 / 1.941 | 66.920 / 66.946 |
| 海滨花街 | 152.390 / 152.390 | 38.119 / 38.119 | 6.463 / 6.463 | 12.515 / 12.515 | 2.133 / 2.133 | 44.457 / 44.457 |

## 五、完整档性能

Chromium 的 ANGLE Vulkan SwiftShader 软件光栅化，1280 × 720，时钟固定为 2 秒，完整档，Ultra 关闭。渲染后同步读回一个像素，单位为毫秒，越短越好。Classic 为上版恢复原版后采样，并与 R51 对照。读回等待包含队列与驱动成本，不能代表实体显卡帧率。

### 密林的两次单项试验

密林排序以 32 × 18 格记录各不透明树冠批次的近端深度。只在 2 至 6 批间比较，最多检查 64 个子集。若估算减少的重复覆盖少于全屏格数的 2%，保持原顺序。格子不用于剔除树木。镜头不变时复用计算结果，移动或编辑后重新判断。两批中位耗时均略降，16 对中有 10 对更快。正式版另外加入相机图层检查，避免看不见的树种参与排序。

遮罩试验将树皮回光等计算放入条件分支，希望树叶跳过无效运算。两批中位耗时均上升，未合入。独立试验所用的转镜一致只表明这八帧编码输出未变，不能据此推断镜头移动时的帧率。

[单项复核程序](../../scripts/rendering/verify-trees108.mjs)按补丁摘要识别两个方案，并逐一核对两个机位的两种模式、八帧转镜、绘制次数、三角形及运行时资产清单。两个方案均以 R107 为对照，分别按两种次序测量，每次八对。下面的变化按两批合并后的各版中位耗时计算。两批基线负载不同，请只在同一个试验内比较。

| 试验 | 首批 | 换序 | R107 毫秒 | 试验毫秒 | 变化 | 逐对变化中位数 | 更快对数 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 树冠排序 | -0.36% | -2.67% | 3,278.90 | 3,210.50 | -2.09% | -1.89% | 10/16 |
| 遮罩 | +3.24% | +1.64% | 3,021.45 | 3,130.85 | +3.62% | +1.56% | 7/16 |


### R108 与 R107 交替采样

每景停稳后采八对高清，再采八次 Classic，首轮共 288 个计时。第二轮交换浏览器启动顺序和每景首对的测量次序。换序首批为大型街区、密林、海岸与果园，共 96 次。另八景也预先安排复测，共 192 次，全部正式计时共 576 次。首轮十二景的中位耗时之和变化 -0.99%，96 对中有 47 对更快。换序复测十二景变化 -1.60%，96 对中有 50 对更快。

上述四景首轮与换序的中位耗时之和变化分别为 -0.77% 和 -2.91%。另八景变化为 -1.14% 和 -0.59%。后八景使用独立进程复测，结果见 followup。合并的复测数据见 allReverse。

首测 Classic、R107、R108 的场景中位耗时之和分别为 12,730.85、20,238.30、20,038.75 毫秒。十二景换序复测分别为 11,826.60、20,184.55、19,862.05 毫秒。首测中位耗时下降的有 庭院、密林、阶地住宅、池畔聚落、林间营地、花市广场。增加的有 河谷、海岸、大型街区、果园步道、溪谷栈桥、海滨花街。“去一对范围”逐一去掉一对再重算变化率。若范围不跨零，表示这批数据的变化方向对单个样本不敏感，不能排除跨批次调度波动。

| 场景 | Classic | R107 | R108 | 变化 | 更快对数 | 去一对范围 | 复测 R107 | 复测 R108 | 复测变化 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A 河谷 | 787.45 | 1,460.40 | 1,497.50 | +2.54% | 3/8 | -3.59% 至 +9.01% | 1,455.40 | 1,427.10 | -1.94% |
| B 庭院 | 528.65 | 1,034.50 | 1,030.40 | -0.40% | 3/8 | -2.72% 至 +1.99% | 970.35 | 962.00 | -0.86% |
| C 密林 | 1,877.85 | 3,037.70 | 2,902.60 | -4.45% | 4/8 | -5.56% 至 -3.31% | 2,879.70 | 2,861.50 | -0.63% |
| D 海岸 | 521.20 | 1,026.40 | 1,027.30 | +0.09% | 3/8 | -0.11% 至 +0.28% | 1,002.55 | 986.65 | -1.59% |
| E 阶地住宅 | 780.20 | 1,606.05 | 1,513.65 | -5.75% | 6/8 | -7.21% 至 -4.28% | 1,591.45 | 1,472.70 | -7.46% |
| F 大型街区 | 2,240.00 | 2,264.00 | 2,272.15 | +0.36% | 4/8 | -0.61% 至 +1.33% | 2,423.55 | 2,370.50 | -2.19% |
| G 果园步道 | 1,204.85 | 2,061.15 | 2,122.40 | +2.97% | 1/8 | +1.85% 至 +4.10% | 2,448.15 | 2,280.70 | -6.84% |
| H 池畔聚落 | 725.20 | 1,386.15 | 1,337.90 | -3.48% | 5/8 | -4.33% 至 -2.63% | 1,274.05 | 1,347.05 | +5.73% |
| I 林间营地 | 914.95 | 1,581.35 | 1,548.90 | -2.05% | 6/8 | -2.75% 至 -1.35% | 1,576.50 | 1,565.10 | -0.72% |
| J 花市广场 | 842.85 | 1,498.45 | 1,461.85 | -2.44% | 6/8 | -3.98% 至 -0.87% | 1,370.30 | 1,365.75 | -0.33% |
| K 溪谷栈桥 | 1,399.15 | 1,692.55 | 1,696.30 | +0.22% | 4/8 | -0.35% 至 +0.80% | 1,683.80 | 1,702.45 | +1.11% |
| L 海滨花街 | 908.50 | 1,589.60 | 1,627.80 | +2.40% | 2/8 | +0.23% 至 +4.60% | 1,508.75 | 1,520.55 | +0.78% |

按变化率保留两位小数判断方向。全部十二景中，两次均快的有 C 密林、E 阶地住宅、I 林间营地、B 庭院、J 花市广场。两次均慢的有 L 海滨花街、K 溪谷栈桥。结果方向改变或至少一次持平的有 大型街区、海岸、果园步道、河谷、池畔聚落。

### 两批合并的完整档耗时

各景合并两批后，十二景中位耗时之和从 19,942.45 ms 到 19,960.80 ms，变化 +0.09%，R108 在 97/192 对中更快。每景各版均取 16 次耗时的中位数，先计算变化率再四舍五入。计时单位为毫秒。

两批中位耗时均下降的场景为庭院、密林、阶地住宅、林间营地、花市广场。两批均上升的场景为溪谷栈桥、海滨花街。其余场景的方向不稳定。

| 场景 | Classic | R107 | R108 | 变化 | 更快 |
| --- | ---: | ---: | ---: | ---: | ---: |
| A 河谷 | 778.9 | 1,455.4 | 1,443.5 | -0.81% | 6/16 |
| B 庭院 | 515.2 | 990.1 | 1,016.6 | +2.68% | 7/16 |
| C 密林 | 1,822.2 | 2,906.3 | 2,893.9 | -0.43% | 9/16 |
| D 海岸 | 501.6 | 1,020.9 | 1,017.9 | -0.30% | 5/16 |
| E 阶地住宅 | 747.3 | 1,599.9 | 1,495.5 | -6.52% | 13/16 |
| F 大型街区 | 2,309.1 | 2,324.5 | 2,298.5 | -1.11% | 8/16 |
| G 果园步道 | 1,204.8 | 2,095.2 | 2,212.1 | +5.58% | 6/16 |
| H 池畔聚落 | 695.2 | 1,321.5 | 1,337.9 | +1.24% | 7/16 |
| I 林间营地 | 884.8 | 1,581.3 | 1,557.6 | -1.50% | 11/16 |
| J 花市广场 | 809.2 | 1,401.1 | 1,406.6 | +0.40% | 11/16 |
| K 溪谷栈桥 | 965.0 | 1,685.1 | 1,699.6 | +0.86% | 7/16 |
| L 海滨花街 | 843.8 | 1,561.2 | 1,580.8 | +1.26% | 7/16 |

### 与 R32 同机交替实测

[四景历史基线对照](../../artifacts/PetitMaker-R108-history.webp)

两版均固定同一份存档、相机与时钟，晴天中景 1280 × 720。每景六对，合计 48 次。R108 相对 R32 的四景中位耗时之和变化 -12.92%，17/24 对更快。表中耗时单位为毫秒，负变化表示更快。此结论只覆盖这四个机位与本机的软件渲染。

| 场景 | R32 | R108 | 变化 | 更快 | 逐对中位变化 | 去一对范围 | 绘制次数 | 三角形 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| E 阶地住宅 | 1,728.40 | 1,551.80 | -10.22% | 5/6 | -13.11% | -10.85% 至 -9.58% | 79 / 65 | 146,597 / 95,179 |
| F 大型街区 | 3,418.05 | 2,191.60 | -35.88% | 6/6 | -36.66% | -36.64% 至 -35.11% | 279 / 157 | 2,181,441 / 327,794 |
| C 密林 | 2,433.60 | 2,861.30 | +17.57% | 0/6 | +12.99% | +15.87% 至 +19.31% | 64 / 52 | 444,483 / 321,679 |
| D 海岸 | 1,228.15 | 1,065.90 | -13.21% | 6/6 | -14.29% | -15.73% 至 -10.65% | 45 / 36 | 84,600 / 48,933 |

绘制次数与三角形各按 R32 / R108 排列。R32 海岸使用替代苔石模型，R108 保留存档原模型。另三景两端的替换记录均为空。旧版没有 remodel 开关，日照和天空填充参数也不同。两端地图和镜头一致，几何与受光工作量不同。所有 R108 对照帧均与正式高清中景 PNG 逐字节相同。


### 每对内的耗时变化

另外按每对中的先后顺序分开检查，降低批内运行时长漂移对判断的影响。每对先用 R108 耗时除以该对 R107 耗时，再减一并转为百分数。合并两批后按 R108 先画和后画各取八对，报告各自中位数，并列出全部十六对中位数与获胜对数。此表与十二景两版各自取中位数再相除的口径不同。两组同向也无法排除系统负载波动。

| 场景 | R108 先画 | R108 后画 | 十六对中位变化 | 更快对数 |
| --- | --- | --- | --- | --- |
| A 河谷 | +1.09% | -0.11% | +1.09% | 6/16 |
| B 庭院 | +3.77% | -0.09% | +1.87% | 7/16 |
| C 密林 | +1.06% | -2.52% | -0.51% | 9/16 |
| D 海岸 | +1.60% | +0.10% | +0.95% | 5/16 |
| E 阶地住宅 | -7.19% | -3.24% | -5.29% | 13/16 |
| F 大型街区 | -0.22% | +1.82% | +0.14% | 8/16 |
| G 果园步道 | +0.74% | +4.35% | +3.20% | 6/16 |
| H 池畔聚落 | +0.09% | +2.36% | +1.29% | 7/16 |
| I 林间营地 | -3.77% | +0.76% | -2.58% | 11/16 |
| J 花市广场 | -1.80% | -1.28% | -1.61% | 11/16 |
| K 溪谷栈桥 | +0.64% | -1.35% | +0.22% | 7/16 |
| L 海滨花街 | +1.51% | +0.27% | +0.47% | 7/16 |

### 分解首测的平均时间

提交阶段可能因驱动阻塞而延长，不能当成纯 JavaScript 耗时。时间单位均为毫秒。

| 场景 | R107 提交 | R108 提交 | R107 等待读回 | R108 等待读回 |
| --- | --- | --- | --- | --- |
| 河谷 | 16.76 | 8.05 | 1,597.34 | 1,639.84 |
| 庭院 | 7.11 | 6.57 | 1,032.95 | 1,046.79 |
| 密林 | 6.02 | 5.96 | 3,113.06 | 2,973.30 |
| 海岸 | 3.96 | 4.29 | 1,053.44 | 1,030.18 |
| 阶地住宅 | 7.41 | 8.97 | 1,586.60 | 1,516.25 |
| 大型街区 | 19.30 | 16.45 | 2,268.71 | 2,272.00 |
| 果园步道 | 7.51 | 10.69 | 2,116.73 | 2,376.04 |
| 池畔聚落 | 9.56 | 12.42 | 1,359.81 | 1,334.41 |
| 林间营地 | 8.64 | 6.12 | 1,584.89 | 1,570.80 |
| 花市广场 | 5.35 | 6.77 | 1,493.54 | 1,458.76 |
| 溪谷栈桥 | 5.85 | 6.39 | 1,737.94 | 1,732.46 |
| 海滨花街 | 5.66 | 8.55 | 1,603.44 | 1,662.45 |

### R108 尾部时间和资源

每组只有八次采样，最近秩的 P95 和 P99 均为该组最大值。吞吐为 1000 除以同步读回的平均毫秒数。加载和切换为单次观察，未隔离初次着色器编译。资源列为 Three.js 计数，不代表显存字节。未在真实显卡、手机或频繁编辑过程中测试。

| 场景 | 均值 ms | P95/P99 ms | 读回帧/秒 | 绘制调用 | 三角形 | 几何体 | 纹理 | 加载 ms | 切换 ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 1,647.89 | 2,691.50 | 0.61 | 71 | 126011 | 160 | 13 | 12079 | 257 |
| 庭院 | 1,053.36 | 1,180.00 | 0.95 | 55 | 72381 | 164 | 12 | 18631 | 12 |
| 密林 | 2,979.26 | 3,426.90 | 0.34 | 52 | 321679 | 161 | 12 | 30820 | 16 |
| 海岸 | 1,034.46 | 1,077.10 | 0.97 | 36 | 48933 | 126 | 11 | 8391 | 11 |
| 阶地住宅 | 1,525.22 | 1,602.70 | 0.66 | 65 | 95179 | 146 | 10 | 12380 | 13 |
| 大型街区 | 2,288.45 | 2,405.40 | 0.44 | 157 | 327794 | 371 | 15 | 41301 | 10 |
| 果园步道 | 2,386.72 | 3,560.80 | 0.42 | 54 | 139425 | 136 | 12 | 15191 | 19 |
| 池畔聚落 | 1,346.84 | 1,415.70 | 0.74 | 69 | 98186 | 153 | 12 | 12598 | 17 |
| 林间营地 | 1,576.92 | 1,648.60 | 0.63 | 80 | 119210 | 160 | 12 | 13057 | 12 |
| 花市广场 | 1,465.54 | 1,560.40 | 0.68 | 67 | 125445 | 147 | 12 | 12687 | 8 |
| 溪谷栈桥 | 1,738.85 | 2,044.80 | 0.58 | 82 | 147987 | 192 | 12 | 17759 | 15 |
| 海滨花街 | 1,671.00 | 1,905.90 | 0.60 | 49 | 100288 | 169 | 12 | 27368 | 20 |

## 六、工程验证与复现

固定帧与计时使用下列提交。拍摄脚本从编辑器工作树读取提交号。验证和归档脚本使用 63d60227baef4709b9cb92e917288a406c3fe946。多智能体并行开展单项试验、证据整理和独立评审。另用本轮脚本复算 R107，结果 JSON 与已发布版本逐字节一致。增量包的基底与跨版本往返测试通过，十种异常输入均被拒绝。

| 用途 | 提交 |
| --- | --- |
| R51 Classic | e2a582f64681765fe6d34721b9de4ef37b0a43ae |
| R95 步行参考脚本 | bf787bf4d88289d8a371f60094aa9524104a827f |
| R32 历史对照 | c01fcff4de2ded228a35bcd7c82b1e838f383f8e |
| R107 对照 | b50bfb0b4511160308c1f7abbfb28e36df0bdffe |
| R107 评审脚本 | c7cb78855d37c8695dcac36d7ab1c3494e8d92c6 |
| 树冠排序试验 | c70884a6c42c3787c5ad51e5c702365f45c021a9 |
| 遮罩试验 | 3f9aa17c6b5009145024a2a6d946dc68154008a3 |
| 包含河床光纹变化的试验 | 2d9ae5aefd98de27e0331ee7022bbede7f351c25 |
| R108 渲染版本 | 9b3354f1dc591529d66533a8aba81e6c5f780631 |

76 个测试文件中 519 项通过。类型检查、改动的 src 文件 ESLint 和生产构建通过。构建仍提示部分压缩后代码块超过 500 kB。评审页在 1350 × 880 和 375 × 770 两种视口下各验证 36 个机位、24 组滑动对比。同步转镜为 1920 × 1080，共 54 秒、216 帧。生产界面检查覆盖 22 个预设，按 Classic、HQ、Ultra、Classic 的顺序切换，四次都检查正面细节、步行入口和街景退出恢复。编辑器中的庭院和果园分别前进约 1.2 格和 1.2 格，退出相机误差为零。另有 25 种异常注入全部被拒绝，包括改动树种原顶点、种植矩阵、遮光表尺寸、像素、采样方式、片元程序和额外绑定。

### 恢复证据与复算

将 [R92 基底](../../artifacts/PetitMaker-R92-data.zip)、[R93 增量](../../artifacts/PetitMaker-R93-delta.zip)、[R94 增量](../../artifacts/PetitMaker-R94-delta.zip)、[R95 增量](../../artifacts/PetitMaker-R95-delta.zip)、[R96 增量](../../artifacts/PetitMaker-R96-delta.zip)、[R97 增量](../../artifacts/PetitMaker-R97-delta.zip)、[R98 增量](../../artifacts/PetitMaker-R98-delta.zip)、[R99 增量](../../artifacts/PetitMaker-R99-delta.zip)、[R100 增量](../../artifacts/PetitMaker-R100-delta.zip)、[R101 增量](../../artifacts/PetitMaker-R101-delta.zip)、[R102 增量](../../artifacts/PetitMaker-R102-delta.zip)、[R103 增量](../../artifacts/PetitMaker-R103-delta.zip)、[R104 增量](../../artifacts/PetitMaker-R104-delta.zip)、[R105 增量](../../artifacts/PetitMaker-R105-delta.zip)、[R106 增量](../../artifacts/PetitMaker-R106-delta.zip)、[R107 增量](../../artifacts/PetitMaker-R107-delta.zip)、[R108 增量](../../artifacts/PetitMaker-R108-delta.zip) 和[结果 JSON](../../artifacts/PetitMaker-R108-results.json)放入仓库的 artifacts 目录。以下 Bash 代码段在同一个 shell 中按顺序执行，从包含本报告的仓库根目录开始。使用 Python 3、Node 24、项目依赖和支持硬链接的临时目录。复算只依赖归档和脚本，无需启动编辑器或重新评分。

归档有 894 个路径、656 份不同内容，其中 314 份复用旧包。复算结果与原 JSON 逐字节一致。重新生成 12 张图板及盲评材料，核对 24 段转镜摘要、四张步行图板和原尺寸补充观察的 24 张输入图片。附加的三个机位各含两版 Classic 和高清原图及相机记录。P7 和 P10 的原尺寸参考另存在 lens/refs 目录中，供附加图板复算。

~~~bash
set -eu
repo=$PWD
s="$repo/scripts/rendering"
a="$repo/artifacts"
base="$a/PetitMaker-R92-data.zip"
delta="$a/PetitMaker-R108-delta.zip"
previous=()
for n in {93..107}; do
  previous+=(--previous "$a/PetitMaker-R$n-delta.zip")
done
work=$(mktemp -d)
evidence="$work/evidence"
export REVIEW_ROOT="$evidence" SCENES="$evidence/twelve"
python3 "$s/check-review-delta.py"
python3 "$s/review-delta.py" verify "$base" "$delta" "${previous[@]}"
python3 "$s/review-delta.py" restore "$base" "$delta" "$evidence" "${previous[@]}"
node "$s/challenge-originals.mjs" "$evidence" 108
node "$s/verify-round108.mjs" "$evidence" >"$work/recompute.json"
cmp "$work/recompute.json" "$a/PetitMaker-R108-results.json"
for k in B G G-wide; do
  node "$s/lens102/check-pair.mjs" "$evidence/lens/"{107,108}"-$k-"{classic,hq}
  node "$s/lens102/board.mjs" "$k" 107 108 "$evidence/lens" "$evidence/lens/refs" "$work/$k.webp"
done
for trial in sort mask; do
  cmp "$evidence/audit107/C-medium-hq.mp4" "$evidence/$trial/check/C-medium-hq.mp4"
done
node "$s/verify-history102.mjs" "$evidence" "9b3354f1dc591529d66533a8aba81e6c5f780631" EFCD 108 >"$work/history.json"
python3 -B - "$work" <<'PYDATA'
import json, sys
from pathlib import Path
folder = Path(sys.argv[1])
result = json.loads((folder / "recompute.json").read_text())
assert result["history"] == json.loads((folder / "history.json").read_text())
PYDATA
mkdir "$work/artifacts"
(cd "$work" && node "$s/audit-lighting90.mjs" 108)
~~~

庭院和果园的附加观察窗的统计另外使用 NumPy 和 Pillow。以下命令仅在临时目录中链接归档内的全尺寸玩家参考。

~~~bash
mkdir -p "$work/stats/artifacts"
ln -s "$evidence/lens/refs" "$work/stats/artifacts/visual-regression"
OPENBLAS_NUM_THREADS=1 python3 -B "$s/lens102/lens_stats.py" "$work/stats" "$evidence/lens" 107 108 >"$work/play.json"
~~~

### 重建图板、盲评材料、视频与交互页

在新目录中重建，保留最初的证据。参考列使用归档的 640 × 360 单格。盲评图板的字节摘要依赖字体与图像库，本轮使用 Noto Sans CJK SC。视频需要 ffmpeg 和 ffprobe，交互检查需要 Playwright 与 Chromium。交互页支持四图、两种滑动对照、像素差定位和同步放大。

~~~bash
set -eu
rebuilt="$work/rebuilt"
mkdir "$rebuilt"
for name in audit51 audit107 audit108 audit-pairs108 audit-pairs108-reverse history108 players extra-refs ratings twelve lens; do
  ln -s "$evidence/$name" "$rebuilt/$name"
done
for name in order blind-hashes native-order; do
  ln -s "$evidence/$name.json" "$rebuilt/$name.json"
done
mkdir -p "$rebuilt/trials108/probes/lens"
for n in 51 107 108; do
  ln -s "$evidence/trials108/probes/lens/$n" "$rebuilt/trials108/probes/lens/$n"
done
export REVIEW_ROOT="$rebuilt"
node "$s/audit-board.mjs" 108
node "$s/wake-board108.mjs" "$evidence" "$work/wake.png"
cmp "$work/wake.png" "$a/PetitMaker-R108-wake.png"
node "$s/audit-board.mjs" 108 CDGK --close
for k in {A..L}; do
  cmp "$rebuilt/audit-board108/$k.json" "$evidence/audit-board108/$k.json"
done
CHECK_BLIND_HASHES=1 node "$s/blind-review.mjs" "$rebuilt" 108 "$work/blind" "$rebuilt/order.json"
node "$s/review95.mjs" --round=108 "$rebuilt" "$work/recompute.json" "$work/site"
node "$s/check-review95.mjs" --round=108 "$work/site/PetitMaker-R108-review.html"
node "$s/native-pairs108.mjs" "$rebuilt" "$work/native"
node "$s/lens-compare.mjs" "$evidence" 108 "$work/lens.html"
node "$s/check-lens-compare.mjs" "$work/lens.html" 108
node "$s/history-board102.mjs" "$rebuilt" "9b3354f1dc591529d66533a8aba81e6c5f780631" "$work/history.webp" 108
node "$s/audit-reel.mjs" 108 ABCDEFGHIJKL "$work/reel.mp4"
~~~

### 从归档重新整理公开证据

这一步可选。从还原目录按清单选取固定帧、原始计时、额外机位、补丁和遮光记录，再从重建图板提取玩家参考单格。ZIP 时间戳可能不同，以下核对归档成员的内容。

~~~bash
set -eu
python3 -B "$s/stage-round108.py" "$evidence" "$work/public"
node "$s/stage-reference108.mjs" "$rebuilt" "$work/public"
diff -qr "$evidence" "$work/public"
python3 "$s/review-delta.py" pack "$base" "$work/new-delta.zip" "$work/public" "${previous[@]}"
~~~

### 再次拍摄和正式计时

复拍需要两个已安装依赖的独立工作树。将绝对路径变量 prev 和 next 分别指向 b50bfb0b 和 9b3354f1。在两个终端依次运行 npm run dev -- --host 127.0.0.1 --strictPort --port 5370 和 npm run dev -- --host 127.0.0.1 --strictPort --port 5371。拍摄脚本使用包含本报告的版本。历史对照另从渲染工作树读取固定摘要的 capture.mjs。复拍会产生新的计时与评审顺序，不能与归档原件混用。计时期间停下其他渲染、构建和测试。

~~~bash
set -eu
test "$(git -C "$prev" rev-parse HEAD)" = b50bfb0b4511160308c1f7abbfb28e36df0bdffe
test "$(git -C "$next" rev-parse HEAD)" = 9b3354f1dc591529d66533a8aba81e6c5f780631
out="$work/recapture"
mkdir -p "$out/twelve"
for name in players extra-refs audit51 audit107; do
  ln -s "$evidence/$name" "$out/$name"
done
cp "$evidence"/twelve/?.json "$out/twelve/"
cp "$s/twelve-views.json" "$out/twelve/views.json"
export REVIEW_ROOT="$out" SCENES="$out/twelve"
export PREVIOUS_URL=http://127.0.0.1:5370 EDITOR_URL=http://127.0.0.1:5371
export NODE_DISABLE_COMPILE_CACHE=1 WIDTH=1280 HEIGHT=720 QUALITY=full WARM_SMALL=1 START_POSED=1 SAMPLES=1
t="$out/trials108"
mkdir -p "$t/source" "$t/probes/weather/108" "$t/probes/lens"
ln -s "$evidence/trials108/probes/weather/107" "$t/probes/weather/107"
for n in 51 107; do
  ln -s "$evidence/trials108/probes/lens/$n" "$t/probes/lens/$n"
done
cd "$next"
git diff --exit-code HEAD -- src public
git diff --exit-code 17e7b239 HEAD -- src/assets public src/config/catalog
node "$s/audit-saves.mjs" "$out/catalog"
for k in G C D K; do
  TRAIL_RENDERER_ROOT="$next" TRAIL_SOURCE="" STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_TRAIL=1 MODES=classic,hq TRAIL_VIEW_JSON="$(node -p "JSON.stringify(require('$s/trail-views95.json')['$k'])")" node "$s/capture.mjs" "$t/probes/lens/108" "$k" trail
done
node "$s/audit-board.mjs" 108 CDGK --close
mkdir -p "$out/lens"
for k in G B G-wide; do
  for mode in hq classic; do
    ln -s "$evidence/lens/107-$k-$mode" "$out/lens/107-$k-$mode"
    MODE="$mode" node "$s/lens102/capture.mjs" "$k" "$out/lens/108-$k-$mode"
  done
  node "$s/lens102/check-pair.mjs" "$out/lens/"{107,108}"-$k-"{classic,hq}
done
STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_SETTLE=1 MODES=classic,hq CHECK_ROADS=1 CHECK_LOD=1 MOVIE_VIEW=medium VIDEO_SECONDS=2 VIDEO_FPS=4 SWEEP=8 node "$s/capture.mjs" "$out/audit108" JBEFCGDKLHIA audit
node "$s/audit-board.mjs" 108
node "$s/audit-tree-geometry.mjs" --captures="$out/audit108" >"$out/trees.json"
STRICT_CATALOG=1 STRICT_NORMALS=1 MODES=classic,hq CHECK_SOURCE=1 node "$s/capture.mjs" "$out/first" EFBGACJKDLIH medium
cp "$out/first/"?-sources.json "$t/source/"
node "$s/audit-buried-batches.mjs" "$t/source"
node "$s/audit-local-terrain.mjs" "$t/source" >"$t/source/local.json"
node "$s/audit-margin-terrain.mjs" "$t/source" >"$t/source/margin.json"
STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_SETTLE=1 MODES=night,sunset,snow,ungraded,hq node "$s/capture.mjs" "$t/probes/weather/108" J focus
node "$s/audit-market-weather.mjs" "$t/probes/weather" 108
node "$s/blind-review.mjs" "$out" 108 "$out/blinded" "$out/order.json"
node "$s/native-pairs108.mjs" "$out" "$out/native"
node "$s/check-photo-walk.mjs"
TRAIL_UI=1 TRAIL_MAP=G TRAIL_VIEW_JSON="$(node -p "JSON.stringify(require('$s/trail-views95.json').G)")" node "$s/check-photo-walk.mjs"
CHECK_SETTLE=1 CHECK_ROADS=1 PAIRS=8 node "$s/audit-pairs.mjs" 108 "$prev" AFEGIBDJLKHC
CHECK_SETTLE=1 REVERSE_CLIENTS=1 PAIRS=8 node "$s/audit-pairs.mjs" 108 "$prev" FCDG
~~~

在相同端口重新启动两端服务后，按同一换序设置测余下八景。

~~~bash
cd "$next"
CHECK_SETTLE=1 REVERSE_CLIENTS=1 PAIRS=8 node "$s/audit-pairs.mjs" 108 "$prev" AEIBJLKH
~~~

### 复拍历史对照

正式计时结束后，在 5373 端口启动 R32 的干净工作树，绝对路径记为 OLD32。R108 保持使用 5371 端口。历史复测复用上面新拍的 R108 中景做校验，运行期间暂停其他渲染和构建。

~~~bash
set -eu
test "$(git -C "$OLD32" rev-parse HEAD)" = c01fcff4de2ded228a35bcd7c82b1e838f383f8e
node "$s/history-pairs102.mjs" "$out" "$OLD32" "$next" EFCD 108
node "$s/verify-history102.mjs" "$out" "9b3354f1dc591529d66533a8aba81e6c5f780631" EFCD 108 >"$out/history.json"
~~~

### 单项试验复拍

另在 R107 和 R108 两份服务上复拍落点，复用 5370 与 5371 端口。该命令只写入新建的临时证据目录。

~~~bash
(cd "$next" && node "$s/return-control108.mjs" "$out")
bash "$s/capture-wake108.sh" "$out" "$prev" "$next"
node "$s/wake-board108.mjs" "$out" "$work/live-wake.png"
~~~

以下脚本复拍单项试验。补丁均相对 R107 导出，试验工作树由补丁生成。分别将试验提交检出到带依赖的独立目录，把路径记为 trial。在 5374 端口为该目录单独运行 Vite，保留 5370 的对照服务。重新提交补丁后 Git 标识不同，复拍结果不要覆盖归档。试验提交仅保存在工作区，补丁随证据包提供。

~~~bash
for variant in sort mask foam; do
  git -C "$prev" apply --check "$evidence/patches/$variant.patch"
done
~~~

对 sort 和 mask 分别设置 variant 和 trial，启动对应服务后各执行一次。

~~~bash
(
  cd "$trial"
  export REVIEW_ROOT="$out/$variant" EDITOR_URL=http://127.0.0.1:5374
  mkdir -p "$REVIEW_ROOT"
  for n in 51 107; do ln -s "$evidence/audit$n" "$REVIEW_ROOT/audit$n"; done
  ln -s check "$REVIEW_ROOT/audit108"
  STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_SETTLE=1 MODES=classic,hq MOVIE_VIEW=medium VIDEO_SECONDS=2 VIDEO_FPS=4 SWEEP=8 node "$s/capture.mjs" "$REVIEW_ROOT/check" C audit
  cmp "$REVIEW_ROOT/check/C-medium-hq.mp4" "$evidence/audit107/C-medium-hq.mp4"
  CHECK_SETTLE=1 PAIRS=8 node "$s/audit-pairs.mjs" 108 "$prev" C
  CHECK_SETTLE=1 REVERSE_CLIENTS=1 PAIRS=8 node "$s/audit-pairs.mjs" 108 "$prev" C
)
~~~

最后将 trial 和 5374 服务指向 foam 试验，另拍两张中景、两组落点与夜景。night/108 为未采用的试验版本，night/release 为本轮渲染提交。

~~~bash
(
  cd "$trial"
  export EDITOR_URL=http://127.0.0.1:5374
  MODES=hq node "$s/capture.mjs" "$out/foam" AD medium
  STRICT_CATALOG=1 STRICT_NORMALS=1 SAMPLE_MOTION=2,2.25,2.5,2.75 MODES=hq node "$s/capture.mjs" "$out/foam" HK focus
  STRICT_CATALOG=1 STRICT_NORMALS=1 MODES=night node "$s/capture.mjs" "$out/night/108" EK focus
)
(cd "$prev" && EDITOR_URL="$PREVIOUS_URL" MODES=night node "$s/capture.mjs" "$out/night/107" EK focus)
(cd "$next" && MODES=night node "$s/capture.mjs" "$out/night/release" EK focus)
~~~

另在干净的 R108 渲染工作树运行测试和生产构建。界面检查需要将生产构建通过 Vite preview 运行在 127.0.0.1 的 5187 端口，检查脚本从包含本报告的工作树读取。

~~~bash
cd "$next"
npm run test:run -- --fsModuleCache=false --maxWorkers=1 --testTimeout=180000 --hookTimeout=180000 src/__tests__/view/map3d src/__tests__/spec/interface/{one-view.test.tsx,scene-views.test.ts,scene-chrome.test.tsx}
node_modules/.bin/tsc -p src/__tests__/tsconfig.json
git diff --name-only -z b6beadf3 HEAD -- 'src/*.ts' 'src/*.tsx' | xargs -0 node_modules/.bin/eslint
npm run build
~~~

另开终端，在 next 工作树运行 npm run preview -- --host 127.0.0.1 --port 5187 --strictPort。回到原 shell 后执行以下检查。

~~~bash
cd "$next"
PROD_ROUND=108 node "$s/check-street-production.mjs"
cd "$repo"
~~~

本轮图板、视频、交互页、构建差分、结果和增量证据保存在工作区。完整网页 ZIP 通过临时卷提供，可从 [R92 构建基底](../../artifacts/PetitMaker-R92-web.zip) 和 [R108 构建差分](../../artifacts/PetitMaker-R108-web.zip.zst) 恢复，校验值见下表。本轮通过硬链接复用了 408 个相同静态资源和 235 个相同的临时采集文件。为腾出采集空间，先核验并合并 30 份相同的 R107 临时副本，再回收干净的试验工作树。保留本地分支与 /workspace/scratch/r108 下的 restore.sh 和 restore2.sh。旧轮公开图板、原始帧与发行包保留。R106、R107 共 24 张内部图板 PNG 在重新生成并逐字节核对后回收，R93 至 R105 共 144 份临时来源记录在核验过归档原件后回收。需要恢复时，在仓库根目录预留足够空间并运行下列命令。

~~~bash
scratch=/workspace/scratch/r108
python3 -B "$scratch/boards108.py" restore --rounds 106 107 --confirm 137d0081da49652b96e737f9dbe261bb34f7706e80c3277f2d6bdf5b05328144
python3 -B "$scratch/space/source-copies.py" restore b2680c8f584290612d24d0c63a37f94ff937f19168f8e7309df1e92fd107ab1a
~~~

另在 /workspace/scratch 内压缩保存 956 份旧日志、复算记录及构建缓存，在早期临时目录内为 55 份相同的 package-lock.json 建立相对链接。未改动当前仓库依赖。需要改动这些旧工作副本或复跑旧脚本时先执行以下命令，避免写入共享文件。

~~~bash
python3 -B /workspace/scratch/r108/store/cache108.py restore --confirm 562789dceb9760c219c291d403a6274c0780a74b444fcccc9b25406bd4376423
~~~

~~~bash
set -eu
cd "$repo"
zstd -d --long=28 --patch-from=artifacts/PetitMaker-R92-web.zip artifacts/PetitMaker-R108-web.zip.zst -o "$work/PetitMaker-R108-web.zip"
sha256sum "$work/PetitMaker-R108-web.zip"
~~~

## 七、交付文件

| 文件 | MiB | SHA-256 |
| --- | --- | --- |
| PetitMaker-R108-B.webp | 0.68 | `893e8e46f24feb6b4031d1dd3acef2aed4f48dad5b122b8183fa288698c402e2` |
| PetitMaker-R108-G-wide.webp | 0.51 | `4e78f8270ed7731e8e934e6cb996483882e8ee4ca2f7a9e860f002edc336053f` |
| PetitMaker-R108-G.webp | 0.45 | `155ffcc4868eb9a929097db99bdcecb6f151fba7a5901e2ba9fe3e7ffe482bb5` |
| PetitMaker-R108-delta.zip | 52.14 | `5f9cc35333073b03a14ec2fc1b48a4dc7846cde1d446cd8addf3e282181244f9` |
| PetitMaker-R108-history.webp | 1.50 | `9d0e3c1a67053e864b9048078a469288ac1ddba250ee298627c31f52525c2463` |
| PetitMaker-R108-lens.html | 6.66 | `76c2c5dc55e2527cc09f64952fc12eb1b9c3beb19f8161426ff108f3762787c9` |
| PetitMaker-R108-lighting.png | 1.43 | `6b501da52a44f98d9297cbb38295fbc40d208b2277603595fcc3ea883c6d75fc` |
| PetitMaker-R108-reel.mp4 | 20.51 | `b4f8c30c3c3d3de699026216681658513ad390bbefcb72c7cddd44e79e4f4197` |
| PetitMaker-R108-results.json | 0.35 | `b65018ffe348628fd21d2e5a6f6d6b4c2e8e28050c1285558d79de793addc240` |
| PetitMaker-R108-review.html | 15.66 | `fdc14a72c467ccac36b065cd34e3c11a486acfcf7ca202ef7babf20273387dca` |
| PetitMaker-R108-wake.png | 2.19 | `e95a57cf04d6b36cc739cd71c8a828c25a09a391dc3fe9eeccc5978c3ba5634d` |
| PetitMaker-R108-web.zip | 113.42 | `985d01cbc7ec26c66a15caa62f51154799a1b9e0a1bf4abef5fec43a04eec10e` |
| PetitMaker-R108-web.zip.zst | 2.43 | `b3cf9b5013d94814719ecb5a4bf5a3500a8bde98a51dea22864942d639d6fb8d` |

## 后续验证

先对密林以固定镜头和连续移动镜头分别量测树冠着色与阴影读取开销。本轮相对 R32 少 12 次绘制和 122,804 个三角形，六对仍全部变慢。果园的分批结果一慢一快，合并后慢 5.58%，需分开复测。栈桥和花街两批方向都偏慢，保留无水花改动的独立对照后再归因。

画面优先解决果园、密林和花市的树冠层次，试验把原叶面上的碎亮点收拢到连续的受光区域，检查是否能看清树种和枝叶前后关系。树干、道路和建筑保持存档原件。先验证花市铺装、门面和摊位，再让独立评审看原尺寸及转镜。当前方案尚未验证能提高盲评分。
