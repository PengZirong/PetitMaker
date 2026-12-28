# 图鉴与可替换模型

## 选源

[星布谷地工具站](https://xbgd.gamefun66.com/) 的[家具图鉴](https://xbgd.gamefun66.com/#/pagesTools/furniture/list)与[植物图鉴](https://xbgd.gamefun66.com/#/pagesTools/plants/list)适合按分类找名称。本轮只确认公开页面的导航与功能介绍，未核实站内每项数据。

[BWIKI 家具](https://wiki.biligame.com/xbgd/家具)和[植物](https://wiki.biligame.com/xbgd/植物)有可直接引用的中文单件页，适合查版本、占地、材质和变体。下表十项均有独立页面。编辑器的放置、尺寸和负荷仍由仓库目录决定，外部页面只作交叉核对。

| 条目 | 可核对的特征 | 渲染评审用途 |
|---|---|---|
| [公园长凳](https://wiki.biligame.com/xbgd/公园长凳) | 2×1，木制、金属，棕黑，负荷 100 | 看板缝、铁脚空隙和两端的落地位置 |
| [向日葵躺椅](https://wiki.biligame.com/xbgd/向日葵躺椅) | 1×2，白黄棕，布与木 | 软垫、印花、木架分材质 |
| [绿色街心遮阳伞](https://wiki.biligame.com/xbgd/绿色街心遮阳伞) | 1×1，布艺、木制 | 伞面展开宽度与占地分开评估 |
| [石园青苔石](https://wiki.biligame.com/xbgd/石园青苔石) | 1×1，灰色、石制、藤草 | 石脚入砂、苔面与岩体明度差 |
| [简木板桥](https://wiki.biligame.com/xbgd/简木板桥) | 1×4，负荷 150 | 核对基本桥节，实际跨距随编辑器变化 |
| [街巷铁艺路灯](https://wiki.biligame.com/xbgd/街巷铁艺路灯) | 1×1，玻璃、金属，可染色 | 暗框、灯罩和投影 |
| [庭院碎石路](https://wiki.biligame.com/xbgd/庭院碎石路) | 石块与青草点缀 | 区分装饰草与穿过连续铺面的接缝 |
| [禾夏花树](https://wiki.biligame.com/xbgd/禾夏花树) | 粉色桃花 | 花与叶比例 |
| [银杏树](https://wiki.biligame.com/xbgd/银杏树) | 随季节变色 | 分季节比较冠色 |
| [芒果树](https://wiki.biligame.com/xbgd/芒果树) | 结果阶段 | 果实轮廓和叶下着色 |

英文 [Petit Planet Wiki](https://petitplanet.wiki/Furniture) 的 [Park Bench](https://petitplanet.wiki/Park_Bench)、[Stone Garden Mossy Rock](https://petitplanet.wiki/Stone_Garden_Mossy_Rock)、[Sunflower Lounger](https://petitplanet.wiki/Sunflower_Lounger) 均标注 512×512 原图，可补充单视角细节。Park Bench 页有 Beta Content 提示。中文公园长凳页 oldid 32260 的图标原图为 256×256。单角度图标无法验证背面、比例透视或游戏光照。没有从这些站点导入图像、网格或运行时依赖。

## 3D 试装记录

几何来自 [Poly Haven CC0](https://polyhaven.com/license)。Blender 4.3.2 焊接网格、去纹理并重新配顶点色，单材质导出。渲染时按原目录包围盒适配，保持原实例变换与拾取。无匹配文件、远距离或解码失败时沿用程序模型。详情见[来源与文件说明](../../src/view/map3d/assets/library/README.md)。

| 候选 | 试验结果 |
|---|---|
| [Rock Moss Set 01](https://polyhaven.com/a/rock_moss_set_01) | 第四个网格由 10,589 面简化至 339 三角形。R23 海岸启用。R24 增加朝向与尺度变化，石脚下沉，投影使用相同变换。R25 换为第三和第二块石头，合计 388 个三角形。近景暴露破面，R27 先用体素重建闭合石壳，再简化为 344 个三角形和 176 个顶点。单文件 9,532 字节。 |
| [Painted Wooden Bench](https://polyhaven.com/a/painted_wooden_bench) | 630 三角形。R23 庭院和海岸近看座面呈厚槽状，R24 从打包目录移出。试件保留于 scripts/rendering/trials。 |
| [Fern 02](https://polyhaven.com/a/fern_02) | 叶片依赖透明纹理，难以沿用单层顶点色和现有风场。暂不采用。 |
| [Rock 07](https://polyhaven.com/a/rock_07) | 原几何约 1.48 万面，本轮优先试装带苔石组。 |

每轮保留启用的模型键、对应视角、相机矩阵和程序回退的截图。查看 [四景复评](four-scene-review.md) 中的 R23 至 R27。图鉴不单独计分。
