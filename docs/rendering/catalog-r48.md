# R48 海滨花街的果盘、檐口与溪谷桥面

## 图鉴与建造边界

本次访问[星布谷地工具站](https://xbgd.gamefun66.com/)时，页面标题为「星布谷地·菜肴图鉴」。家具与桥梁的占格、负荷改查 BWIKI 词条，和项目目录逐一核对。

| 词条与页面版本 | 图鉴信息 | 本轮处理 |
|---|---|---|
| [美食展台 34451](https://wiki.biligame.com/xbgd/index.php?title=美食展台&oldid=34451) | 2×1，负荷 150，绿棕，布艺和木制 | 保持[展台](../../src/config/catalog/furniture/furniture-food-stall.json)的底座与布篷，更换前排左右两种水果。 |
| [星空街展台 32344](https://wiki.biligame.com/xbgd/index.php?title=星空街展台&oldid=32344) | 2×1，负荷 250，白蓝，布艺和木制 | [星空街展台](../../src/config/catalog/furniture/furniture-bazaar-stall.json)与美食展台共用台面反光，保留原有夜景亮度。 |
| [庭院浅木桥 31757](https://wiki.biligame.com/xbgd/index.php?title=庭院浅木桥&oldid=31757) | 2×4，负荷 100 | [编辑器](../../src/config/catalog/bridge/bridge-light-wood.json)支持 2 格宽、3 至 6 格跨度。K 使用 6 格，木纹跟随桥面实际长度。 |

两款展台占格和负荷均与编辑器相符。编辑器的主色标签分别为棕色、绿色与蓝色，和图鉴略有出入，本轮保留项目的颜色配置。果品、檐口和钉头的具体造型由本轮设计，未提取图鉴图片、游戏模型或贴图。

## 新候选与替换成本

读取 Poly Haven 的 1k glTF 及对应二进制缓冲，按各网格三角形索引数除以三计数。四件均适用 [Poly Haven CC0 许可](https://polyhaven.com/license)。作者取自[模型目录](https://api.polyhaven.com/assets?t=models)。

| 模型 | 作者 | 原三角形 | 实测后判断 |
|---|---|---:|---|
| [Food Pomegranate 01](https://polyhaven.com/a/food_pomegranate_01) | Oliver Harries | 8,142 | 截取宽肩和收颈，前排左侧，简化至 81 面。 |
| [Food Lime 01](https://polyhaven.com/a/food_lime_01) | Oliver Harries | 8,100 | 截取窄底和长果身，前排右侧，简化至 81 面。 |
| [Food Lychee 01](https://polyhaven.com/a/food_lychee_01) | Oliver Harries | 6,783 | 粗糙表皮是主要特征，在当前果盘尺寸下旋转体难以保留，暂缓。 |
| [Food Pears Asian 01](https://polyhaven.com/a/food_pears_asian_01) | Amal Kumar | 12,572 | 五个网格分别为 2,668、2,540、2,348、2,412、2,604 面。最轻一个仍超过原单果预算 28 倍，圆肩也与已有苹果相似，暂缓。 |

[展台实现](../../src/view/map3d/assets/market.ts)按局部 Y 切片，对与三角形边相交的所有点，求相对 Y 轴的最大半径。复测可沿用 [R46 脚本](catalog-r46.md#宝瓶剖面复核)，将输入文件名和高度列表换为下表对应值。两件均使用第一个网格的第一个图元，位置为三维浮点，索引为无符号短整数。表内单位为毫米。

| 物件 | 切片高度 | 实测外半径 | 人工封顶点（高度，半径） |
|---|---|---|---|
| 石榴 | 2、28、54、90、109 | 22.37、55.30、61.77、47.26、13.44 | 115，0 |
| 青柠 | 1、8、39、66、74 | 5.04、20.83、33.14、21.40、11.50 | 76，0 |

按各自的高度和最大直径归一化，底面埋进托盘。四段侧壁与顶盖绕轴旋转九等分，每颗共 9 × (4 × 2 + 1) = 81 面。前排中间沿用苹果。与 R47 相比，果盘三角形数量、材质批次和运行时下载量均未增加。此处仅采用截面数据，未随包分发原始网格或贴图。

| 输入文件 | SHA-256 |
|---|---|
| [food_pomegranate_01_1k.gltf](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/food_pomegranate_01/food_pomegranate_01_1k.gltf) | `75e8bac9feda588189245fe8d145313fe382ee11766101d4b97f1c63476d6698` |
| [food_pomegranate_01.bin](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/food_pomegranate_01/food_pomegranate_01.bin) | `29df7ac780b968c82958f881dba50837811c6d0b428db5099ba3f418969a1951` |
| [food_lime_01_1k.gltf](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/food_lime_01/food_lime_01_1k.gltf) | `a3287904a7b56acb806c00803b9c8e0b71163649e2c87a5db3d18ac23c68e3ce` |
| [food_lime_01.bin](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/food_lime_01/food_lime_01.bin) | `a504f452f8f94c3017e46e03851c4941efed4f5f4020afa3945fdf824d47aa8a` |

## 轮廓与材质

[小屋檐口](../../src/view/map3d/assets/district-roofs.ts)保持每片 30 面的封闭拓扑。松木屋以高脊长尖和较冷的下层叶瓦形成轮廓。桃花屋两侧檐口使用双瓣缺口，保留扇窗上方的中央覆叶。保留原模型最高点和落地面。

[桥面着色](../../src/view/map3d/assets/finish.ts)按位置识别 14 块横板的顶面，分别改变木纹疏密、树节位置和色温。两端坡面局部法线的 Y 分量低至约 0.438，选取阈值设为 0.4。远处按像素覆盖率淡出钉头和树节深色中心。实心桥和淡出桥均使用该逻辑。实心桥会单独编译一个着色器变体，保留原有贴图采样次数。面数持平不能保证帧时持平，完整档需另行实测。
