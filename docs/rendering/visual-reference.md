# 星布谷地公开画面与测量

## 玩家实拍补充

公开宣传素材缺少足够清晰的日间桥面、河床和台地侧墙近景。后续使用六张公开问题附件逐项核对，见[来源、图像摘要和适用范围](review-rounds.md)。P1 的桥轴与岸线用于估计镜头，P2 用于判断表土与岩层，P3 用于观察水下明暗，P4 和 P5 用于比较海岸与折角，P6 用于查看花树。单张参考的曝光、设备、季节和压缩情况不统一，未直接将不同构图做像素相似度评分。链接仅供比对，未将参考像素写入模型、贴图或渲染输出。

## 证据范围

[HoYoverse 国际官网](https://planet.hoyoverse.com/en-us/)的 [1.0 英文页面资源清单](https://fastcdn.hoyoverse.com/mi18n/hyg_global/m20261011hy1hq1ups0/m20261011hy1hq1ups0-en-us.json)中，`sqsh-img1` 至 `sqsh-img5` 对应下表的五张图。在 [Google Play](https://play.google.com/store/apps/details?id=com.HoYoverse.Planet&hl=en) 和 [Epic 商店](https://store.epicgames.com/en-US/p/petit-planet-5f821d)可交叉检查相同构图。相同素材在多个渠道发布只算一次证据。仅保留公开链接和测量结果，所有游戏画面归相应权利人所有。

| 来源 | 画面与用途 | 可信边界 |
|---|---|---|
| [R2 建造庭院](https://fastcdn.hoyoverse.com/mi18n/hyg_global/m20261011hy1hq1ups0/upload/247516d774ea8bddfc70cb9027a7c8f5_2830604330223580773.png) | 开发参照。石路、双层瀑布、树、房屋、编辑 UI 同框。用于 A、B、E | 含 UI 的 1.0 官网宣传合成图。可以估计投影和颜色，无法确认底图版本、裁切或调色 |
| [R1 夜间水面](https://fastcdn.hoyoverse.com/mi18n/hyg_global/m20261011hy1hq1ups0/upload/e1c0aa7da80ec2f581fea3c7d503ccbe_2906701325899259492.png) | 验证参照。暗蓝远岸、前景亮点和水面倒影形成分层 | 特殊场景，亮度不能直接套用普通河流 |
| [R3 夜间林地](https://fastcdn.hoyoverse.com/mi18n/hyg_global/m20261011hy1hq1ups0/upload/8158559f032a0c59c48d97eb438d464c_8462161293984876630.png) | 验证参照。低机位下，前景树冠很暗，远树蓝绿且轮廓仍清楚 | 宣传构图，无法确认曝光和镜头 |
| [R4 农田近景](https://fastcdn.hoyoverse.com/mi18n/hyg_global/m20261011hy1hq1ups0/upload/0f46fc39848e8faf5fe2f67e9bcdc189_7323407771433723901.png) | 验证参照。看右侧围栏厚度、土路边缘短草和叶面暗部 | 近景特写，无法据此确定标准作物尺寸 |
| [R5 舞台](https://fastcdn.hoyoverse.com/mi18n/hyg_global/m20261011hy1hq1ups0/upload/06843870ec819b335dcd7d7dd04f662b_261732728143275915.png) | 室内彩色舞台灯 | 排除出室外标定 |
| [R6 冬景](https://cdn1.epicgames.com/spt-assets/ae150f8b84cc44e392fa96dcbf498a3d/petit-planet-1lm6l.jpg) | 冷青远景、青色水面和暖色点缀 | 宣传美术，仅供配色，无法判定渲染方式 |

[官方频道](https://www.youtube.com/@PetitPlanetGame)和[官网主视频](https://www.youtube.com/watch?v=X1G9_KfCdEI)是动态资料入口，本次未取得可逐帧核实的无剪辑实机录像。中文版[米哈游主页](https://planet.mihoyo.com/home)曾返回「宜居测试」招募标题，测试期信息单列。没有证据可确认上述图来自未经处理的正式客户端、实时或预渲染，也未验证黄昏、降雪过程和特殊地平线形变。禁止用这些图替代编辑器运行截图。

## R2 的相机拟合

原图为 1920 × 1080，SHA-256 为 `17f9e3a7dbced51b13bbfda8afb63621dbcb88595c79ed6699a92f6f1fd1b024`。按画面左上为原点手选 13 条线段，两组水平正交方向取自道路、门阶和屋脊，竖直组取自灯柱与门柱。假设方形像素、光心居中、无滚转和镜头畸变。以下脚本只需要 NumPy 和 SciPy，无须下载图片。

```python
import numpy as np
from scipy.optimize import least_squares

groups = [
    [[604,468,1026,720],[359,314,530,424],[1197,624,1316,681],[1179,642,1292,696]],
    [[1026,720,1186,634],[1393,282,1625,198],[256,337,359,314],[530,424,605,405]],
    [[1030,620,1030,685],[1518,591,1491,733],[1249,483,1235,613],
     [547,346,554,395],[669,403,673,466]],
]

def residual(params):
    vfov, pitch, yaw = np.deg2rad(params)
    f = 540 / np.tan(vfov / 2)
    h = 540 - f * np.tan(pitch)
    points = [[960 - f * np.tan(yaw) / np.cos(pitch), h],
              [960 + f / np.tan(yaw) / np.cos(pitch), h],
              [960, 540 + f / np.tan(pitch)]]
    errors = []
    for lines, point in zip(groups, points):
        a, b = np.hsplit(np.asarray(lines), 2)
        d = point - (a + b) / 2
        errors.extend(((a-b)[:,0] * d[:,1] - (a-b)[:,1] * d[:,0])
                      / np.linalg.norm(d, axis=1))
    return np.asarray(errors)

fit = least_squares(residual, [45, 30, 40], loss="soft_l1", f_scale=2)
print(fit.x, np.sqrt(np.mean(fit.fun**2)))
```

估计垂直视场角 **40.34°**、向下俯角 **27.31°**、相对水平轴偏转 **42.25°**，轴的正负和顺序需按地图选定。逐一去掉一条线重算，视场角约 39.9° 到 41.3°。线段沿预测方向法线的长度分量 RMS 为 **2.33 px**，最大约 7 px，位于左上道路。这只测量线方向一致性，未测得三维点重投影误差。道路不完全笔直，宣传图可能有裁切。没有已知格长，无法唯一解出距离和高度。参数可用于庭院试拍，保留编辑器的默认镜头与[正方形标定](../high-quality-preview.zh-CN.md)。

## R2 的局部颜色

左上角起算，矩形格式为 x、y、宽、高。取 RGB 各通道中位数并向下取整，假设为显示端 sRGB。下表包含材质、光照和调色的共同影响。

| 区域 | 采样矩形 | 中位色 |
|---|---|---|
| 左上草顶 / 草边 | 295,200,65,17 / 295,222,65,7 | `#bfd181` / `#95aa61` |
| 左上岩壁上 / 下 | 295,240,65,15 / 295,275,65,16 | `#f4d181` / `#dfa859` |
| 右上瀑布 / 落点 | 1280,108,100,38 / 1248,177,44,6 | `#265a44` / `#deeede` |
| 右侧河面 | 1815,510,60,73 | `#45a57b` |
| 瓦面 / 石路 | 1520,374,57,50 / 463,451,50,26 | `#e8c658` / `#d3ac7b` |
| 中央地面受光 / 树荫 | 890,447,20,20 / 944,447,20,20 | `#f2c461` / `#a47743` |

将最后一行的两个中位色按 sRGB 逆传递函数转入线性空间，按 0.2126、0.7152、0.0722 加权，得到 0.592 与 0.215，树荫相对亮度约为受光面的 **36%**。这里只比较相邻同材质色块，不能反推出真实光源强度。场景变化和压缩也会影响结果。

## 四景实机对照

[四景复评](four-scene-review.md)保留公开问题、图片链接、版本局限与拍摄角度依据。对照板固定为 P1 木桥、P7 门前石阶、P8 林路、P11 浅海。P7 仅露出入口，整体房屋用本页 R2 校核，栈桥另查 P12。参考与存档的地图、角色和界面不同，无法做逐像素配准。编辑器内的四个镜头是构图选择，不能据此推断游戏内真实格长。实际地图和每帧镜头精确一致的要求仅适用于各轮 PetitMaker 之间。所有实机材料只用于观察，未嵌入编辑器。

## 图鉴核对

[图鉴与资产清单](catalog-sources.md)分开记录中文占地、材料、英文图标和可再发布网格的来源。只按可见特征使用图标，遮挡区域和单一方向无法推断的几何由本地美术实现。玩家附件与编辑器不是同一存档。固定机位只约束编辑器各版本，图鉴不会为视觉分额外加分。

## 营地与花市

营地取 P8 的林缘与路影、P18 的树根和 P17 的低岸作参照。花市取 P15 的台面与檐口、P7 的花砖与投影、P6 的花树局部。缺少同布局的完整实机照片。对比图按相似题材排在同一行，两次编辑器实拍才使用相同机位。详细可见项见[评审记录](outing-review.md)。
