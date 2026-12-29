# R50 花街展台与码头坡脚

## 图鉴和新候选

本轮复查 [BWIKI 美食展台，第 34451 版](https://wiki.biligame.com/xbgd/index.php?title=美食展台&oldid=34451)。占地 2×1、负荷 150，与[项目目录](../../src/config/catalog/furniture/furniture-food-stall.json)一致。图鉴列出绿色与棕色、布艺与木制。保留原有篷布和木架，果盘细节为本轮设计。未从图鉴提取游戏模型、图片或贴图。

读取 [Poly Haven 模型目录](https://api.polyhaven.com/assets?t=models)和三份 1k glTF 的网格缓冲。三件作品均由 Oliver Harries 制作，适用 [CC0 许可](https://polyhaven.com/license)。原始面数按索引数除以三计算。

| 候选 | 原模型三角形 | 实测与取舍 |
|---|---:|---|
| [Food Kiwi 01](https://polyhaven.com/a/food_kiwi_01) | 7,748 | 高约 90 mm，最大横向宽度约 70 mm。取三道截面制作后排左侧较矮、宽肩的棕色果实。 |
| [Food Avocado 01](https://polyhaven.com/a/food_avocado_01) | 7,743 | 高约 143 mm，在 53 mm 处半径为 50.29 mm，到 124 mm 处缩至 30.24 mm。将收窄的绿色果颈露出前排，作为最高点。 |
| [Food Ginger 01](https://polyhaven.com/a/food_ginger_01) | 7,205 | 高约 575 mm，X 向约 240 mm，局部中心偏轴。绕单轴简化会丢失侧枝轮廓，暂缓。 |

## 后排果盘的复测和成本

沿用 [R46 水平截面脚本](catalog-r46.md#宝瓶剖面复核)的三角边交点法。两件模型均取第一个网格的第一个图元，局部 Y 向上，索引为无符号短整数。把输入文件名和切片高度替换为对应值。每个高度取交点到 Y 轴的最大距离。封顶点是简化模型的人工作图值。单位均为毫米。

| 模型 | 切片高度 | 对应半径 | 封顶点（高度，半径） |
|---|---|---|---|
| 猕猴桃 | 2、38、75 | 13.88、35.61、28.51 | 90，0 |
| 牛油果 | 2、53、124 | 16.78、50.29、30.24 | 144，0 |

| 输入 | SHA-256 |
|---|---|
| [food_kiwi_01_1k.gltf](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/food_kiwi_01/food_kiwi_01_1k.gltf) | `ba01ebeacdcb034501dc1743fd7278ee4c2dfd3e1860dcd192953fce6ff50b97` |
| [food_kiwi_01.bin](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/food_kiwi_01/food_kiwi_01.bin) | `2349d262bb9207f4316d74f3ef69999db99c6c6be67a5818a1104ade6ef6a1d4` |
| [food_avocado_01_1k.gltf](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/food_avocado_01/food_avocado_01_1k.gltf) | `cce51afb7dcdc6c19371806993e2c1096788a10accf453fda1198875e59f7846` |
| [food_avocado_01.bin](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/food_avocado_01/food_avocado_01.bin) | `72503b157d307643cc7dc05102d9a8921a091de512c8c42c5a7a1716f99e113f` |

[展台模型](../../src/view/map3d/assets/market.ts)将三个后排果实按七等分旋转，各 35 面，比原先合计增加 15 面。牛油果添一片 8 面的叶子。壶口暗面由 36 面短圆柱改为 7 面九边形，合计减少 6 面。牛油果往旁边移动 0.04 格后，[测试](../../src/__tests__/view/map3d/market.test.ts)验证后排果实外接圆均不交叠，且与前排之间留有间隙。仅引入尺寸数据，原始网格和贴图无需打包或运行时加载。

## 坡脚与巴士

[坡脚](../../src/view/map3d/assets/pier.ts)最后一块踏板加装横向青铜压条，与两侧的钉头一起沿原坡面倾斜。将 14 颗封闭圆柱钉改为 16 颗底部埋入木板的六角钉，每颗由 24 面降至 16 面。压条增加 10 面。与 R49 相比，近档 6,786 → 6,716 面，中档 5,490 → 5,420 面。[测试](../../src/__tests__/view/map3d/coast-detail.test.ts)检查两枚新增钉头露出坡面，压条留在最后半格内，坡脚不延伸到原有选择边界以外。

[车站材质](../../src/view/map3d/assets/station-bus.ts)在末端木板和侧边表现积沙，在木台补上轮胎接触阴影。车窗、车门、轮拱和车灯沿用现有车体坐标。未修改雾、沙滩材质或建造规则。着色成本仍需结合实际帧时判断。
