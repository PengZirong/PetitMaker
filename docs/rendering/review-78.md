# R78 草叶抗锯齿、门框受光与阴影缓存实测

渲染提交 `e2abc10a`。上一版 [R77](review-77.md) 的渲染提交为 `4659796f`，Classic 对照为 R51 `e2a582f6`。上游 `17e7b239` 的 `public`、`src/assets` 未变。默认高清全程关闭改形。沿用上轮十二份固定存档，每景取两个或三个机位。每组图的第一列是玩家在其他地图的实机参考，另三列锁定同一存档、相机矩阵、投影和时钟。

独立复评均分 81.96，最低为 F 大型街区 80.64，最高为 K 溪谷栈桥 83.56。相比 R77 的变动为 E +0.19、J +0.18、L +0.15。十二景均未达到 95 分。

## 原始材质与资产检查

- 逐一核对上游两目录的 1,627 个文件。十二份存档均未触发默认高清模型替换。物件在进入前、Classic、高清和切回后核对了 325 组模型，169 组启用派生光照，56 组树木附加风动等属性。原始属性流、绘制范围、材质参数及十个贴图槽未发现异常，切回后恢复原绑定。
- 逐格核查存档范围内 283,920 格基础地面，未检出未解释的底色或覆盖错误。分别对两种模式交换象限底色，24 组反例全部被检出。上层地形按批次检查。地面通过核验并不意味着每个受光像素都等于 Classic。
- 共比对 15 批道路。J 花市的 `path-garden-stone` 仍用原贴图，SHA-256 以 `e8ee6d4f` 开头。368 个三角形，位置、UV、颜色和索引均与原件一致。路面上可见的细亮线仍需进一步区分图案与边界采样。

## 草叶边缘

F 大型街区 1280 × 720 中景的 (500,214) 在 Classic 是 RGB (124,195,60)，R77 高清为 (0,0,0)。将该像素投影回存档第 (51,41) 格，莎草的一片狭长三角形只覆盖了像素的部分样本。中心可能落在三角形外，根部到叶尖的顶点色在中心外推时可能为负。这种细边在半浮点抗锯齿目标的多样本合并中会污染颜色。CPU 复算使用近似采样布局，无法直接读出驱动内部逐样本结果。

R78 同一位置为 (129,151,69)。I 林间营地近景 (580,604) 从 (0,6,0) 变为 (85,98,36)。

单独试验 `60ce9b61` 仅将草丛材质的顶点色改为 `centroid varying`，让多重采样边界处的颜色插值使用被三角形覆盖的位置。对同一机位复拍，黑点变成 (129,151,69)，全图有 5,626 点 RGB 不同，311 点最大通道差超过 6 级。Classic 的 RGBA 逐点不变。两档各自的绘制次数、三角形数和原始模型输入不变。合入时用 ES2020 支持的正则替换写法。全局 Three.js 着色器、树木、存档和草叶顶点色均未改写。

两种分辨率各核对 32 个机位，64 张 R78 Classic 的 PNG 均与对应分辨率的 R51 逐字节相同。下表按 R77 和 R78 高清直接比较。近黑指 RGB 三通道最大值不超过 5，包含纯黑。总变化包括门框与摊位的光照。花市近景取丁字路口的固定矩形。

| 分辨率 | RGB 变化像素 | R77 近黑 | R78 近黑 | 移出近黑 | 新增近黑 | 花市路口变化像素 |
|---|---:|---:|---:|---:|---:|---:|
| 720p | 449,287 | 2 | 1 | 1 | 0 | 0 |
| 1080p | 898,835 | 0 | 0 | 0 | 0 | 0 |

E 阶地住宅近景 (518,697) 的黑点已见于 R51 Classic。保留原始采样供后续定位，未用全局抬黑掩盖。两个分辨率的像素中心和覆盖不同，不能将同一比例坐标当作同一子像素。

## 花市的原铺石与建筑

`50d89614` 调整原有拱形门框受光。用现有局部坐标控制门槛、门扇和门框的反射光，降低檐下均匀补光。食品摊柜面的明暗根据原有七道接缝计算，限制首尾位置，保留印刷招牌。没有增加贴图请求、几何或独立绘制。画面中的地形侧壁另由地形着色器处理。

花市近景补拍白天、黄昏和夜间，另跑仅还原柜板算法的 `b65adda4`。三种光照、三套版本共九张图。白天柜板样区亮度均值从 121.38 到 127.44，标准差从 17.55 到 20.13。门扇右侧均值从 91.99 到 87.23。独立评审认为板缝更易辨认，门洞仍偏暗。

花篮矩形 [810,319,873,350) 含有背景，在三种光照下分别有 45、45、41 点变化。只还原柜板后，这三处样区与 R77 的差异均归零。横向铺石、路口铺石和印刷招牌在三种光照下均与 R77 逐像素一致。

## 逐景独立评分和完整档

地形、植被、水体、建筑、光照、色彩与材质、相机、氛围、动态的权重依次为 15、20、15、15、15、8、5、4、3。看不清的项目从分母移除。独立评审看到了版本标签，分数含主观判断。Classic 用于验证原资产和画面，没有补填未经评审的风格分。

固定中景 1280 × 720，四核配额，Chromium SwiftShader，预热后每景 8 对交替提交，另测 8 帧 Classic。单位为毫秒，负变化更快。「逐对」先计算每对耗时比，再取变化中位数。其他变化从两版各自的中位数计算。所有计时包含绘制和同步读回，无法据此推断玩家显卡的实时帧率。

| 场景 | R77 分 | R78 分 | Classic | R77 完整档 | R78 完整档 | 变化 | 逐对 | 更快 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| A 河谷 | 81.71 | 81.71 | 692.9 | 1303.2 | 1274.7 | -2.19% | -2.49% | 7/8 |
| B 庭院 | 81.49 | 81.49 | 457.0 | 857.6 | 891.2 | +3.91% | +5.79% | 2/8 |
| C 密林 | 82.14 | 82.14 | 1615.8 | 3201.8 | 3126.3 | -2.36% | -7.83% | 5/8 |
| D 海岸 | 81.52 | 81.52 | 594.3 | 1056.5 | 1082.3 | +2.44% | -1.39% | 6/8 |
| E 阶地住宅 | 82.54 | 82.73 | 706.0 | 1561.8 | 1466.8 | -6.08% | -0.75% | 6/8 |
| F 大型街区 | 80.64 | 80.64 | 2327.4 | 2369.4 | 2350.8 | -0.79% | -1.96% | 6/8 |
| G 果园步道 | 81.04 | 81.04 | 1305.3 | 2523.0 | 2367.1 | -6.18% | -3.39% | 5/8 |
| H 池畔聚落 | 83.23 | 83.23 | 777.6 | 1361.7 | 1436.5 | +5.49% | -0.30% | 4/8 |
| I 林间营地 | 80.93 | 80.93 | 817.4 | 1531.5 | 1424.3 | -7.00% | -2.30% | 5/8 |
| J 花市广场 | 81.40 | 81.58 | 854.8 | 1407.2 | 1380.0 | -1.93% | -3.55% | 5/8 |
| K 溪谷栈桥 | 83.56 | 83.56 | 851.5 | 1546.5 | 1595.9 | +3.19% | +1.74% | 3/8 |
| L 海滨花街 | 82.77 | 82.92 | 774.8 | 1675.1 | 1556.1 | -7.11% | -4.20% | 6/8 |

各景首测中位耗时之和从 20,395.20 变为 19,951.85 毫秒，变化 -2.17%。R78 在 96 对里快了 60 对。此项按各景毫秒相加，耗时长的场景影响较大。两版逐景绘制次数和三角形数相同。

首测慢于上版超过 2% 的场景另起进程，反转两版启动顺序，并按各景首对记录反转第一次提交。每景 12 对加 12 个 Classic，增加 144 次读回，未与首测合并。

| 场景 | R77 | R78 | 变化 | 逐对 | 更快次数 |
|---|---:|---:|---:|---:|---:|
| B 庭院 | 950.9 | 954.4 | +0.36% | +2.68% | 4/12 |
| D 海岸 | 1174.8 | 1125.6 | -4.18% | -2.60% | 8/12 |
| H 池畔聚落 | 1195.8 | 1175.5 | -1.70% | +0.25% | 6/12 |
| K 溪谷栈桥 | 1561.6 | 1537.3 | -1.56% | -0.88% | 8/12 |

B 庭院两批中位耗时均增加，复测只快了 4 对，下一轮优先检查庭院。D 海岸、H 池畔聚落、K 溪谷栈桥复测时的中位耗时均低于 R77。H 逐对中位变化为 +0.25%，方向仍不稳定。

报告另列两种提交顺序下的逐对中位变化。预热后的 32 次额外绘制均与同一次采集的图像一致，未见阴影重烘、缓冲区上传、重新分配或纹理写入。指令提交区间可能包含驱动等待，读回区间包含未完成的绘制。首测与复测无法证明真实显卡上的加速幅度。


## 单独试验的太阳阴影预解码

单独以 R77 对照 `b39d1495`，保留原始阴影图，首次复用时解码到 R32F。原有九次采样的位置和权重不变。2048² 目标增加 16 MiB，4096² 需要 64 MiB。本次两景实际分辨率为 2048²。只在日间固定画面测试，重烘使用 `recastShadows()`，没有真实编辑或跨显卡试验。

| 场景 | 稳态中位数 ms | 变化 | 更快 | 首次复用 ms | 重烘周期 ms | 前十次合计 ms |
|---|---:|---:|---:|---:|---:|---:|
| H 池畔聚落 | 1925.5 → 1738.05 | −9.74% | 5/8 | 1671.5 → 2092.4 | 5075.4 → 5524.6 | 23049.5 → 22458.9 |
| C 密林 | 3382.6 → 3407.0 | +0.72% | 4/8 | 3270.3 → 3242.2 | 10877.5 → 13502.6 | 35969.5 → 36674.3 |

76 次计时和 48 次诊断共读回 124 幅图，全部与 R77 对应 PNG 逐字节相同。原脚本严格比较资源操作，在两景首次复用和重新进入时各多 1 次纹理写入，故返回 2。随包复核保留该项差异并单独验证。两景重烘周期均变慢，密林稳态无明显收益，本轮未采用此方案。

## 交付与复核

- [复核脚本](../../scripts/rendering/verify-packed-review.mjs) 与解压后脚本逐字节相同。独立目录重新核对 535 个文件、分数、材质记录及 432 次正式计时。证据包 SHA-256 为 `dd5b6424c5e8d9cc973ed4a3d10873829f84826cd51d75d35ed069fab67f7330`。
- 高清页面沿用 R51、R77 全部原机位，新增 R78 的 32 张编辑器输出，共 96 张原生 1920 × 1080 编辑器截图，展示用 JPEG。R78 另拍 32 张同分辨率 Classic 用于逐字节检查。核验 64 组滑块、原图选择、缩放、重置和移动布局。参考图来自玩家其他存档。
- 独立复评另看十二段各 2 秒、每秒 4 帧的转镜，共 96 帧。用本地 HTTP 验证评审页、湿沙、草叶和摊位页面的图片解码，以及视频尺寸、时长和评审图缩放。转镜为离线逐帧生成，压缩会影响细纹。
- 3D 和界面回归 58 个文件、364 项通过，类型检查与改动文件 ESLint 通过。本轮未跑全仓单测。生产构建和 20 个预设镜头、Classic → HQ → Ultra → Classic 与相机恢复通过。构建包解压后 851 个文件与 dist 逐字节一致，ZIP 的 SHA-256 为 `d0e5a1143462d277159e60ea46704ac10a0950618a87a4737216f7bc4046aa1a`。
- 拍摄一度因内存不足中断。保留已完成的花市并单独重跑柜板对照，接续其余十一景。为释放空间，将 R76 及以前 580 份逐字节相同的历史 PNG 副本改为硬链接，保留路径及散列。22 个没有源码变更的临时工作树改用稀疏检出，清理了 22 项已停用的 Vite 依赖缓存。清单、还原脚本和 R77 dist 差异备份位于 `/workspace/scratch/pm-restores78/`。

本轮评审工具提交为 `f06361ae`。浏览器交付品在工作区 `artifacts/` 下，文件名统一以 `PetitMaker-R78-` 开头。查看 `review.html` 的逐景转镜、`HD.html` 的机位对照、`blades.html` 的黑点近照、`front.html` 的三时段受光和 `shore.html` 的沙滩对照。

### 解压复核

先将单轮证据包解压，在解压根目录使用 Node 24 执行。无需浏览器即可核实清单、模型和材质记录、两种分辨率的汇总、评分换算、首测与反向复测每一对提交，以及未合入的太阳阴影试验。此项重算基于采集数据，实际重绘须使用匹配的编辑器。多机位高清页和含视频的评审页单独交付。

~~~sh
sha256sum -c --quiet artifacts/PetitMaker-R78-data.sha256
node artifacts/PetitMaker-R78-data-verify.mjs 78
~~~

### 重新生成

沿用 [R77](review-77.md) 的浏览器和依赖。使用独立工作树 stock、prev、next，分别检出 R51、R77 和 R78 的渲染提交。运行对应 Vite，端口 5221、5232 和 5235。从报告提交取得复核脚本，备好往期采集、玩家参考、十二景、评审 JSON 和试验数据目录。渲染器和脚本的版本分别记录。推荐在单独的复测目录执行，避免覆盖原始证据。首测和反向复测时停止其他构建和渲染。

~~~sh
s="$PWD/scripts/rendering"
v="$PWD/artifacts/visual-regression"
t="$v/trials78"
d="$PWD/artifacts/catalog-audit"
hd="$(mktemp -d)"
export SCENES="$PWD/artifacts/twelve" WIDTH=1280 HEIGHT=720 QUALITY=full WARM_SMALL=1 SAMPLES=1 START_POSED=1 REVIEW_ROOT="$v"
export EDITOR_URL=http://127.0.0.1:5235 PREVIOUS_URL=http://127.0.0.1:5232
git diff --exit-code 17e7b239 e2abc10a -- src/assets public
(cd "$next" && node "$s/audit-saves.mjs" "$d" &&
 MODES=classic,hq CHECK_INLAND=1 CHECK_FADE=1 CHECK_LOD=1 CHECK_ROADS=1 STRICT_CATALOG=1 STRICT_NORMALS=1 MOVIE_VIEW=medium VIDEO_SECONDS=2 VIDEO_FPS=4 SWEEP=8 EXTRA_HD="$hd/audit78" node "$s/capture.mjs" "$v/audit78" JFEBHKLDCGAI audit &&
 node "$s/audit-tree-geometry.mjs" --captures="$v/audit78" >"$d/tree-geometry-R78.json" &&
 MODES=classic,hq CHECK_SOURCE=1 STRICT_CATALOG=1 STRICT_NORMALS=1 node "$s/capture.mjs" "$t/source" JLDHECFBIKGA medium)
node "$s/audit-buried-batches.mjs" "$t/source"
node "$s/audit-local-terrain.mjs" "$t/source" >"$t/source/local.json"
node "$s/audit-margin-terrain.mjs" "$t/source" >"$t/source/margin.json"
node "$s/audit-banks.mjs" >"$d/banks-R78.json"
node "$s/audit-ground.mjs" >"$d/dry-land-R78.json"
COAST_PROBE=1 node "$s/audit-ground.mjs" >"$d/seam-R78.json"
node "$s/audit-caustics.mjs" >"$d/water-R78.json"
node "$s/audit-road-alpha.mjs" >"$d/road-alpha-R78.json"
node "$s/audit-highlight-ramp.mjs" --paired >"$d/highlight-ramp-R78.json"
node "$s/audit-highlight-clips.mjs" "$v/audit78" "$d/highlights-R78.json" 77
node "$s/audit-shore-wash.mjs" 78
for job in programs board details falls road-landings; do node "$s/audit-$job.mjs" 78; done
(
 export WIDTH=1920 HEIGHT=1080
 (cd "$stock" && EDITOR_URL=http://127.0.0.1:5221 MODES=classic node "$s/capture.mjs" "$hd/audit51" EKABJFCGILHD audit)
 (cd "$prev" && EDITOR_URL="$PREVIOUS_URL" STRICT_CATALOG=1 STRICT_NORMALS=1 MODES=hq node "$s/capture.mjs" "$hd/audit77" DLIJHEFKAGBC audit)
)
node "$s/audit-meadow-samples.mjs" --native="$hd"
node "$s/audit-hd.mjs" 78 "$hd"
node "$s/check-audit-hd.mjs" 78
~~~

花市额外对照仅将柜板着色还原至 R77。正式渲染分支没有合入阴影预解码与柜板回退的试验提交。证据包 `trials78/controls.bundle` 提供这两项相对已发布历史的增量提交。也可直接查看同路径下各自的补丁。需要重新运行时从仓库校验和导入，下面的导入只更新本地对象和 FETCH_HEAD。

~~~sh
git bundle verify "$t/controls.bundle"
git fetch "$t/controls.bundle" refs/heads/scratch/r78-stall-control refs/heads/scratch/r78-depth-source
~~~

为 `b65adda4` 的 control 工作树启动 5236。为 `b39d1495` 启动 5233。单独试验命令 `PM_ROOT="$PWD" PREVIOUS_URL=http://127.0.0.1:5232 CANDIDATE_URL=http://127.0.0.1:5233 node "$t/solar/ab.mjs" HC` 将新数据写到旁边的 run-* 目录。要和归档比较，请先查每次重建目标时的纹理记录及所有差异，再单独计算稳态。默认脚本对两版纹理写入次数不相等返回 2。正式测量与该试验分开运行。

~~~sh
(cd "$next" && MODES=night,sunset STRICT_CATALOG=1 STRICT_NORMALS=1 node "$s/capture.mjs" "$t/front/78" J focus)
(cd "$prev" && EDITOR_URL="$PREVIOUS_URL" MODES=night,sunset STRICT_CATALOG=1 STRICT_NORMALS=1 node "$s/capture.mjs" "$t/front/77" J focus)
(cd "$control" && EDITOR_URL=http://127.0.0.1:5236 MODES=hq,night,sunset STRICT_CATALOG=1 STRICT_NORMALS=1 node "$s/capture.mjs" "$t/front/control" J focus)
node "$s/audit-front-light.mjs" 78
(cd "$next" && CHECK_ROADS=1 PAIRS=8 node "$s/audit-pairs.mjs" 78 "$prev" GFDHJECBLIKA)
keys=$(node -e "process.stdout.write([...'ABCDEFGHIJKL'].filter(k=>require(process.env.REVIEW_ROOT+'/audit-pairs78/'+k+'.json').comparisons[0].changePct>2).join(''))")
if test -n "$keys"; then
 (cd "$next" && REVERSE_CLIENTS=1 PAIRS=12 node "$s/audit-pairs.mjs" 78 "$prev" "$keys")
fi
node "$s/audit-report.mjs" 78
node "$s/pack-audits.mjs" 78 --single
node "$s/verify-packed-review.mjs" 78
~~~
