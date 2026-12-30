# R69 原件核对、阶地受光和海浪

本轮渲染提交 `08adec30`，上一版 [R68](review-68.md)。评审独立查阅十二景 32 个机位和 12 段转镜后打分。均分 81.73，较 R68 增加 0.32，最低林间营地 80.24，最高溪谷栈桥 83.26。十二景均未达到 95。离线页每行依次为玩家实机、R51 Classic、R68 和 R69。实机来自另一个存档，只用于视觉参照。三列编辑器画面固定存档、相机、时刻和尺寸。

## 画面变化

- 阶地住宅。依据侧壁朝向和天空可见度补回日间反射光，未改土层贴图、顶面和地形。近景左侧土壁窗口 [401,353,521,364) 的平均灰度从 154.20 到 195.90，平均 RGB 从 (179,157,77) 到 (219,202,106)。九层地形四向侧面及顶面各测四种环境。夜间、雪天和顶面保持原结果。大型街区部分土壁仍偏黄绿。
- 果园步道。沿原树冠分枝调整遮光和风动相位。近景右侧两团树冠的平均灰度差从 6.26 到 14.52。近树与远树分离改善，密林和营地的杉树仍有重复斑纹。
- 海岸。分开破浪和回流的时相，浪线产生缺口。中景 [150,235,312,330) 灰度标准差从 21.66 到 24.77。这个数只表示局部明暗变化，海岸与海滨花街的湿沙边缘仍过齐。
- 花市广场。J 保留存档道路原画及取样参数。没有额外铺设替代路面的实体网格。独立评分维持 81.22。

## 一致性边界

原项目 `17e7b239` 和 R51 `e2a582f6` 的资源与目录树一致。十二个存档共 7,224 件，含 3,908 格道路、3,316 件模型，涉及 170 种目录条目。中景 325 组模型和 15 批道路的原色赋值代码一致。程序源行检查不涵盖最终光照。另测旱地两模式各 589,824 个像素、岸角 1,228,800 个、内池 49,152 个、海岸接缝 245,760 个及水面 3,932,160 个。各自的对照条件与结果在离线页列出。

仍有 61 组表面设置与 Classic 不同。56 组树为单面、平滑着色，另 5 组苔石和花盆为平滑着色。R69 未通过完整一致性验收。所有 32 张 Classic 图与 R68 一致。对照 R51，K 中景有一像素差。单独打开 K 时两版相同，先开 A 再切高清然后开 K 时 R69 的 (268,173) 从 (95,106,59) 变为 (60,103,64)。两个版本均用同一存档、相机、时间和已生成的阴影。独立去掉杉树和银杏的颜色绘制后可确认这是两棵树的重叠处。关闭多重采样后该点在两条路径下相同。正式画面保留原始 4 倍采样。

额外记录两种树的实际绘制次序。沿用高清包围球时先画银杏再画杉树。在原始实例顺序上重算包围球后，先画杉树再画银杏，像素恢复为 (95,106,59)。再次上传矩阵不改变结果。单独强制反转绘制次序可再现 (60,103,64)。详见 `audit69-order-coverage/K-medium-classic.json`。

## 完整档实测

同机 4 核配额、Chromium SwiftShader、1280 × 720、中景。预热后每景两版各 8 帧，按交替次序同步绘制并读回，另测 Classic 8 帧。共 288 次。表中时间为毫秒中位数，负变化更快。完整计时序列、P95、P99 和资源统计见离线页。小样本尾部分位只能辅助排查。软件光栅化数据不代表真实设备的帧率。

| 场景 | R68 评分 | R69 评分 | Classic | R68 完整档 | R69 完整档 | 变化 | 更快次数 | 中景三角形 |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| A 河谷 | 81.18 | 81.56 | 763.3 | 1336.0 | 1352.0 | +1.2% | 4/8 | 130070 → 130070 |
| B 庭院 | 81.14 | 81.14 | 508.3 | 963.4 | 936.9 | -2.8% | 4/8 | 75284 → 75284 |
| C 密林 | 81.81 | 82.31 | 1965.8 | 1943.0 | 2048.8 | +5.4% | 2/8 | 330115 → 330115 |
| D 海岸 | 80.83 | 81.22 | 532.6 | 983.2 | 1017.3 | +3.5% | 3/8 | 51532 → 51532 |
| E 阶地住宅 | 81.59 | 82.16 | 801.1 | 1610.8 | 1503.5 | -6.7% | 7/8 | 98681 → 98681 |
| F 大型街区 | 80.11 | 80.41 | 2208.6 | 2005.2 | 2094.0 | +4.4% | 5/8 | 347003 → 347003 |
| G 果园步道 | 80.86 | 81.27 | 1220.0 | 1468.2 | 1519.3 | +3.5% | 1/8 | 143928 → 143928 |
| H 池畔聚落 | 82.77 | 83.23 | 714.0 | 1291.4 | 1274.6 | -1.3% | 4/8 | 100395 → 100395 |
| I 林间营地 | 80.09 | 80.24 | 890.2 | 1413.4 | 1401.7 | -0.8% | 4/8 | 125056 → 125056 |
| J 花市广场 | 81.22 | 81.22 | 889.1 | 1298.7 | 1326.9 | +2.2% | 3/8 | 129393 → 129393 |
| K 溪谷栈桥 | 82.88 | 83.26 | 1120.7 | 1406.4 | 1483.6 | +5.5% | 1/8 | 157811 → 157811 |
| L 海滨花街 | 82.44 | 82.77 | 798.2 | 1535.3 | 1464.5 | -4.6% | 6/8 | 110933 → 110933 |

十二景的中位数之和从 17,254.85 增至 17,423.05 毫秒，增加 0.97%。96 对中 R69 更快 44 次。对回退超过 2% 的六景以及受光变化明显的阶地住宅，反转浏览器启动和首对绘制顺序，各补测 12 对和 12 帧 Classic，共 252 次同步读回。两批结果独立保留。

| 场景 | R68 完整档 | R69 完整档 | 变化 | 更快次数 |
|---|---:|---:|---:|---:|
| C 密林 | 1987.1 | 1973.1 | -0.7% | 8/12 |
| D 海岸 | 967.3 | 976.1 | +0.9% | 4/12 |
| E 阶地住宅 | 1408.1 | 1394.8 | -0.9% | 7/12 |
| F 大型街区 | 1985.6 | 1975.6 | -0.5% | 5/12 |
| G 果园步道 | 1429.9 | 1455.8 | +1.8% | 8/12 |
| J 花市广场 | 1464.3 | 1407.7 | -3.9% | 8/12 |
| K 溪谷栈桥 | 1419.7 | 1462.6 | +3.0% | 6/12 |

两批中位耗时都上升的场景有海岸、果园步道、溪谷栈桥。单次小幅改善不能证明长期提速，整体性能目标仍待验证。

## 如何复查

56 个测试文件 340 项通过。类型检查、变动文件 lint、生产构建、20 个镜头和 4 档切换检查通过。生产包 851 个文件，SHA-256 为 `c903ca9a3d772f721efc5b74488df0b226d18530a52cdb317d51d1bc966cc420`。

从仓库根目录执行。将存档及历史数据解压在 artifacts 下。历史原图、录屏和玩家参考图按 [R68](review-68.md) 的目录保留。使用三个独立工作树，以 R68 的 `307b7ece`、R69 的 `08adec30` 和 R51 的 `e2a582f6` 分别运行 5173、5209 和 5211 端口的开发服务。下例中 base、next、original 为这三个工作树绝对路径。采集脚本取自本轮合入后的分支。

```sh
s="$PWD/scripts/rendering"
v="$PWD/artifacts/visual-regression"
d="$PWD/artifacts/catalog-audit"
export SCENES="$PWD/artifacts/twelve" WIDTH=1280 HEIGHT=720 QUALITY=full WARM_SMALL=1 SAMPLES=1 START_POSED=1
export EDITOR_URL=http://127.0.0.1:5209 PREVIOUS_URL=http://127.0.0.1:5173 REVIEW_ROOT="$v"
(cd "$next" && node "$s/audit-saves.mjs" "$d" &&
 MODES=classic,hq CHECK_INLAND=1 CHECK_FADE=1 CHECK_LOD=1 CHECK_ROADS=1 STRICT_CATALOG=1 MOVIE_VIEW=medium VIDEO_SECONDS=2 VIDEO_FPS=4 SWEEP=8 node "$s/capture.mjs" "$v/audit69" EDLGCFJAKBHI audit &&
 node "$s/audit-tree-geometry.mjs" --captures="$v/audit69" >"$d/tree-geometry-R69.json")
LIGHT=1 EDITOR_URL="$PREVIOUS_URL" node "$s/audit-banks.mjs" >"$d/light-R68.json"
LIGHT=1 REFERENCE="$d/light-R68.json" node "$s/audit-banks.mjs" >"$d/light-R69.json"
node "$s/audit-banks.mjs" >"$d/banks-R69.json"
node "$s/audit-ground.mjs" >"$d/dry-land-R69.json"
COAST_PROBE=1 node "$s/audit-ground.mjs" >"$d/seam-R69.json"
node "$s/audit-caustics.mjs" >"$d/water-R69.json"
for n in 51 69; do
  (if test "$n" = 51; then cd "$original" && export EDITOR_URL=http://127.0.0.1:5211; else cd "$next"; fi
   CHECK_COVERAGE=1 MODES=classic node "$s/capture.mjs" "$v/audit$n-coverage" K medium
   CHECK_COVERAGE=1 MODES=classic,hq node "$s/capture.mjs" "$v/audit$n-warm-coverage" AK medium)
done
(cd "$next" && CHECK_ORDER=1 CHECK_COVERAGE=1 MODES=classic,hq node "$s/capture.mjs" "$v/audit69-order-coverage" AK medium)
node "$s/audit-coverage-pairs.mjs" 69
(cd "$next" && CHECK_ROADS=1 PAIRS=8 node "$s/audit-pairs.mjs" 69 "$base" CEDLFGKJIAHB &&
 REVERSE_CLIENTS=1 PAIRS=12 node "$s/audit-pairs.mjs" 69 "$base" JKGFDEC)
for job in programs board details falls report index; do node "$s/audit-$job.mjs" 69; done
node "$s/check-audit-index.mjs" 69
node "$s/pack-audits.mjs" 69
sha256sum -c --quiet artifacts/PetitMaker-R58-R69-data.sha256
```
