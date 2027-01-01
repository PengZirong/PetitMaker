# R106　树冠侧光、预绘实测与原资产复核

十二景同口径盲评均分从 64.96 到 64.96。提高 0 景，下降 0 景，持平 12 景。最高为河谷 70.49，最低为密林 59.41。0/12 达到 95 分。完整档首轮十二景的中位耗时之和变化 -0.31%，96 对中有 48 对更快。换序复测十二景变化 -0.54%，96 对中有 51 对更快。

原资产核验通过。十二份存档共 7,224 个放置项，64 张 Classic 与 R51 相同。花市广场的 168 格花园石路沿用原材质，三个机位九个铺装检查框共 99,274 像素与 R105 高清完全一致。全场云影、全树冠补光和树冠深度预绘均未合入。本轮保留了原树模型上的侧光调整，两位评审都未分出明显优劣。十二景画质目标尚未达到。

合并两批后，完整档十二景中位耗时之和下降 0.38%，R106 在 99/192 对中更快，无法判定稳定提速。相对 R105，海岸和果园两批都慢。相对 R32，密林慢 16.82%，六对全部回退。大型街区快 33.21%，海岸快 12.82%，阶地住宅快 2.09%，其中阶地住宅的去一对范围跨过零。完整档性能仍未通过。

[交互评审页](../../artifacts/PetitMaker-R106-review.html) · [转镜对照](../../artifacts/PetitMaker-R106-reel.mp4) · [局部差异图](../../artifacts/PetitMaker-R106-lighting.png) · [实测数据](../../artifacts/PetitMaker-R106-results.json) · [构建](../../artifacts/PetitMaker-R106-web.zip)

## 一、十二景独立复评

四列依次为其他存档的玩家实机、R51 Classic、R105 高清、R106 高清。后三列固定同一存档、相机与时钟，渲染尺寸 1280 × 720。A 至 D 每景两机位，其余每景三机位，共 32 组。玩家图用来判断空间尺度、配色和质感，无法做逐像素配准。

正式评审材料将两版静图和对应转镜逐景随机分配到 X、Y 列，图板固定保留实机和原版两列。每景一张图板，每格 640 × 360，转镜每版两秒，每秒四帧，合计 24 段、192 帧。评审前未提供版本对应关系与历史分数。保留所有分项与文字理由。两版在本轮重评，不能与上一轮不同评审直接相减。四处沿用的步行视角单独列示，不纳入固定场景评分。

| 机位对照 | R105 | R106 | 分差 | R106 匿名列 | 评审首项建议 |
| --- | --- | --- | --- | --- | --- |
| [A 河谷](../../artifacts/visual-regression/audit-board106/A.webp) | 70.49 | 70.49 | +0.00 | X | 分开各级水幕与白沫的变化节奏，增强桥下水面投影 |
| [B 庭院](../../artifacts/visual-regression/audit-board106/B.webp) | 60.51 | 60.51 | +0.00 | X | 给石路加细边和接地阴影，强化门灯对门框与台阶的照明 |
| [C 密林](../../artifacts/visual-regression/audit-board106/C.webp) | 59.41 | 59.41 | +0.00 | X | 用有缺口和下垂叶尖的枝簇打散树冠轮廓，给林下增加斑驳透光 |
| [D 海岸](../../artifacts/visual-regression/audit-board106/D.webp) | 65.07 | 65.07 | +0.00 | X | 丰富浅水底部光纹与浪花冲退，降低沙面亮度并细化木平台 |
| [E 阶地住宅](../../artifacts/visual-regression/audit-board106/E.webp) | 64.10 | 64.10 | +0.00 | Y | 拉开土层与草缘的厚薄变化，弱化河岸黑线和叶片硬折面 |
| [F 大型街区](../../artifacts/visual-regression/audit-board106/F.webp) | 66.74 | 66.74 | +0.00 | Y | 让粗树干在根部自然外扩并分枝，增加树冠下垂叶簇 |
| [G 果园步道](../../artifacts/visual-regression/audit-board106/G.webp) | 59.78 | 59.78 | +0.00 | X | 让果树树干有曲度和根部起伏，果实周围补叶片遮挡与局部投影 |
| [H 池畔聚落](../../artifacts/visual-regression/audit-board106/H.webp) | 67.92 | 67.92 | +0.00 | Y | 保留池底光纹，增加跌水撞击后的涟漪和泡沫，细化花冠边缘 |
| [I 林间营地](../../artifacts/visual-regression/audit-board106/I.webp) | 66.35 | 66.35 | +0.00 | X | 强化营火明暗起伏和火星，减少土路边缘的整齐折角 |
| [J 花市广场](../../artifacts/visual-regression/audit-board106/J.webp) | 64.35 | 64.35 | +0.00 | X | 收细铺石并增加路缘压边，让摊前陈列有暖色亮点 |
| [K 溪谷栈桥](../../artifacts/visual-regression/audit-board106/K.webp) | 69.31 | 69.31 | +0.00 | X | 收窄岸线暗边，让落水白沫向下游扩散并渐隐 |
| [L 海滨花街](../../artifacts/visual-regression/audit-board106/L.webp) | 65.45 | 65.45 | +0.00 | X | 压低石路对比度，补足摊台细节，给花树加少量独立飘瓣 |

按九项指标加权，单项满分 10 分。每列分别排除不可见项，再以可见项的加权平均乘以 10，四舍五入到百分制小数点后两位。下表仅在两版均可见的场景内取分项平均。Classic 作为原始资产和构图基线，未参加匿名版本评分。

| 指标 | 权重 | 可见景数 | R105 | R106 |
| --- | --- | --- | --- | --- |
| 地形与草皮 | 15% | 12 | 6.51 | 6.51 |
| 植被与树木 | 20% | 12 | 6.22 | 6.22 |
| 水体与瀑布 | 15% | 12 | 6.37 | 6.37 |
| 建筑与物体 | 15% | 11 | 6.62 | 6.62 |
| 光照与阴影 | 15% | 12 | 6.82 | 6.82 |
| 色彩与材质 | 8% | 12 | 6.58 | 6.58 |
| 相机与空间 | 5% | 12 | 7.03 | 7.03 |
| 环境氛围 | 4% | 12 | 6.66 | 6.66 |
| 动态表现 | 3% | 12 | 5.69 | 5.69 |

十二景逐一同分。密林中没有可辨认的建筑或独立道具，两列均剔除该项后按剩余权重计算。R105 上轮为 63.58，本轮重评为 64.96。这两个值来自不同评审，不记为技术进步。同一评审并排比较 R105 和 R106，均分差为 0.00。

另一位独立评审查看了八组原尺寸图，八组均无偏好。即使在密林玩家视角，银杏叶纹、受光和林下阴影也很难区分两版优劣。树冠分层和道路边缘仍然生硬，浅海浪花、树叶和火焰的动态偏弱。侧光改动通过了原资产检查，现有评审没有显示出可辨认的整体收益。


## 二、沿用四处步行机位

从 3D 自由视角将画心对准路面、桥面或近岸水面，从“标定”选择“从这里逛”。R106 使用与 R105 相同的[起始视角](../../scripts/rendering/trail-views95.json)，独立选择落脚点。对照使用 R105 已归档的实拍，另保留 R51 在同一落脚点回放的原版照片。

逐项核对三版的投影和视图矩阵、存档物件数、镜头方向、时钟及落脚方案。眼高为站立面上方 1.3 格。R106 的两种模式共八次退出相机记录均还原，两版 Classic 在四处机位与 R51 的 PNG 逐字节相同。下表记录 R106 的三次选点查询，单位为毫秒，可能包含首次碰撞索引构建，不含绘制。像素差取 R105 和 R106 高清画面。

| 步行机位 | 眼位 x、y、z | 俯角 | Classic 三次 | 高清三次 | 变化像素 | 最大通道差 |
| --- | --- | --- | --- | --- | --- | --- |
| [C 密林](../../artifacts/visual-regression/audit-board106/C-trail.webp) | -23.24 / 1.38 / -19.72 | 6.40° | 63.80 / 14.40 / 4.50 | 2.90 / 1.70 / 1.90 | 121,068 | 32 |
| [D 海岸](../../artifacts/visual-regression/audit-board106/D-trail.webp) | -14.82 / 1.38 / 56.37 | 3.42° | 34.40 / 4.00 / 1.10 | 1.60 / 1.30 / 1.20 | 0 | 0 |
| [G 果园步道](../../artifacts/visual-regression/audit-board106/G-trail.webp) | -25.70 / 1.38 / -22.45 | 6.40° | 39.10 / 1.30 / 0.70 | 1.70 / 1.00 / 0.90 | 127,495 | 34 |
| [K 溪谷栈桥](../../artifacts/visual-regression/audit-board106/K-trail.webp) | -21.28 / 1.38 / -23.00 | 0.74° | 26.30 / 1.70 / 1.10 | 7.10 / 1.50 / 1.40 | 124,377 | 50 |

### 原尺寸补充观察

另一位独立评审查看八组原尺寸静帧。沿用阶地住宅、池畔聚落、溪谷栈桥近景，河谷中景，密林玩家构图，海岸与溪谷栈桥步行镜头。另保留庭院玩家构图，观察门前台阶和路口。八处均与 R105 的补充观察机位一致。每组含一张玩家参考和两版各自的高清画面。评审前分别打乱两版的顺序。这项观察只用于判断局部光照与空间层次，不重算正式成绩。


| 机位 | X / Y | 偏好 | 理由 | 主要问题 |
| --- | --- | --- | --- | --- |
| 阶地住宅近景 | R105 / R106 | 持平 | 石阶、路灯投影和池水反光看不出明显差别。 | 石路与草地交界太直，坡壁的深浅条纹重复明显。 |
| 河谷中景 | R105 / R106 | 持平 | 远处层层瀑布的白沫和近处河床的明暗层次相近。 | 远景草坡偏灰，草簇轮廓细碎，河岸折角偏硬。 |
| 池畔聚落近景 | R105 / R106 | 持平 | 上下两层瀑布的亮边、水纹和树影肉眼难分。 | 下层瀑布两侧像直切的壁面，底部白沫较糊。 |
| 溪谷栈桥近景 | R106 / R105 | 持平 | 桥面、右岸树影及中央水纹的清晰度相近。 | 上游水面偏平，近景桥板明暗条纹过于规整。 |
| 庭院玩家构图 | R105 / R106 | 持平 | 屋顶瓦片、门灯暖光和石子路的质感没有明显差异。 | 石子路纹理重复，路边的石块被齐整截断。 |
| 密林玩家构图 | R106 / R105 | 持平 | 金色和绿色树冠的叶纹、受光及林下阴影很接近。 | 金色树冠分层像一摞圆盘，深绿树冠暗部挤成一片。 |
| 海岸步行 | R105 / R106 | 持平 | 沙地亮度、岩石阴影与海面色带看不出区别。 | 海面偏平，浅水区缺少清晰的水纹和浪花，远山棱角生硬。 |
| 溪谷栈桥步行 | R105 / R106 | 持平 | 桥栏受光、两侧树冠和远处雾色没有明显优劣。 | 近景木板纹理像平行色带，左侧树冠底面分层生硬。 |

## 三、原始材质与存档

图鉴及原资产对照 17e7b239 与 R51。十二份公开测试存档有 170 种条目、7,224 个放置项，其中有 3,908 个道路格、3,316 个模型实例。核对加载、Classic、高清、恢复 Classic 的记录，规范化临时 UUID 后保留引用关系。未将私人蓝图纳入公开测试证据。

核对 325 组模型、56 组树木数据、169 组受光绑定和 15 批道路，包含材质和纹理引用、模型顶点及法线、涂装、道路 UV、物件摆放和恢复状态。R105 与 R106 各 32 张固定机位 Classic 合计 64 张与 R51 的 PNG 字节一致。复算还校验 R51 的原始像素、相机和旧版资产绑定的固定摘要，避免两版一起改动仍被判为一致。

逐格核对 283,920 格地形，14 批地表被完全遮盖，3 批为大型街区的底层补面。每个存档按原版和高清两组进行核对，24 组地块检查各拒绝两项异常。下表中的高清变化像素是逐景所有正式机位的总数。它反映画面差异，资产身份由上述记录和原始摘要单独检查。

| 场景 | 物件组 | 树木流 | 受光绑定 | 道路批次 | 高清变化像素 | 最大差值 |
| --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 15 | 5 | 9 | 1 | 213,893 | 51 |
| 庭院 | 15 | 3 | 10 | 1 | 61,147 | 21 |
| 密林 | 12 | 5 | 9 | 1 | 826,501 | 50 |
| 海岸 | 8 | 1 | 5 | 0 | 150,977 | 24 |
| 阶地住宅 | 16 | 0 | 13 | 1 | 0 | 0 |
| 大型街区 | 151 | 12 | 37 | 5 | 147,029 | 49 |
| 果园步道 | 15 | 6 | 11 | 1 | 1,243,472 | 44 |
| 池畔聚落 | 16 | 5 | 12 | 1 | 99,336 | 35 |
| 林间营地 | 16 | 3 | 12 | 1 | 364,356 | 46 |
| 花市广场 | 25 | 5 | 21 | 1 | 88,960 | 33 |
| 溪谷栈桥 | 16 | 5 | 13 | 1 | 297,594 | 51 |
| 海滨花街 | 20 | 6 | 17 | 1 | 166,778 | 39 |

### J 花市广场

三个机位各三个铺装检查框合计 99,274 个像素，R106 高清与 R105 高清相差 0 个。近景另取门面、柜台、招牌、花坛、横路和路口六框，每种模式检查 131,309 个位置。两套区域有重叠，不能直接相加。各框均检查零差异，整帧变化点单列。

| 模式 | 全帧变化点 | 门面 | 柜台 | 招牌 | 花坛 | 横路 | 路口 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| night | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| sunset | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| snow | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ungraded | 35050 | 0 | 0 | 0 | 0 | 0 | 0 |
| hq | 35068 | 0 | 0 | 0 | 0 | 0 | 0 |

## 四、庭院与果园的 Play 视角

[原尺寸滑动对比](../../artifacts/PetitMaker-R106-lens.html) · [庭院门廊](../../artifacts/PetitMaker-R106-B.webp) · [果园人物尺度](../../artifacts/PetitMaker-R106-G.webp) · [果园双树间距](../../artifacts/PetitMaker-R106-G-wide.webp)

三张附加图板使用玩家参考原图和两版各自进入 Play 后的实拍，分别校验同一机位的相机矩阵与存档摘要。两版 Classic 图像逐字节相同，合并展示。附加机位不参与盲评。

庭院 Play 的两版高清 PNG 完全一致，适合作为不应变化的对照。果园近景和广角能看到相邻树冠的受光变化，枝干、树果和道路仍在原处。近景中路面与草地的交界呈直角，中央黄色标记也遮住一部分路面。对照保留这些实际显示内容。

[取样程序](../../scripts/rendering/lens102/lens_stats.py)在果园人物尺度画面和 P10 参考图中各取三个固定框。仅统计绿通道大于红通道的像素，将 8 位 RGB 按 0.2126、0.7152、0.0722 加权。下表为中位数。P10 的地图、相机、光照和分辨率不同，只作为用色参考。

| 位置 | 玩家 P10 | R105 | R106 |
| --- | ---: | ---: | ---: |
| 左下叶层 | 47.47 | 47.04 | 48.96 |
| 左中叶层 | 67.18 | 60.39 | 58.82 |
| 右侧树冠 | 54.76 | 40.89 | 39.89 |

左下叶层变亮，另外两区反而更暗。右侧与 P10 相似区域相差 14.87，侧光没有解决右侧整团压暗的问题。三个区域的中位数均未更接近 P10。

### 树冠侧光的作用范围

[银杏、果园、营地原尺寸裁片](../../artifacts/PetitMaker-R106-canopy.png)保留玩家构图，后三列直接裁自原版和两版高清实拍。[树木着色器](../../src/view/map3d/vegetation/layer.ts)在现有叶片顶点上计算侧光。先根据枝条与太阳水平方向的夹角、树冠空隙计算向光程度，再根据叶片朝上程度限制果树下层补光。叶面原有明暗纹理、UV、法线、风动和片元纹理采样保持不变。该项调整避开果实、针叶、树皮和花瓣，积雪时关闭。没有给存档额外放置树木。

裁片各为 448 × 252 像素。按每个像素 RGB 三通道的最大绝对差计，密林、果园与营地各窗口平均差为 4.27、1.68、2.42，最大差为 46、17、42。画面变化不足以消除以下差距。

| 实拍位置 | 仍可见的问题 | 下一次验证方式 |
| --- | --- | --- |
| C 密林中景，中央三株银杏 | 叶层像叠放的圆盘，侧光拉开明暗后仍能看出相同轮廓 | 基于原树模型的叶片朝向和已有纹理试算细碎透光，用玩家视角检查重复图案 |
| G 果园 Play，右树与路边 | 冠底偏暗，果实与枝叶衔接生硬，路边呈阶梯状 | 分开检查间接光和阴影遮挡，在保护道路 UV 的前提下检查边界采样 |
| F 大型街区侧视，左下树干和右侧粉树 | 树干笔直，连续种植能看出轮廓重复 | 在原模型上复查枝干明暗变化，保留原种植方向与碰撞范围 |
| J 花市近景，摊位前方 | 铺石的对比度抢过柜台和货物，草石交界笔直 | 固定铺石检查框，先测试摊下间接光与物件接触阴影 |
| K 溪谷栈桥与 H 池畔近景 | 跌水白沫集中在窄带中，向下游传播很弱 | 根据同一水面的落水位置试算扩散，逐帧检查相邻地块和斜岸截断 |



### 同机位的整帧绘制量

从证据包 audit105 和 audit106 的逐帧记录中，对比 32 个高清机位的绘制调用、三角形、几何体和纹理数量。四项均相同的有 32 个机位，存在变化的有 0 个机位。整帧还包括地面和建筑。资源计数不能证明原资产身份，因此另行检查绑定。


### 树木间遮光

[遮光表校验](../../scripts/rendering/verify-grove97.mjs)逐一核对原模型顶点、变换摘要、采样器、绑定对象和已链接的着色器。通过独立的邻树配对算法复算每个字节，并校验 R92 保留的资产摘要。共 11 张表，1,096,128 字节，2,567 个方向通道非零。树木顶点共有 21 处绑定。


### 局部变化

下表沿用既有七个 400 × 200 像素观察窗，及[机位清单](../../scripts/rendering/details104.mjs)中的庭院玩家构图的门前石路和路口，左上角坐标为 (456, 286)。八处窗口均沿用 R105 机位与坐标。果园近景和花市侧景继续用于局部观察。明度按 RGB 三通道乘以 0.2126、0.7152、0.0722 求和。离线页的差异图从无损 PNG 取每 2 × 2 区域的最大通道差，WebP 只用作查看。

| 机位 | 变化点 | 通道差至少 8 | 最大通道差 | 明度均值变化 |
| --- | --- | --- | --- | --- |
| B-player | 0 | 0 | 0 | +0.000 |
| E-focus | 0 | 0 | 0 | +0.000 |
| A-medium | 9152 | 2518 | 32 | -0.253 |
| H-focus | 0 | 0 | 0 | +0.000 |
| K-focus | 0 | 0 | 0 | +0.000 |
| G-focus | 49358 | 5253 | 15 | -0.310 |
| C-player | 64203 | 20099 | 35 | +1.194 |
| J-side | 0 | 0 | 0 | +0.000 |

### 同机位画面统计

逐帧从无损 PNG 计算，结果 JSON 中的 metrics 包含 36 个机位、三版共 108 帧。每帧提供 RGB、明度、HSV 饱和度的 16 档直方图。下表只对正式机位求等权平均，同一格按 R105 / R106 排列。局部对比为水平和竖直两侧邻点的平均绝对明度差。边缘指横纵两侧差构成的向量长度至少 24。高频残差是中心与上下左右均值的绝对差。绿色占比指 G 同时高出 R、B 超过 8 的像素比例，无法直接换算植被覆盖。未按画面明暗推断实际阴影覆盖，也未对不同存档的玩家图套用像素相似度评分。

| 场景 | 平均明度 | 平均饱和度 % | 局部对比 | 边缘 % | 高频残差 | 绿色 % |
| --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 138.348 / 138.166 | 46.533 / 46.539 | 5.546 / 5.539 | 9.851 / 9.829 | 1.812 / 1.808 | 74.654 / 74.681 |
| 庭院 | 151.043 / 150.937 | 41.200 / 41.213 | 5.969 / 5.965 | 12.308 / 12.295 | 1.929 / 1.927 | 69.408 / 69.348 |
| 密林 | 124.598 / 125.013 | 47.301 / 47.323 | 7.161 / 7.214 | 12.726 / 12.932 | 2.505 / 2.516 | 55.761 / 55.829 |
| 海岸 | 162.112 / 161.812 | 41.962 / 42.032 | 4.216 / 4.195 | 6.379 / 6.329 | 1.340 / 1.332 | 43.896 / 43.687 |
| 阶地住宅 | 146.949 / 146.949 | 40.027 / 40.027 | 4.868 / 4.868 | 8.841 / 8.841 | 1.654 / 1.654 | 63.983 / 63.983 |
| 大型街区 | 140.691 / 140.939 | 47.377 / 47.377 | 6.346 / 6.362 | 12.196 / 12.252 | 2.234 / 2.238 | 52.088 / 52.089 |
| 果园步道 | 113.370 / 114.002 | 46.914 / 46.976 | 5.693 / 5.734 | 8.993 / 9.111 | 1.922 / 1.933 | 66.858 / 66.872 |
| 池畔聚落 | 138.518 / 138.522 | 44.297 / 44.304 | 5.516 / 5.517 | 9.680 / 9.692 | 1.766 / 1.766 | 72.788 / 72.814 |
| 林间营地 | 127.866 / 128.311 | 47.284 / 47.299 | 5.562 / 5.580 | 9.239 / 9.326 | 1.940 / 1.945 | 72.227 / 72.219 |
| 花市广场 | 145.860 / 145.953 | 38.261 / 38.272 | 8.549 / 8.557 | 18.347 / 18.372 | 2.714 / 2.717 | 47.810 / 47.844 |
| 溪谷栈桥 | 137.996 / 137.944 | 44.665 / 44.682 | 5.638 / 5.642 | 9.776 / 9.802 | 1.920 / 1.921 | 67.185 / 67.209 |
| 海滨花街 | 152.365 / 152.390 | 38.083 / 38.119 | 6.461 / 6.463 | 12.505 / 12.515 | 2.132 / 2.133 | 44.554 / 44.457 |

## 五、完整档性能

Chromium 的 ANGLE Vulkan SwiftShader 软件光栅化，1280 × 720，时钟固定为 2 秒，完整档，Ultra 关闭。渲染后同步读回一个像素，单位为毫秒，越短越好。Classic 为上版恢复原版后采样，并与 R51 对照。读回等待包含队列与驱动成本，不能代表实体显卡帧率。

### 两个未采用的光照方案

[试拍与最终版的四列对照](../../artifacts/PetitMaker-R106-trials.png)包含十二个 448 × 252 原尺寸裁片。正式归档再次用 R106 完整帧生成此图，核对像素与试拍记录。

全场云影试验改变了云层投影和背光立面的天光。密林与果园中景分别约有 74 万和 76 万像素变化。花市广场 15 个保护框中有 14 个出现变化，其中包括门面和路口。检查未发现换用图鉴外模型的记录。受光已经改变了用户关心的原铺装外观，因此保留这一版作失败样例。详见 [试拍复算](../../scripts/rendering/verify-cloud106.mjs) 与归档内的 cloud/check。

第一次树冠试验只调整原树木的侧向天光，并为背光叶面增加天空反射。花市 15 个框均无变化，额外请一位独立评审按不同地图的实机参考，在五个中景原图上进行一次匿名偏好比较。每组单独打乱列顺序，结果不进入正式评分。

| 场景 | 偏好 | 观察 |
| --- | --- | --- |
| C 密林 | 第一次树冠试验 | 银杏更亮，绿叶受光面更接近实机 |
| G 果园步道 | R105 | 下层叶团阴影更深，试验的冠顶偏亮 |
| J 花市广场 | 持平 | 远处树冠变化不明显 |
| I 林间营地 | R105 | 针叶层间阴影更清晰 |
| L 海滨花街 | 持平 | 实机缺少可对照的树冠 |

保留试拍原图、补丁、分配记录与投票记录。归档的 pilot-order.json 中，每个字符串的第一位对应 R105，第二位对应该次试拍。听取反馈后移除了额外的片元补光，在顶点上按树叶类型控制侧向受光，避开针叶和果实。正式评审采用新的随机顺序和独立评审，初次偏好不能视为最终成绩。

### 树冠深度预绘单项试验

在 R105 上应用 `patches/depth.patch`，仅在有多重采样深度附件、已启用阴影且不透明树木可见批次至少八株时，使用与颜色绘制相同的顶点变换先写入深度。保留太阳投影、颜色和风动。候选补丁的 SHA-256 为 `f60815b4c4f326b4be4943b02912db5ddb934b64fa0c37fd5cd6d340a811b0f2`。独立采集包含三景的额外几何，以及未触发的花市对照。校验器核对每景新增的绘制和三角形数量，并验证本次试验中两个计时版本各自与独立试拍同像素。

密林、果园、营地和花市分别实拍高清中景，四张 PNG 与 R105 对应机位逐字节相同。密林、果园、营地各计八对高清和八次 Classic，共 72 次。花市仅用于检查画面。三景高清中位耗时之和变化 +1.85%，10/24 对更快。单项试验独立计时，不计入后面的十二景正式统计。

| 场景 | Classic | R105 | 候选 | 变化 | 更快对数 | 去一对范围 |
| --- | --- | --- | --- | --- | --- | --- |
| C 密林 | 1,795.25 | 2,891.40 | 3,038.25 | +5.08% | 1/8 | +2.11% 至 +8.22% |
| G 果园步道 | 1,192.10 | 2,140.60 | 2,114.10 | -1.24% | 5/8 | -4.60% 至 +2.41% |
| I 林间营地 | 866.70 | 1,529.35 | 1,530.25 | +0.06% | 4/8 | -1.16% 至 +1.29% |

预绘额外提交的绘制调用和三角形分别为密林 5 次、153,496 个，果园 3 次、59,688 个，营地 3 次、44,416 个，花市均为零。密林仅 1/8 对更快，逐一删去任意一对后仍慢 2.11% 至 8.22%。果园和营地的去一对范围均跨零，未采用。逐帧验证见 [深度预绘复算](../../scripts/rendering/verify-depth106.mjs)。


### R106 与 R105 交替采样

每景停稳后采八对高清，再采八次 Classic，首轮共 288 个计时。第二轮交换浏览器启动顺序和每景首对的测量次序。换序首批为大型街区、密林、海岸与果园，共 96 次。另八景也预先安排复测，共 192 次，全部正式计时共 576 次。首轮十二景的中位耗时之和变化 -0.31%，96 对中有 48 对更快。换序复测十二景变化 -0.54%，96 对中有 51 对更快。

第一批四景中位耗时之和变化为 +0.80% 和 +0.47%。另八景变化为 -1.07% 和 -1.23%。后八景使用独立进程复测，结果见 followup。合并的复测数据见 allReverse。

首测 Classic、R105、R106 的场景中位耗时之和分别为 11,166.00、18,445.30、18,388.90 毫秒。十二景换序复测分别为 11,859.45、19,047.90、18,944.90 毫秒。首测中位耗时下降的有 河谷、庭院、密林、阶地住宅、池畔聚落、溪谷栈桥、海滨花街。增加的有 海岸、大型街区、果园步道、林间营地、花市广场。“去一对范围”逐一去掉一对再重算变化率。若范围不跨零，表示这批数据的变化方向对单个样本不敏感，不能排除跨批次调度波动。

| 场景 | Classic | R105 | R106 | 变化 | 更快对数 | 去一对范围 | 复测 R105 | 复测 R106 | 复测变化 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A 河谷 | 728.10 | 1,409.85 | 1,317.50 | -6.55% | 6/8 | -7.85% 至 -5.22% | 1,499.55 | 1,482.25 | -1.15% |
| B 庭院 | 502.10 | 947.70 | 917.95 | -3.14% | 5/8 | -3.33% 至 -2.95% | 941.35 | 961.50 | +2.14% |
| C 密林 | 1,664.65 | 2,793.05 | 2,755.70 | -1.34% | 3/8 | -2.66% 至 +0.02% | 2,640.60 | 2,666.00 | +0.96% |
| D 海岸 | 454.90 | 920.20 | 928.60 | +0.91% | 3/8 | -0.04% 至 +1.88% | 983.75 | 1,023.30 | +4.02% |
| E 阶地住宅 | 637.05 | 1,424.10 | 1,422.40 | -0.12% | 4/8 | -0.79% 至 +0.56% | 1,538.20 | 1,476.50 | -4.01% |
| F 大型街区 | 1,911.50 | 2,005.95 | 2,080.10 | +3.70% | 2/8 | +3.28% 至 +4.12% | 2,171.55 | 2,130.40 | -1.89% |
| G 果园步道 | 1,034.55 | 1,805.35 | 1,820.30 | +0.83% | 2/8 | +0.30% 至 +1.36% | 1,957.50 | 1,969.80 | +0.63% |
| H 池畔聚落 | 687.10 | 1,378.45 | 1,372.75 | -0.41% | 7/8 | -4.77% 至 +4.20% | 1,249.20 | 1,247.90 | -0.10% |
| I 林间营地 | 834.40 | 1,464.05 | 1,465.30 | +0.09% | 5/8 | -0.78% 至 +0.95% | 1,573.70 | 1,488.60 | -5.41% |
| J 花市广场 | 759.90 | 1,260.85 | 1,288.05 | +2.16% | 2/8 | +1.97% 至 +2.35% | 1,373.50 | 1,348.45 | -1.82% |
| K 溪谷栈桥 | 1,169.10 | 1,583.20 | 1,575.30 | -0.50% | 5/8 | -1.22% 至 +0.24% | 1,606.95 | 1,626.60 | +1.22% |
| L 海滨花街 | 782.65 | 1,452.55 | 1,444.95 | -0.52% | 4/8 | -4.00% 至 +3.16% | 1,512.05 | 1,523.60 | +0.76% |

按变化率保留两位小数判断方向。全部十二景中，两次均快的有 A 河谷、E 阶地住宅、H 池畔聚落。两次均慢的有 D 海岸、G 果园步道。结果方向改变或至少一次持平的有 大型街区、密林、林间营地、庭院、花市广场、海滨花街、溪谷栈桥。

### 两批合并的完整档耗时

各景合并两批后，十二景中位耗时之和从 18,774.35 ms 到 18,702.15 ms，变化 -0.38%，R106 在 99/192 对中更快。每景各版均取 16 次耗时的中位数，先计算变化率再四舍五入。计时单位为毫秒。

两批中位耗时均下降的场景为河谷、阶地住宅、池畔聚落。两批均上升的场景为海岸、果园步道。其余场景的方向不稳定。

| 场景 | Classic | R105 | R106 | 变化 | 更快 |
| --- | ---: | ---: | ---: | ---: | ---: |
| A 河谷 | 728.1 | 1,454.2 | 1,432.9 | -1.46% | 11/16 |
| B 庭院 | 481.0 | 947.7 | 939.1 | -0.91% | 8/16 |
| C 密林 | 1,671.3 | 2,694.7 | 2,690.8 | -0.14% | 7/16 |
| D 海岸 | 462.0 | 956.1 | 991.5 | +3.70% | 4/16 |
| E 阶地住宅 | 651.3 | 1,510.8 | 1,442.9 | -4.49% | 10/16 |
| F 大型街区 | 1,950.8 | 2,096.7 | 2,102.0 | +0.26% | 9/16 |
| G 果园步道 | 1,095.5 | 1,892.6 | 1,929.2 | +1.94% | 6/16 |
| H 池畔聚落 | 699.1 | 1,285.0 | 1,253.0 | -2.50% | 11/16 |
| I 林间营地 | 887.6 | 1,532.2 | 1,472.5 | -3.90% | 11/16 |
| J 花市广场 | 757.7 | 1,310.9 | 1,341.4 | +2.32% | 6/16 |
| K 溪谷栈桥 | 982.5 | 1,595.5 | 1,614.8 | +1.21% | 7/16 |
| L 海滨花街 | 804.5 | 1,497.8 | 1,492.0 | -0.39% | 9/16 |

批间波动明显。换序后果园两版各自的中位耗时相对首轮增长 8.43% 和 8.21%，池畔则下降 9.38% 和 9.09%。两批合并时重新取各版十六次的中位数，合并变化率可能超出两批各自的范围。果园逐对变化的中位数为 +0.61%，合并两版各自的中位数得到 +1.94%。海岸两批分别慢 0.91% 和 4.02%，只有 4/16 对更快，值得优先复测。

林间营地换序后有明显慢帧，前两对 R105 约为 2,774 和 2,929 毫秒，R106 约为 1,633 和 3,085 毫秒。表中保留了全部样本。此次只能确认本次运行的时间分布，无法将所有变化归因于树木顶点计算。

### 与 R32 同机交替实测

[四景历史基线对照](../../artifacts/PetitMaker-R106-history.webp)

两版均固定同一份存档、相机与时钟，晴天中景 1280 × 720。每景六对，合计 48 次。R106 相对 R32 的四景中位耗时之和变化 -10.13%，16/24 对更快。表中耗时单位为毫秒，负变化表示更快。此结论只覆盖这四个机位与本机的软件渲染。

| 场景 | R32 | R106 | 变化 | 更快 | 逐对中位变化 | 去一对范围 | 绘制次数 | 三角形 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| E 阶地住宅 | 1,830.20 | 1,791.90 | -2.09% | 4/6 | -5.06% | -7.72% 至 +3.91% | 79 / 65 | 146,597 / 95,179 |
| F 大型街区 | 3,219.90 | 2,150.55 | -33.21% | 6/6 | -32.71% | -35.13% 至 -31.24% | 279 / 157 | 2,181,441 / 327,794 |
| C 密林 | 2,324.00 | 2,714.85 | +16.82% | 0/6 | +20.23% | +14.37% 至 +19.34% | 64 / 52 | 444,483 / 321,679 |
| D 海岸 | 1,120.50 | 976.80 | -12.82% | 6/6 | -12.35% | -14.76% 至 -10.86% | 45 / 36 | 84,600 / 48,933 |

绘制次数与三角形各按 R32 / R106 排列。R32 海岸使用替代苔石模型，R106 保留存档原模型。另三景两端的替换记录均为空。旧版没有 remodel 开关，日照和天空填充参数也不同。两端地图和镜头一致，几何与受光工作量不同。所有 R106 对照帧均与正式高清中景 PNG 逐字节相同。


### 每对内的耗时变化

另外按每对中的先后顺序分开检查，降低批内运行时长漂移对判断的影响。每对先用 R106 耗时除以该对 R105 耗时，再减一并转为百分数。合并两批后按 R106 先画和后画各取八对，报告各自中位数，并列出全部十六对中位数与获胜对数。此表与十二景两版各自取中位数再相除的口径不同。两组同向也无法排除系统负载波动。

| 场景 | R106 先画 | R106 后画 | 十六对中位变化 | 更快对数 |
| --- | --- | --- | --- | --- |
| A 河谷 | -4.24% | -3.19% | -3.19% | 11/16 |
| B 庭院 | -0.07% | -0.14% | -0.07% | 8/16 |
| C 密林 | +0.39% | -0.60% | +0.07% | 7/16 |
| D 海岸 | +2.98% | +2.11% | +2.33% | 4/16 |
| E 阶地住宅 | -4.53% | -1.38% | -3.22% | 10/16 |
| F 大型街区 | +0.85% | -1.85% | -1.05% | 9/16 |
| G 果园步道 | +1.47% | -0.27% | +0.61% | 6/16 |
| H 池畔聚落 | -2.71% | -4.06% | -3.22% | 11/16 |
| I 林间营地 | -3.24% | +0.18% | -2.64% | 11/16 |
| J 花市广场 | +2.13% | -0.56% | +0.90% | 6/16 |
| K 溪谷栈桥 | +0.36% | +0.45% | +0.36% | 7/16 |
| L 海滨花街 | -0.35% | -0.14% | -0.35% | 9/16 |

### 分解首测的平均时间

提交阶段可能因驱动阻塞而延长，不能当成纯 JavaScript 耗时。时间单位均为毫秒。

| 场景 | R105 提交 | R106 提交 | R105 等待读回 | R106 等待读回 |
| --- | --- | --- | --- | --- |
| 河谷 | 5.95 | 6.82 | 1,441.89 | 1,365.93 |
| 庭院 | 3.39 | 3.65 | 933.41 | 916.26 |
| 密林 | 5.54 | 5.83 | 2,773.66 | 2,764.24 |
| 海岸 | 2.72 | 2.85 | 918.21 | 935.89 |
| 阶地住宅 | 7.99 | 10.40 | 1,504.42 | 1,448.19 |
| 大型街区 | 11.44 | 9.54 | 2,016.26 | 2,072.64 |
| 果园步道 | 4.54 | 5.26 | 1,826.42 | 1,832.54 |
| 池畔聚落 | 6.66 | 4.76 | 1,380.51 | 1,345.95 |
| 林间营地 | 7.51 | 9.65 | 1,479.40 | 1,469.32 |
| 花市广场 | 4.44 | 3.57 | 1,267.91 | 1,297.55 |
| 溪谷栈桥 | 4.69 | 3.76 | 1,637.80 | 1,576.57 |
| 海滨花街 | 4.68 | 4.55 | 1,459.04 | 1,438.82 |

### R106 尾部时间和资源

每组只有八次采样，最近秩的 P95 和 P99 均为该组最大值。吞吐为 1000 除以同步读回的平均毫秒数。加载和切换为单次观察，未隔离初次着色器编译。资源列为 Three.js 计数，不代表显存字节。未在真实显卡、手机或频繁编辑过程中测试。

| 场景 | 均值 ms | P95/P99 ms | 读回帧/秒 | 绘制调用 | 三角形 | 几何体 | 纹理 | 加载 ms | 切换 ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 河谷 | 1,372.75 | 1,610.40 | 0.73 | 71 | 126011 | 160 | 13 | 9747 | 241 |
| 庭院 | 919.91 | 950.10 | 1.09 | 55 | 72381 | 164 | 12 | 11187 | 26 |
| 密林 | 2,770.06 | 3,021.80 | 0.36 | 52 | 321679 | 161 | 12 | 29251 | 15 |
| 海岸 | 938.74 | 1,019.30 | 1.07 | 36 | 48933 | 126 | 11 | 6842 | 14 |
| 阶地住宅 | 1,458.59 | 1,646.40 | 0.69 | 65 | 95179 | 146 | 10 | 12669 | 15 |
| 大型街区 | 2,082.18 | 2,126.90 | 0.48 | 157 | 327794 | 371 | 15 | 35226 | 12 |
| 果园步道 | 1,837.80 | 1,949.80 | 0.54 | 54 | 139425 | 136 | 12 | 10405 | 7 |
| 池畔聚落 | 1,350.71 | 1,484.80 | 0.74 | 69 | 98186 | 153 | 12 | 12116 | 54 |
| 林间营地 | 1,478.97 | 1,588.60 | 0.68 | 80 | 119210 | 160 | 12 | 9873 | 12 |
| 花市广场 | 1,301.12 | 1,400.10 | 0.77 | 67 | 125445 | 147 | 12 | 9739 | 22 |
| 溪谷栈桥 | 1,580.34 | 1,691.00 | 0.63 | 82 | 147987 | 192 | 12 | 17951 | 10 |
| 海滨花街 | 1,443.37 | 1,496.80 | 0.69 | 49 | 100288 | 169 | 12 | 12675 | 16 |

## 六、工程验证与复现

固定帧与计时使用下列提交。拍摄脚本从编辑器工作树读取提交号。验证和归档脚本使用 2078fb1b087cabf93ad7a118fa8570609729ba4d。多智能体并行开展单项试验、证据整理和独立评审。另用本轮脚本复算 R105，结果 JSON 与已发布版本逐字节一致。增量包的基底与跨版本往返测试通过，十种异常输入均被拒绝。

| 用途 | 提交 |
| --- | --- |
| R51 Classic | e2a582f64681765fe6d34721b9de4ef37b0a43ae |
| R95 步行参考脚本 | bf787bf4d88289d8a371f60094aa9524104a827f |
| R32 历史对照 | c01fcff4de2ded228a35bcd7c82b1e838f383f8e |
| R105 对照 | 2dfa4b5ce14febcbb2ab5efce91c6ed67562ee95 |
| R105 评审脚本 | 721775b1919b6e599aedf8a989df554e3aa866e1 |
| 树冠深度预绘试验 | 069cc803260acce2312441c043e98c6f2c434394 |
| R106 渲染版本 | 65ec5088b0d6633f06865c7b2df732f9ad9ef78b |

73 个测试文件中 505 项通过。类型检查、改动文件的 ESLint 和生产构建通过。构建仍提示部分压缩后代码块超过 500 kB。评审页在 1350 × 880 和 375 × 770 两种视口下各验证 36 个机位、24 组滑动对比。同步转镜为 1920 × 1080，共 54 秒、216 帧。生产界面检查覆盖 22 个预设，按 Classic、HQ、Ultra、Classic 的顺序切换，四次都检查正面细节、步行入口和街景退出恢复。编辑器中的庭院和果园分别前进约 1.2 格和 1.2 格，退出相机误差为零。另有 21 种异常注入全部被拒绝，包括改动树种原顶点、种植矩阵、遮光表尺寸、像素、采样方式、片元程序和额外绑定。

### 恢复证据与复算

将 [R92 基底](../../artifacts/PetitMaker-R92-data.zip)、[R93 增量](../../artifacts/PetitMaker-R93-delta.zip)、[R94 增量](../../artifacts/PetitMaker-R94-delta.zip)、[R95 增量](../../artifacts/PetitMaker-R95-delta.zip)、[R96 增量](../../artifacts/PetitMaker-R96-delta.zip)、[R97 增量](../../artifacts/PetitMaker-R97-delta.zip)、[R98 增量](../../artifacts/PetitMaker-R98-delta.zip)、[R99 增量](../../artifacts/PetitMaker-R99-delta.zip)、[R100 增量](../../artifacts/PetitMaker-R100-delta.zip)、[R101 增量](../../artifacts/PetitMaker-R101-delta.zip)、[R102 增量](../../artifacts/PetitMaker-R102-delta.zip)、[R103 增量](../../artifacts/PetitMaker-R103-delta.zip)、[R104 增量](../../artifacts/PetitMaker-R104-delta.zip)、[R105 增量](../../artifacts/PetitMaker-R105-delta.zip)、[R106 增量](../../artifacts/PetitMaker-R106-delta.zip) 和[结果 JSON](../../artifacts/PetitMaker-R106-results.json)放入仓库的 artifacts 目录。以下 Bash 代码段在同一个 shell 中按顺序执行，从包含本报告的仓库根目录开始。使用 Python 3、Node 24、项目依赖和支持硬链接的临时目录。复算只依赖归档和脚本，无需启动编辑器或重新评分。

归档有 834 个路径、645 份不同内容，其中 297 份复用旧包。复算结果与原 JSON 逐字节一致。重新生成 12 张图板及盲评材料，核对 24 段转镜摘要、四张步行图板和原尺寸补充观察的 24 张输入图片。附加的三个机位各含两版 Classic 和高清原图及相机记录。P7 和 P10 的原尺寸参考另存在 lens/refs 目录中，供附加图板复算。

~~~bash
set -eu
repo=$PWD
s="$repo/scripts/rendering"
a="$repo/artifacts"
base="$a/PetitMaker-R92-data.zip"
delta="$a/PetitMaker-R106-delta.zip"
previous=()
for n in {93..105}; do
  previous+=(--previous "$a/PetitMaker-R$n-delta.zip")
done
work=$(mktemp -d)
evidence="$work/evidence"
export REVIEW_ROOT="$evidence" SCENES="$evidence/twelve"
python3 "$s/check-review-delta.py"
python3 "$s/review-delta.py" verify "$base" "$delta" "${previous[@]}"
python3 "$s/review-delta.py" restore "$base" "$delta" "$evidence" "${previous[@]}"
node "$s/challenge-originals.mjs" "$evidence" 106
node "$s/verify-round106.mjs" "$evidence" >"$work/recompute.json"
cmp "$work/recompute.json" "$a/PetitMaker-R106-results.json"
for k in B G G-wide; do
  node "$s/lens102/check-pair.mjs" "$evidence/lens/"{105,106}"-$k-"{classic,hq}
  node "$s/lens102/board.mjs" "$k" 105 106 "$evidence/lens" "$evidence/lens/refs" "$work/$k.webp"
done
for k in C G I J; do
  cmp "$evidence/audit105/$k-medium-hq.png" "$evidence/isolated/check/$k-medium-hq.png"
done
node "$s/verify-history102.mjs" "$evidence" "65ec5088b0d6633f06865c7b2df732f9ad9ef78b" EFCD 106 >"$work/history.json"
python3 -B - "$work" <<'PYDATA'
import json, sys
from pathlib import Path
folder = Path(sys.argv[1])
result = json.loads((folder / "recompute.json").read_text())
assert result["history"] == json.loads((folder / "history.json").read_text())
PYDATA
mkdir "$work/artifacts"
(cd "$work" && node "$s/audit-lighting90.mjs" 106)
~~~

果园三处观察窗的统计另外使用 NumPy 和 Pillow。以下命令仅在临时目录中链接归档内的全尺寸玩家参考。

~~~bash
mkdir -p "$work/stats/artifacts"
ln -s "$evidence/lens/refs" "$work/stats/artifacts/visual-regression"
OPENBLAS_NUM_THREADS=1 python3 -B "$s/lens102/lens_stats.py" "$work/stats" "$evidence/lens" 105 106 >"$work/play.json"
~~~

### 重建图板、盲评材料、视频与交互页

在新目录中重建，保留最初的证据。参考列使用归档的 640 × 360 单格。盲评图板的字节摘要依赖字体与图像库，本轮使用 Noto Sans CJK SC。视频需要 ffmpeg 和 ffprobe，交互检查需要 Playwright 与 Chromium。交互页支持四图、两种滑动对照、像素差定位和同步放大。

~~~bash
set -eu
rebuilt="$work/rebuilt"
mkdir "$rebuilt"
for name in audit51 audit105 audit106 audit-pairs106 audit-pairs106-reverse history106 players extra-refs ratings twelve lens; do
  ln -s "$evidence/$name" "$rebuilt/$name"
done
for name in order blind-hashes native-order; do
  ln -s "$evidence/$name.json" "$rebuilt/$name.json"
done
mkdir -p "$rebuilt/trials106/probes/lens"
for n in 51 105 106; do
  ln -s "$evidence/trials106/probes/lens/$n" "$rebuilt/trials106/probes/lens/$n"
done
export REVIEW_ROOT="$rebuilt"
node "$s/audit-board.mjs" 106
node "$s/canopy-board106.mjs" "$rebuilt" "65ec5088b0d6633f06865c7b2df732f9ad9ef78b" "$work/canopy.png"
cmp "$work/canopy.png" "$a/PetitMaker-R106-canopy.png"
node "$s/canopy-board106.mjs" "$evidence" "65ec5088b0d6633f06865c7b2df732f9ad9ef78b" "$work/trials.png" --trials
cmp "$work/trials.png" "$a/PetitMaker-R106-trials.png"
node "$s/audit-board.mjs" 106 CDGK --close
for k in {A..L}; do
  cmp "$rebuilt/audit-board106/$k.json" "$evidence/audit-board106/$k.json"
done
CHECK_BLIND_HASHES=1 node "$s/blind-review.mjs" "$rebuilt" 106 "$work/blind" "$rebuilt/order.json"
node "$s/review95.mjs" --round=106 "$rebuilt" "$work/recompute.json" "$work/site"
node "$s/check-review95.mjs" --round=106 "$work/site/PetitMaker-R106-review.html"
node "$s/native-pairs106.mjs" "$rebuilt" "$work/native"
node "$s/lens-compare.mjs" "$evidence" 106 "$work/lens.html"
node "$s/check-lens-compare.mjs" "$work/lens.html" 106
node "$s/history-board102.mjs" "$rebuilt" "65ec5088b0d6633f06865c7b2df732f9ad9ef78b" "$work/history.webp" 106
node "$s/audit-reel.mjs" 106 ABCDEFGHIJKL "$work/reel.mp4"
~~~

### 从归档重新整理公开证据

这一步可选。从还原目录按清单选取固定帧、原始计时、额外机位、补丁和遮光记录，再从重建图板提取玩家参考单格。ZIP 时间戳可能不同，以下核对归档成员的内容。

~~~bash
set -eu
python3 -B "$s/stage-round106.py" "$evidence" "$work/public"
node "$s/stage-reference106.mjs" "$rebuilt" "$work/public"
diff -qr "$evidence" "$work/public"
python3 "$s/review-delta.py" pack "$base" "$work/new-delta.zip" "$work/public" "${previous[@]}"
~~~

### 再次拍摄和正式计时

复拍需要两个已安装依赖的独立工作树。将绝对路径变量 prev 和 next 分别指向 f3fc8e38 和 65ec5088。在两个终端依次运行 npm run dev -- --host 127.0.0.1 --strictPort --port 5370 和 npm run dev -- --host 127.0.0.1 --strictPort --port 5371。拍摄脚本使用包含本报告的版本。历史对照另从渲染工作树读取固定摘要的 capture.mjs。复拍会产生新的计时与评审顺序，不能与归档原件混用。计时期间停下其他渲染、构建和测试。

~~~bash
set -eu
test "$(git -C "$prev" rev-parse HEAD)" = 2dfa4b5ce14febcbb2ab5efce91c6ed67562ee95
test "$(git -C "$next" rev-parse HEAD)" = 65ec5088b0d6633f06865c7b2df732f9ad9ef78b
out="$work/recapture"
mkdir -p "$out/twelve"
for name in players extra-refs audit51 audit105; do
  ln -s "$evidence/$name" "$out/$name"
done
cp "$evidence"/twelve/?.json "$out/twelve/"
cp "$s/twelve-views.json" "$out/twelve/views.json"
export REVIEW_ROOT="$out" SCENES="$out/twelve"
export PREVIOUS_URL=http://127.0.0.1:5370 EDITOR_URL=http://127.0.0.1:5371
export NODE_DISABLE_COMPILE_CACHE=1 WIDTH=1280 HEIGHT=720 QUALITY=full WARM_SMALL=1 START_POSED=1 SAMPLES=1
t="$out/trials106"
mkdir -p "$t/source" "$t/probes/weather/106" "$t/probes/lens"
ln -s "$evidence/trials106/probes/weather/105" "$t/probes/weather/105"
for n in 51 105; do
  ln -s "$evidence/trials106/probes/lens/$n" "$t/probes/lens/$n"
done
cd "$next"
git diff --exit-code HEAD -- src public
git diff --exit-code 17e7b239 HEAD -- src/assets public src/config/catalog
node "$s/audit-saves.mjs" "$out/catalog"
for k in G C D K; do
  TRAIL_RENDERER_ROOT="$next" TRAIL_SOURCE="" STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_TRAIL=1 MODES=classic,hq TRAIL_VIEW_JSON="$(node -p "JSON.stringify(require('$s/trail-views95.json')['$k'])")" node "$s/capture.mjs" "$t/probes/lens/106" "$k" trail
done
node "$s/audit-board.mjs" 106 CDGK --close
mkdir -p "$out/lens"
for k in G B G-wide; do
  for mode in hq classic; do
    ln -s "$evidence/lens/105-$k-$mode" "$out/lens/105-$k-$mode"
    MODE="$mode" node "$s/lens102/capture.mjs" "$k" "$out/lens/106-$k-$mode"
  done
  node "$s/lens102/check-pair.mjs" "$out/lens/"{105,106}"-$k-"{classic,hq}
done
STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_SETTLE=1 MODES=classic,hq CHECK_ROADS=1 CHECK_LOD=1 MOVIE_VIEW=medium VIDEO_SECONDS=2 VIDEO_FPS=4 SWEEP=8 node "$s/capture.mjs" "$out/audit106" JBEFCGDKLHIA audit
node "$s/audit-board.mjs" 106
node "$s/audit-tree-geometry.mjs" --captures="$out/audit106" >"$out/trees.json"
STRICT_CATALOG=1 STRICT_NORMALS=1 MODES=classic,hq CHECK_SOURCE=1 node "$s/capture.mjs" "$out/first" EFBGACJKDLIH medium
cp "$out/first/"?-sources.json "$t/source/"
node "$s/audit-buried-batches.mjs" "$t/source"
node "$s/audit-local-terrain.mjs" "$t/source" >"$t/source/local.json"
node "$s/audit-margin-terrain.mjs" "$t/source" >"$t/source/margin.json"
STRICT_CATALOG=1 STRICT_NORMALS=1 CHECK_SETTLE=1 MODES=night,sunset,snow,ungraded,hq node "$s/capture.mjs" "$t/probes/weather/106" J focus
node "$s/audit-market-weather.mjs" "$t/probes/weather" 106
node "$s/blind-review.mjs" "$out" 106 "$out/blinded" "$out/order.json"
node "$s/native-pairs106.mjs" "$out" "$out/native"
node "$s/check-photo-walk.mjs"
TRAIL_UI=1 TRAIL_MAP=G TRAIL_VIEW_JSON="$(node -p "JSON.stringify(require('$s/trail-views95.json').G)")" node "$s/check-photo-walk.mjs"
CHECK_SETTLE=1 CHECK_ROADS=1 PAIRS=8 node "$s/audit-pairs.mjs" 106 "$prev" AFEGIBDJLKHC
CHECK_SETTLE=1 REVERSE_CLIENTS=1 PAIRS=8 node "$s/audit-pairs.mjs" 106 "$prev" FCDG
~~~

在相同端口重新启动两端服务后，按同一换序设置测余下八景。

~~~bash
cd "$next"
CHECK_SETTLE=1 REVERSE_CLIENTS=1 PAIRS=8 node "$s/audit-pairs.mjs" 106 "$prev" AEIBJLKH
~~~

### 复拍历史对照

正式计时结束后，在 5373 端口启动 R32 的干净工作树，绝对路径记为 OLD32。R106 保持使用 5371 端口。历史复测复用上面新拍的 R106 中景做校验，运行期间暂停其他渲染和构建。

~~~bash
set -eu
test "$(git -C "$OLD32" rev-parse HEAD)" = c01fcff4de2ded228a35bcd7c82b1e838f383f8e
node "$s/history-pairs102.mjs" "$out" "$OLD32" "$next" EFCD 106
node "$s/verify-history102.mjs" "$out" "65ec5088b0d6633f06865c7b2df732f9ad9ef78b" EFCD 106 >"$out/history.json"
~~~

### 单项试验复拍

另两份光照试拍补丁是 `patches/cloud.patch` 和 `patches/flank.patch`，均独立从 R105 开始。每次启动对应试验工作树的 5374 服务后用新的输出目录复拍。花市使用 J audit，其余使用 CG medium 或 CGIL medium。两项都只采高清，环境开关与下列深度试验的独立采集相同。归档校验包括花市所有检查框与初轮树冠试拍的偏好记录。

保留 R105 服务。在另一份 R105 干净工作树 trial 中应用证据包内的 patches/depth.patch，提交后在端口 5374 启动 Vite。应用命令为 git apply "$evidence/patches/depth.patch"，只提交这一份补丁。重新提交会产生不同的 Git 版本号，归档校验仍固定原提交。

~~~bash
set -eu
cd "$trial"
test "$(git rev-parse HEAD^)" = 2dfa4b5ce14febcbb2ab5efce91c6ed67562ee95
git diff --quiet HEAD -- src
git show --format= HEAD | cmp "$evidence/patches/depth.patch" -
export REVIEW_ROOT="$work/isolated" EDITOR_URL=http://127.0.0.1:5374 SCENES="$evidence/twelve"
mkdir -p "$REVIEW_ROOT/check"
for k in 51 105; do ln -s "$evidence/audit$k" "$REVIEW_ROOT/audit$k"; done
selection=CGI
MODES=hq CHECK_SETTLE=1 STRICT_CATALOG=1 STRICT_NORMALS=1 node "$s/capture.mjs" "$REVIEW_ROOT/check" CGIJ medium
for k in C G I J; do
  cmp "$REVIEW_ROOT/audit105/$k-medium-hq.png" "$REVIEW_ROOT/check/$k-medium-hq.png"
done
ln -s "$REVIEW_ROOT/check" "$REVIEW_ROOT/audit106"
CHECK_SETTLE=1 PAIRS=8 node "$s/audit-pairs.mjs" 106 "$prev" "$selection"
~~~

### 工程测试和构建恢复

另在干净的 R106 渲染工作树运行测试和生产构建。界面检查需要将生产构建通过 Vite preview 运行在 127.0.0.1 的 5187 端口，检查脚本从包含本报告的工作树读取。

~~~bash
cd "$next"
npm run test:run -- --fsModuleCache=false --maxWorkers=1 --testTimeout=180000 --hookTimeout=180000 src/__tests__/view/map3d src/__tests__/spec/interface/{one-view.test.tsx,scene-views.test.ts,scene-chrome.test.tsx}
node_modules/.bin/tsc -p src/__tests__/tsconfig.json
git diff --name-only -z 62946ad6 HEAD -- 'src/*.ts' 'src/*.tsx' | xargs -0 node_modules/.bin/eslint
npm run build
~~~

另开终端，在 next 工作树运行 npm run preview -- --host 127.0.0.1 --port 5187 --strictPort。回到原 shell 后执行以下检查。

~~~bash
cd "$next"
PROD_ROUND=106 node "$s/check-street-production.mjs"
cd "$repo"
~~~

本轮图板、视频、交互页、构建差分、结果和增量证据保存在工作区。完整网页 ZIP 通过临时卷提供，可从 [R92 构建基底](../../artifacts/PetitMaker-R92-web.zip) 和 [R106 构建差分](../../artifacts/PetitMaker-R106-web.zip.zst) 恢复，校验值见下表。本轮通过硬链接复用了 408 个相同静态资源和 161 个相同的临时采集文件。为了在工作区保留全部新交付，本轮把旧的 R40 源码包路径指向临时卷上的相同内容，并保留 R50 源码包、981,402 字节的持久差分和恢复脚本。R40 原包 SHA-256 为 `b33c93bd55c4733bae8fd52411cb01fc876224f44e95f9429c934b6a5658191b`。可执行 `python3 -B /workspace/scratch/r106/sources.py offload 40` 重建临时文件，或在持久卷空间充足时将参数改为 `restore 40` 恢复普通文件。

将 1,362 份同字节的临时副本改用硬链接或指向持久文件的软链接，节省约 421 MiB。保留原路径、权限和恢复清单。后续修改这些副本前应恢复独立文件。在仓库目录运行 `python3 -B /workspace/scratch/r106/shm106.py restore 4bd480c5f744166433c61d3196fc7912121fd291aca61536318a2c30ee141115`。另回收五份已完成的干净测试工作树及试验服务缓存，分支仍在，重建命令保存在 /workspace/scratch/r106/restore.sh 和 restore2.sh。历史图板的 PNG 与公开 WebP 均保留。

~~~bash
set -eu
cd "$repo"
zstd -d --long=28 --patch-from=artifacts/PetitMaker-R92-web.zip artifacts/PetitMaker-R106-web.zip.zst -o "$work/PetitMaker-R106-web.zip"
sha256sum "$work/PetitMaker-R106-web.zip"
~~~

## 七、交付文件

| 文件 | MiB | SHA-256 |
| --- | --- | --- |
| PetitMaker-R106-B.webp | 0.68 | `298c86a8c91d5614fecf2be93fc0fa41d2d930c252aa95659667361a7a03f55d` |
| PetitMaker-R106-G-wide.webp | 0.51 | `ef21e2e93251b8908bee9723f1c39aa8ecbcf53a2f3768fc0016d201e30bf847` |
| PetitMaker-R106-G.webp | 0.46 | `118610089507a1d476404faa55bd42edc366a017147998d077b33ce2caf7aecf` |
| PetitMaker-R106-canopy.png | 2.22 | `edb8cb5ce29af5f6067ee5035523ec5a8461fa8f79b3047f06ac8673d2f4f3ee` |
| PetitMaker-R106-delta.zip | 77.15 | `05cf136f4200639e798a244ef88033e2549ce9bd5abe612d7615577d38032fc4` |
| PetitMaker-R106-history.webp | 1.50 | `7cb621fd72181064137d4c43b9341783ca4fcdc9375d944847f39ac10363a051` |
| PetitMaker-R106-lens.html | 8.44 | `63e3e596762b1c254b70f3b6584b92bf58cf8b6ffc144fc0d367677888b287d0` |
| PetitMaker-R106-lighting.png | 1.57 | `60d66db33558544e85f15e223f9cafab74fa74a5d313118bf1bc4ffce8680c1e` |
| PetitMaker-R106-reel.mp4 | 20.46 | `095d701b207a5bce8975f2cb52b2112f9e37724aaef4d58c825037df580a4b69` |
| PetitMaker-R106-results.json | 0.27 | `4a8e04999394a97c3ddf8c43e1ff1ec9f905007312187bd7f3b363269d540b3b` |
| PetitMaker-R106-review.html | 15.32 | `18905c14f4f4afb04696cb1f9f9cc8814bd9589885b25ccc452e087f91a39e0f` |
| PetitMaker-R106-trials.png | 2.06 | `a62a47e3ed82d8f47ff027637051ceaca5b3a658370e2931eef730c71deb5b8a` |
| PetitMaker-R106-web.zip | 113.41 | `98e26b51fe4ab803f8f1e77661c76700ae663ea307f9e98f2bfee105e4df04f8` |
| PetitMaker-R106-web.zip.zst | 2.46 | `362e033b2700774a4e438994786d5f5d5420d83266f25df17b23522074325047` |

## 后续验证

下一轮分开试验两项改动。水体组沿原瀑布落点向同一水面传播波纹，检查 H、K、A、F 的动效、斜岸和跨块接缝，以及编辑、撤销后的残影。性能组在保持九点阴影比较和权重的条件下，验证将四次纹理读取减到三次是否值得额外约 16 MiB 缓存，单测首次重烘和热帧。两项候选已在独立目录完成语法检查，尚未进入本版构建。集成前复测原资产、花市铺装、Classic 恢复与完整档，继续做十二景匿名复评。
