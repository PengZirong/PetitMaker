# R43 花市广场的摊位和陶器

## 图鉴核对

[星布谷地工具站](https://xbgd.gamefun66.com/)本轮返回的网页标题是「星布谷地·菜肴图鉴」，首屏静态 HTML 没有家具条目。[BWIKI 露芽星大盆栽](https://wiki.biligame.com/xbgd/index.php?title=露芽星大盆栽&oldid=31814)用 R41 存档复核。两种展台的在线条目本轮返回 HTTP 567，所以展台占格、负荷和桌面高度采用仓库自己的目录。仅按元数据和玩家参考图 P15、P16 比较棚檐弧线、货品量感及遮光。没有导入图鉴贴图和游戏模型。

| 目录项 | 占格 | 负荷 | 细节模型 |
|---|---|---:|---|
| [美食展台](../../src/config/catalog/furniture/furniture-food-stall.json) | 2×1 | 150 | 原桌面高 0.83。前排果实带叶，侧边摆一只收肩陶瓶。加深半圆棚檐，保留双色条纹和灯串。 |
| [星空街展台](../../src/config/catalog/furniture/furniture-bazaar-stall.json) | 2×1 | 250 | 原桌面高 0.83。八片棚布从前檐搭到横梁，台面使用两组带系带和蝴蝶结的礼盒。 |
| [露芽星大盆栽](../../src/config/catalog/outdoor/decoration-sprouting-star-large-planter.json) | 1×1 | 500 | 图鉴列玻璃、石制、藤草。沿用 R41 盆体和藤叶，给门片加金属窗圈、分格和玻璃反光。 |

三种实例共用一套着色程序。按摆放位置选取染色，移动视角和实例排序不会使配色跳变。保留原拾取面和 Classic 模型。展示货品与 R42 一样是预览装饰，如果在桌面手动叠放其他物品，两者仍可能重叠。

## 资产筛选与实测

从 Poly Haven 下载四个 1k glTF 和各自的几何缓冲。模型采用 [CC0](https://polyhaven.com/license)。用 glTF 的 POSITION 及索引计算实际三角形和截面。运行时只使用下列低面数剖面参数，无外部加载。

| 资产 | 作者 | 原三角形 | 处理 |
|---|---|---:|---|
| [Food Apple 01](https://polyhaven.com/a/food_apple_01) | Oliver Harries | 7,012 | 前排三枚各用六瓣旋转体 54 面，另加一叶。 |
| [Ceramic Vase 02](https://polyhaven.com/a/ceramic_vase_02) | James Ray Cock | 11,128 | 瓶身使用九瓣旋转体 90 面，瓶口两圈另绘。 |
| [Ceramic Vase 01](https://polyhaven.com/a/ceramic_vase_01) | James Ray Cock | 10,296 | 高约 400 mm，瓶颈半径约 26 mm，缩到同一展台高度后瓶颈过细，未采用。 |
| [Jug 01](https://polyhaven.com/a/jug_01) | Kuutti Siitonen | 5,770 | 左右跨度约 275 mm，前后约 168 mm，侧把无法用同心旋转截面保留，未采用。 |

以毫米计，沿三角形边线性插值求水平截面交点，计算各点到局部 Y 轴的距离。苹果取中位数，瓶身取最大值以保留外壁。每对数值依次是高度和半径，首尾高度、最大直径分别按本地物件尺寸缩放。

- 苹果取 (2,14.47)、(16,40.90)、(39,48.40)、(69,35.34)、(78,17.72)，另加凹顶中心 (74,0)。
- 陶瓶取 (2,79.26)、(48,93.54)、(188,108.99)、(236,94.97)、(275,68.23)、(307,79.07)。

### 采用资产的 SHA-256

| 文件 | 哈希 |
|---|---|
| [food_apple_01_1k.gltf](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/food_apple_01/food_apple_01_1k.gltf) | `6a7dc1cda1271c8b08e36e2b9fd44371b7149cca6262c71bc36d971cdac4325f` |
| [food_apple_01.bin](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/food_apple_01/food_apple_01.bin) | `f14ff9647fdd9f5a59ef325f94154e91f1f14cc2563cd3fb572c4fe9ce5756ca` |
| [ceramic_vase_02_1k.gltf](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/ceramic_vase_02/ceramic_vase_02_1k.gltf) | `1bda047833b68c2c1b190ee53a55b1aa42d30748c84739909b6ca65b2f2d76c9` |
| [ceramic_vase_02.bin](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/ceramic_vase_02/ceramic_vase_02.bin) | `b8e13a9fc140b563526afd11bb233d3a838f03abc779824504d89186dfaacd3a` |
