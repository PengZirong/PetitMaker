# 编辑器实景回归

## R115 同一套树冠测量

[测量脚本](../../scripts/rendering/crowns115.mjs)锁定 R114 留用版图像摘要，复用 R112 裁片坐标。树木顶点程序另计三景 36 对。 [逐景对照与复算](review-115.md)

## R114 同一套树冠测量

[测量脚本](../../scripts/rendering/crowns114.mjs)锁定 R113 留用版图像摘要，复用 R112 裁片坐标。雾色分支另计三景 18 对。 [逐景对照与复算](review-114.md)

## R113 树干底面与邻近路面

[取样脚本](../../scripts/rendering/roots113.mjs)核对三台相机和七个固定范围，单列两个基准下的变化像素、亮度方向与峰值。局部偏好不参与整景评分。 [逐景对照与复算](review-113.md)

## R112 树冠的固定区域

本轮候选已撤回，分支沿用 R111 渲染。[取样脚本](../../scripts/rendering/crowns112.mjs)校验三台相机的矩阵、物件数、时刻和旧帧摘要，统计七个范围的亮度分布及水平方向相隔八像素的平均绝对亮度差。统计不参与打分。 [逐景对照与复算](review-112.md)

## R111 岸线与树冠的原尺寸测量

[测量脚本](../../scripts/rendering/coast111.mjs)校验 R110 海岸、栈桥基准帧的 SHA-256，复算岛脚和近浪的连续亮段、海面相隔八像素的亮度差以及金黄叶片暗面的红绿通道差。固定窗口不计入盲评得分。 [逐景对照与复算](review-111.md)

## R110 分开评审两项受光变化

两组独立试验各六个机位，匿名选择偏好。合并结果另行随机分列评分。八组原尺寸复查不参加计分。 [逐景对照与复算](review-110.md)

## R109 区分渲染和视频压缩的变化

单项性能试验按像素核对密林两个机位的原始 PNG。另检查八帧转镜的时间、视角和解码后的色差。两个视频独立压缩，视频的变化像素数包含压缩误差。树冠两次调光各经五组匿名对照，均未采用。 [逐景对照与复算](review-109.md)

## R108 落点和静水的独立检查

昼间池畔与栈桥各记录四个时刻，对照岸边、上游和白沫外缘。夜间另检查阶地住宅与栈桥。附加的宽光纹试验保留在归档中，未进入正式评分。 [逐景对照与复算](review-108.md)

## R107 保留上游原检查框

溪谷栈桥上游框在四帧中分别有 682、670、661、681 个像素改变，最大通道差为 3。复查发现北向水帘的背面在此处可见。只撤回水帘着色后，上游框差异消失，下层落水池仍与本版相同。 [逐景对照与复算](review-107.md)

## R106 分开评估两次树冠试拍和正式录制

全场云影影响了 15 个花市保护框中的 14 个。全树冠补光通过铺装检查，但在五景原尺寸偏好试验中只有一景获选。调整后用新的匿名顺序复查十二景。 [逐景对照与复算](review-106.md)

## R105 分别验证阴影、雾和资产一致性

对照九个等尺寸裁片的原始像素。三处观察窗中，果园步道变化幅度最大。密林保留原树种，另将分组诊断后的恢复帧与未跳过绘制的正式帧逐字节比对。 [逐景对照与复算](review-105.md)

## R104 限定门前石路变化范围

庭院三个机位的门板、草地与远路对照框均为零变化。门前石路和边缘容差之外没有变化。新增未采用方案的图板和独立评审记录，区分两组盲评各自的 R103 基准。 [逐景对照与复算](review-104.md)

## R103 门廊检查与原图局部比较

庭院补拍中 26,159 个变化像素全部位于台阶检查范围内，门板、石路、草坪三个对照框均未变化。独立离线对比页核对无损转码、原图选区，覆盖桌面和移动尺寸。 [逐景对照与复算](review-103.md)

## R102 草沿、铺装与历史对照

阶地近景受光变动 8,626 个像素，道路与台阶等五个区域零差异。历史对照检查相机、存档和时间，R102 四张中景须与正式采集逐字节一致。 [逐景对照与复算](review-102.md)

## R101 水面原图、树种和负对照

对色差和亮度范围的复算读取原始 PNG。要求两个下游窗口保持不变，阶地住宅全部高清机位与 R100 逐字节一致。单项试验另核对四张中景和 3,932,160 个 WebGL 样点。 [逐景对照与复算](review-101.md)

## R100 三位数轮次与四张门前原图

使用数值顺序复核跨轮盲评和原尺寸图板。校验两版本各自从编辑器进入 Play 后的步行落点、相机、时间和前景石路，另检验阶地断面的反射光与草地、石路。 [逐景对照与复算](review-100.md)

## R99 三版阶地住宅

正式评分使用 R98 与 R99。同机位 R97 作为额外的固定雾色对照。单独检查阶地住宅的断面、道路和草地，要求后两者与 R97 无像素差异。 [逐景对照与复算](review-99.md)

## R98 固定机位与双向复测

十二景均在计时前安排换序复测，每景两批各八对高清与八次 Classic。单项候选另存原始计时、补丁与像素核验，不计入正式性能。 [逐景对照与复算](review-98.md)

## R97 遮光表与对照镜头

加入针对新增树木受光数据的异常注入。独立复算顶点光照表后再验证原图鉴与材质签名。花市九处地面和五种模式六处检查窗各自核对像素。 [逐景对照与复算](review-97.md)

## R96 逐景盲评和对照复算

十二景合计 32 个固定机位及 24 段转镜，先独立评估再核对随机顺序。4 个步行机位单独检查退出误差和 Classic 像素。两个单项试验的对照画面分别核对 R94 与 R95。 [逐景对照与复算](review-96.md)

## R95 四种步行环境与盲评

36 组机位有原版、玩家参考和两版高清，支持点选区域、两倍及四倍同步放大。36 组同机位各三张无损帧的颜色与边缘指标独立列出，不参与评分。首次点击会关闭未消失的步行提示，测试记录实际拦截事件与再次点击后的渲染器状态。 [逐景对照与复算](review-95.md)

## R94 按机位复查

12 张图板、24 段匿名转镜及三张步行图板均可通过 R92 基底、R93 和 R94 增量还原。先按清单逐文件校验，再对照完整复算结果和盲评素材摘要。离线页可在 35 个机位切换四列对照、滑动比较及局部差异。 [逐景对照与复算](review-94.md)

## R93 盲评、控制样本与复算

取 32 组正式机位与 C、G 的四个补充角度，后者不计分。R93 Classic 全部与 R51 逐字节一致。D、G、C 七机位分别对照只改树冠的试验。证据包使用 R92 基底与 R93 增量，恢复后可复算分数、逐次读回、材质检查和图板摘要。 [逐景对照与复算](review-93.md)

## R92 低机位与受光试拍

正式 32 机位与补充 4 机位分开，八张单项试拍逐一核对最终输出。同一评审复核后，十二景均分从 69.41 变为 69.77。8 景提高，1 景下降，3 景持平。最高为 K 溪谷栈桥 74.52，最低为 B 庭院 65.15。达到 95 分的场景为 0/12。 [十二景报告](review-92.md)

## R91 正式与补充机位

正式 32 机位独立复评，庭院和花市另取四个机位对照三版。同一评审对两版逐景给出相同分数，十二景均分均为 69.51。最高为 A 河谷 74.46，最低为 B 庭院 65.46。达到 95 分的场景为 0/12。 [十二景报告](review-91.md)

## R90 多机位和单项试拍

保留 R89 历史分并独立重评。32 个正式机位另配 32 个不计分的单项试拍。 [十二景报告](review-90.md)

## R89 固定镜头和补充试拍

保留 R88 历史分并独立重评。32 个正式机位另配 46 个候选试拍，候选不计分。 [十二景报告](review-89.md)

## R88 同尺度双评

保留 R87 历史分并独立重评。32 个固定机位逐点测量两版 RGB 差异，另用 R51、R87 和 R88 重拍街区与花市的四个补充机位。 [十二景报告](review-88.md)

## R87 同一评审配对复核

保留 R86 历史分，再以同一评审对照两版。原 32 个机位不变，另外六个观察点记录预设求解和相机还原。 [十二景报告](review-87.md)

## R86 移动中与停稳后

单独的地形试验逐帧核对了 120 对移动及停稳画面。正式版在每景停稳后另查面数、像素和索引写回。 [十二景报告](review-86.md)

## R85 运动与取样区

[原图误差与离线重算](review-85.md) 在 19 个固定区域比较亮度、离散度和 RGB 差异。另对屏外地形单项的六个静态相机和十六对横移画面查验摘要，记录原始索引范围和实际上传字节。

## R84 预估与实测

[离线复核](review-84.md) 用 R83 已留存的逐机位树冠顶点范围推算可能剔除的三角形数，逐一对照 R84 实际提交数。另从原生输出复算九个水帘选区和二十八个光照样区。

## R83 独立取样

[逐景评分与画面变化](review-83.md) 在两种分辨率下独立检查 32 个机位，四个机位另查 30 处无损局部。配套核对两版 24 段转镜及逐帧相机。

## R82 两种分辨率的差异

[逐景评分与画面变化](review-82.md) 在同一评审页同时显示 32 个视角各自在两种原生分辨率下相对上一版变化的像素数、占比和最大通道差。独立评审会出现原图相同而分数变化的情况。另查 17 组无损局部图和两版 24 段转镜。

## R81 逐帧核对

[十二对转镜](review-81.md) 同时展示前一版和本版。验证两版逐帧相机及时间、24 个嵌入视频的原始字节和摘要。单轮证据包保留六个引用的候选代码包、原始裁切输入、逐批记录和动态控制，可独立复算 14 组样区与两项独立性能试验。

## R80 离线重算

[单轮证据包](review-80.md) 附三份候选提交及关键区域的源 PNG。复核脚本独立解码并比较 R51、R79、R80、花箱单项与断面单项，重算花市五种条件下的铺石差异、九层四向侧壁光照和三组性能试验。

## R79 分离光照与水体

[复核流程](review-79.md) 包括窄区与宽区水帘扫描、桥面单项与合并图、花市五种渲染条件、两处铺石反投影和独立性能候选。K 近景补光与水体分别改变 52,787 和 752 像素，互不重叠，合并后无未解释的变化。

## R78 双分辨率核验

[复现说明](review-78.md) 涵盖 720p 及 1080p 的原生采样、门框和柜板的独立对照，以及太阳阴影缓存的 124 次读回。逐点统计纯黑、近黑和边缘差异，保留原色裁切。两个分辨率使用各自的 Classic 对照，不能把 720p 放大图当作 1080p 采集。

## 四阶段和逐格验证

[R77 复现](review-77.md) 先核对同页进入前、Classic、高清、恢复后的绑定，再按每格几何来源复算存档内的基础地面和边界色。每版在同一格内交换两个象限的颜色，确保检测会报错。压缩包内置的离线脚本可核对存档散列、源属性、道路画面输入、逐景评分和交错计时。重建地面几何需启动匹配的编辑器。

## 十二景原始资产检查

[复拍说明](review-52.md)列出 32 组固定镜头、原始文件检查、运行中网格检查、动态采集、交错计时和离线报告命令。玩家图与当前存档不是同一地图，不以两者的像素误差作结论。

## R48 至 R50

从 R48 起 K、L 也独立验收。两份相邻代码各自启动 Vite，旧版用 5193，当前版用 5173。运行 `node scripts/rendering/balance.mjs 50 ../scratch/water36` 前把第二个参数换成旧版工作树，准备好 `artifacts/twelve` 中的存档。输出路径应当空闲。复拍脚本、数据和检查记录随完整评审包提供。检查命令见 [R50 复核表](review-50.md)。

Node 24，执行 `npm ci`，另开终端 `npm run dev`。默认使用 /usr/bin/chromium，可通过 CHROME 与 EDITOR_URL 覆盖。使用全新浏览器上下文，不接触用户存档。

```sh
npx vite-node scripts/rendering/scenes.mts /tmp/scenes
UI=1 SAMPLES=5 node scripts/rendering/capture.mjs artifacts/visual-regression/M0 A medium,close
node scripts/rendering/capture.mjs artifacts/visual-regression/matrix ABCDEF overview,build,medium,play,close
```

脚本仅在 Playwright 响应中暴露匹配当前地图的场景引用。加载整个应用，经 parseSave、loadParsedSave、编辑器 store 和 React 组件构建三维视图。地图编号与相机参数见生成目录 views.json。play 是固定自由镜头模拟的游玩构图，不能代替交互式游玩测试。关闭网格及层号，静帧使用减少动画和固定水面时间。UI=1 额外记录整个浏览器，主图来自相同编辑器的画布。每个 PNG 的同名 JSON 记录代码版本、实际矩阵与绘制统计。比较前检查矩阵和尺寸，拒绝着色器错误。

计时采样使用同步单像素回读等待当前帧完成，包含回读与浏览器开销。FPS 是这组强制重绘的吞吐量，不代表闲置或交互帧率。小样本的 P95/P99 接近最大值。calls 与 triangles 只计三维场景主通道。memory 是 Three.js 资源计数。最新版 loadMs 从装载该地图到渲染器就绪，另等 1.5 秒再测量。早期版本包含这段等待。switchMs 到 React 应用模式，不计入后续帧完成，首次 draw 也可能已有缓存。不可由此推断单独的着色器编译时间或 GPU 时间。

## 新版命令

首轮回归实际走过引导页。批量重拍使用一次性浏览器配置，按项目 TOUR_VERSION 标记已读并默认选择平地，随后安装测试存档。场景默认 1920×1080。下列命令在仓库根运行，先启用 Vite。视频另需 FFmpeg，按固定时间步长调用同一场景绘制路径，输出 H.264，无配乐、插帧或后期滤镜。

```sh
npm run render:scenes
SAMPLES=1 npm run render:screenshots -- artifacts/visual-regression/final ABCDEF medium
MODES=hq,sunset,night,snow,raw,ultra npm run render:screenshots -- artifacts/visual-regression/sky A medium
npm run render:compare -- /tmp/river.png artifacts/visual-regression/final/A-medium-{classic,hq}.png
npm run render:regression
npm run render:video
```

可用环境变量 WIDTH、HEIGHT 调节视口。QUALITY=lite 选择轻量，默认 full。MODES 控制顺序，raw 为 HQ 关闭后处理，noao 关闭接触阴影和遮蔽，noshadow 为关闭阴影图的最后一次消融。LIVE=1 保留正常调度。单样本用于检查首次画面，包含着色器冷启动，不用于估计稳定 FPS。多样本先预热一个同步帧。首次加载及画质切换包含 React、浏览器和调度开销。录像 JSON 保存各帧的相机矩阵与时钟。compare 要求位姿、投影、时间、分辨率和地图一致，原样拼接像素并输出亮度直方图、局部梯度及饱和度。不同视图不要用该脚本计算还原率。

## 交付录像与审查

在相同代码的 Vite 实例上运行以下两条命令。F 采用轻量档，沿全岛到局部的路径推进。其他镜头用完整档。五段分别覆盖晴天河谷、黄昏住宅、夜间海滩、雪景街区和全岛。固定时钟以每秒五帧取样，回放时长与录制耗时无关。

```sh
export WIDTH=768 HEIGHT=432 TOUR=1 VIDEO_SECONDS=6 VIDEO_FPS=5 SAMPLES=1
SWEEP=35 node scripts/rendering/capture.mjs artifacts/visual-regression/reel ABDE medium
QUALITY=lite SWEEP=36 node scripts/rendering/capture.mjs artifacts/visual-regression/reel F medium
unset WIDTH HEIGHT TOUR VIDEO_SECONDS VIDEO_FPS SAMPLES
```

用 FFmpeg concat 按相同编码参数无重编码串接。独立的视频证据另见 M2-motion、M3、M4。六组验收对照按各自 JSON 核对，不能把 F 全岛俯视和早期 F 中景当作同机位。原始存档以 scenes.mts 生成，存档中的对象计数含初始地标。

## 固定场景复评

开发服务器运行在本地 5173 端口时，可按下列方式在独立输出目录重拍。先生成标准存档。切换代码前等待两次拍摄退出，避免开发服务器热更新改变运行中的版本。未启用网格、层号和流向标记。中景为评分依据，河谷镜头用于检查遮挡与轮廓。

```sh
npm run render:scenes
export EDITOR_URL=http://127.0.0.1:5173
export MODES=hq SAMPLES=1
dest=artifacts/visual-regression/repeat
MOVIE=A-medium-hq VIDEO_SECONDS=6 VIDEO_FPS=5 SWEEP=17 npm run render:screenshots -- "$dest" A medium,river
npm run render:screenshots -- "$dest" DBC medium
node scripts/rendering/verify-rounds.mjs artifacts/visual-regression R13 repeat
npm run render:compare -- "$dest/A.png" artifacts/visual-regression/R13/A-medium-hq.png "$dest/A-medium-hq.png"
```

需要保留对比的两轮原图、视频及同名 JSON。R9、R10 使用独立的 movie 子目录。从 R11 起在同一会话中采集 1920 × 1080 静帧与 768 × 432 录像。视频按确定时间步推进，编码速度与编辑器交互速度分开记录。复测脚本检查各轮内部提交、四景对象数、机位、投影、尺寸和冻结时间，并比较录像逐帧姿态。它不做视觉评分，也不验证存档内容完全相同，复现时应以同一套存档为准。

R11 河谷附加镜头的方位是 37.5°，从 R12 开始采用 −37.5° 以匹配参考图桥轴。两组附加镜头不能作为同机位对照。各轮 medium 视角均未更改。

## 交付包索引

解压后用浏览器打开 rounds.html，左侧默认显示 M8 基线，右侧显示 R16。R9 到 R16 每轮均有 4 张原始 HQ 中景、同名 JSON 和相邻版本的横向拼接。R16 的 A-baseline.png 至 D-baseline.png 为起点与最终版本的直接对照。原始 JSON 的 sha 标识拍摄时的渲染提交，后续仅增加评审记录、测试与校验工具。

- PetitMaker-iterations.mp4 为 48 秒的八轮河谷中景。每轮 6 秒，依次为 R9 至 R16，时间点为 0、6、12、18、24、30、36、42 秒。
- hedge-detail.png 是同一位置的两版局部放大图。parasol-detail.png 是两版原比例裁切。两者仅供定位缺陷，不参与评分。
- verified.txt 为逐轮校验输出。R15 是带已知错误的历史中间版本，D 场景误将木杆当成绿篱，R16 已修复。

### 生产版与模式比较

将生产构建放到本地静态 HTTP 服务上。在 Chromium 中等待启动页退出，关闭引导提示，通过普通界面从 2D 进入 3D，依次核验 Classic、HQ、Ultra、Classic 的选中状态与实际截图。production16 目录保留五张界面图。开发环境的 A 地图则另外固定机位切换 HQ 与 Classic，横向对照见 visual-regression/modes16/compare.png，左侧为 Classic。

## 四景独立复评

从 R16 另建 field16 作为四景玩家构图基准，旧片保留。R16 中景读取 R16 目录，后续新旧镜头均在 field 加轮次号的目录。使用 `scripts/rendering/scenes.mts` 生成的同一批存档，关网格、数字和水流箭头，普通日间 HQ，静帧时刻 2 秒，1920 × 1080。取景与配图来源见[四景独立复评](four-scene-review.md)。

| 镜头 | 方位 | 俯角 | 垂直视场 | 距离（格） |
|---|---:|---:|---:|---:|
| A 河谷 | −37.5° | 42° | 29° | 25 |
| B 庭院 | 36° | 31° | 37° | 19 |
| C 密林 | 0° | 41° | 33° | 22 |
| D 海岸 | 135° | 41° | 31° | 25 |

镜头绕当前地表焦点水平摆动 ±12°，每秒 4 帧共 3 秒。视频逐帧调用编辑器已有的渲染方法，输出 768 × 432，无插帧。R19 起 D 另外检查坡道和浪尖，R20 还给 B、C 各补 2 秒固定镜头。独立审查时需避免将透视变化当作风动。静帧切换画质要求视图矩阵与投影矩阵逐项相同，录像另行核对每帧变换与时间。中景用于检查远处遮挡和雾层，分景评分快照不随轮次改变。

在另一个终端启动开发服务器，等待编译完成。以下命令使用仓库根目录和 Bash，输出路径可以改为新目录以保留原有证据。使用相同版本的采集工具连接不同版本的编辑器时，从对应渲染提交所在目录运行，确保记录的是实际渲染版本。工具只在隔离的 Playwright 测试页面暴露场景实例。

```bash
export EDITOR_URL=http://127.0.0.1:5173 SCENES=/tmp/scenes
export SAMPLES=1 VIDEO_SECONDS=3 VIDEO_FPS=4 SWEEP=12 MOVIE_VIEW=player
root=artifacts/visual-regression
MODES=hq COAST_DETAILS=1 FIXED=BC node scripts/rendering/capture.mjs "$root/field21" ABCD medium,player
node scripts/rendering/verify-fields.mjs 21
node scripts/rendering/field-board.mjs "$root" 21 20
```

对照板脚本从本地 `players/{A,B,C,D}.png` 读取 P1、P7、P8、P11，外部截图只用于左侧参考，编辑器无需这些文件。下载包中保留原图、相机记录和每轮对照板。检查当轮未标注的原始静帧请打开 `field21/B-player-hq.png` 等文件。对照板缩略图为等比缩放，原始文件不裁剪、不校色。要核对灯光和道路，优先使用完整分辨率。


R21 起保留 B、C 的 `-wind-first.png`。它是送入编码器的第一帧，时钟为 0 秒，主截图时钟为 2 秒。比较纹理时仅检查没有摆动物的静态路面。视频的真实帧率可用 ffprobe 检查，视频帧间隔由采集脚本指定。核对单次复拍只需 PNG、JSON 与 MP4，运行跨轮次检查则需要保留从 field16 开始的素材以及 R16 原中景。

完整编辑回归、分档采样和针对性测试可分别运行以下命令。

```bash
WIDTH=960 HEIGHT=540 REGRESSION=1 SAMPLES=1 MODES=hq node scripts/rendering/capture.mjs "$root/verify21" A medium
SAMPLES=3 MODES=classic,hq,ultra node scripts/rendering/capture.mjs "$root/load21" A player
npm run test:run -- --maxWorkers=1 src/__tests__/view/map3d src/__tests__/spec/interface/one-view.test.tsx
```

### 庭院路面采样

以 768 × 432 的固定视频为坐标，在 (298,239,74,19) 路口与 (354,211,62,14) 门阶前取样。使用 ffmpeg 解码 RGB，按 0.299、0.587、0.114 加权后求相邻行亮度差绝对值的均值。高清原图先用 Lanczos 缩至同尺寸。表中各格依次为路口和门阶。该数值反映局部细节强弱，不能单独说明砖缝正确，需要检查原图。

| 版本 | 缩小的高清图 | 小尺寸未压缩首帧 | 视频首帧 |
|---|---:|---:|---:|
| R20 | 8.40 / 7.08 | 未保留 | 1.24 / 0.56 |
| R21 | 7.12 / 6.94 | 7.49 / 7.44 | 7.38 / 7.32 |

R20 固定镜头的中远砖纹明显消退。R21 根据砖块投影宽度衰减纹理，小尺寸编码前后两处差值均不超过 0.12。道路外沿、门口和花茎边缘仍应单独检查。

## R23 以后的固定取景

先运行原场景脚本并启动本地编辑器。以下命令从仓库根目录运行，轮次号按实际调整。完整比较需要历史产物。单独重拍新版本不需要历史文件。

```sh
R=26
EDITOR_URL=http://127.0.0.1:5173 MODES=hq SAMPLES=1 VIDEO_SECONDS=3 VIDEO_FPS=4 MOVIE_VIEW=player SWEEP=12 COAST_DETAILS=1 FIXED=ABCD DETAILS=1 node scripts/rendering/capture.mjs artifacts/visual-regression/field$R ABCD medium,player
node scripts/rendering/field-board.mjs artifacts/visual-regression "$R" "$((R-1))"
node scripts/rendering/verify-fields.mjs "$R"
node scripts/rendering/asset-board.mjs "$R"
```

每轮共十二张 1920×1080 固定图，四段转镜各十二帧、四段固定录像各八帧。住宅和沿岸从 R23 开始配对，桩脚与碎浪从 R19 开始。静帧核对对象数、地图、尺寸、时钟、相机和质量选项，视频核对每一帧的姿态和投影。视频是逐帧采样，性能需另以相同样本数和尺寸测试。

### R28 起的补充构图

第一行按官网 R2 的位置关系调整屋角，第二行对照玩家 P7 的门阶。海湾对照 P11，坡道对照 P12。R28 最初两次试拍的 frontage 右屋角被裁、jetty 坡道方向相反，保留作取舍记录。成组使用 approach、entry、inlet、ramp。两个系列均保留既有主机位分数。R28 补拍在 24ed6c60 上进行，与 cfe2d518 的 src 目录相同。

```sh
root=artifacts/visual-regression
WIDTH=768 HEIGHT=432 SAMPLES=1 VIDEO_SECONDS=4 VIDEO_FPS=8 MOVIE_VIEW=player SWEEP=0 node scripts/rendering/capture.mjs "$root/slowB29" BD study
STUDY=1 node scripts/rendering/field-board.mjs "$root" 29 28
```

表头的夕照是第二列。两列日景逐项核对版本间场景、时间、图幅、对象数和投影，晴天与夕照使用同一镜头。另拍屋前、海湾、栈桥口的 Classic 静帧。R29 起在标定菜单的近景镜头中可选这四种视角。预设保留当前关注点，存档中房屋和岸边的取景中心由脚本给出。

### 扩展存档

```sh
node_modules/.bin/vite-node scripts/rendering/scenes.mts /tmp/scenes
EXTRA_SCENES=1 node_modules/.bin/vite-node scripts/rendering/scenes.mts /tmp/orchard
```

从第一组读取 E、F，从第二组读取 G、H。合用时将这四份存档及两份 views.json 中对应的四项合并到 SCENES 指向的目录。扩展测试固定为 1280 × 720、medium。上版用 MODES=hq，本版用 MODES=classic,hq。各自运行对应版本的开发服务及 capture.mjs，随后使用 EXTRA_SCENES=1 调用 field-board.mjs。扩展组不改变 A 至 D 的任何权重。

### R32 图集与复核步骤

解压 `PetitMaker-R32-review.zip`，在含 `field95.html` 的目录启动静态 HTTP 服务，访问 `/field95.html`。选择场景、轮次和机位后可拖动滑块或同步播放。浏览器回归已按顺序检查 R21 至 R32 的 11 组相邻版本，分别加载四景的所有可选静帧，检查视频播放、滑块及 390 和 1200 像素宽度下的布局。图集的主视频为拼接的原始帧和定帧对照，4 fps，与实际渲染速度无关。交付包中的 `reports/field32` 含测试、镜头校验和测量记录。

使用仓库脚本复核时，把解压后的内容放到项目的 `artifacts/` 下。在同一工作树启动 Vite，按实际端口设置 EDITOR_URL。下列命令会在新的目录采集交互和性能样本，最后两行核对图集中的已有记录。

```sh
export EDITOR_URL=http://127.0.0.1:5173
export SCENES="$PWD/artifacts/scenes"
root=artifacts/visual-regression
WIDTH=960 HEIGHT=540 REGRESSION=1 SAMPLES=1 MODES=hq node scripts/rendering/capture.mjs "$root/check-edits" A medium
WIDTH=1280 HEIGHT=720 SAMPLES=5 MODES=hq node scripts/rendering/capture.mjs "$root/check-timing" ABCD player
SCENES="$PWD/artifacts/extra-scenes" WIDTH=1280 HEIGHT=720 SAMPLES=1 MODES=classic,hq node scripts/rendering/capture.mjs "$root/check-extra" EGHF medium
node scripts/rendering/verify-fields.mjs 32
EXTRA_SCENES=1 node scripts/rendering/field-board.mjs "$root" 32 31
```

[扩展存档评审](extended-scenes.md)提供了四份原始附件和各项取舍。单一中景只能反映这一视角可见的局部。

## 十景录制

[十景复测](ten-scenes.md)列出相机、存档和计时路径。新图使用 OUTINGS=1 生成，E/G/H/F 同一姿态下绘制两个不同分辨率的缓冲。脚本会拒绝相机矩阵、投影或分辨率不匹配的结果。视频与静帧分开计数。SHOW_CLASSIC=1 可在汇总图中并排查看玩家参照、原版和两代 HQ。

## R43 起的相邻轮次复算

使用评审包的 ten 目录与历史机位，按[十景复拍说明](ten-scenes.md)运行 `scripts/rendering/replay-ten.sh`。用 `verify-ten.mjs` 核对当前版本来自同一个提交，验证相邻两轮图片尺寸、机位、投影、时钟、渲染档，解码 15 对 MP4 并核对逐帧姿态和帧数。另检验编辑、切换和上下文恢复记录。无需 R16 至 R41 的整套复拍历史。

## R46 和 R47 的十二景采集

[十二景实测与命令](twelve-scenes.md)列出同版提交和可复现实验。保留原十张地图，新增 K 和 L，合并存档时保留各自的机位记录。每版 40 个全高清机位，扩展四景另存 16 个 720p 机位，中景计时另存 12 个 720p 样本。检查相邻两版的静帧和转镜时钟，单轮只接受同一渲染提交。编辑验证单独用 960 × 540。画廊的全程选项对比 R45 和 R47，也可逐轮核对 R46。对照板采用原始复拍尺寸，画廊优先取 1080p。
