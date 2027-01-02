# R46 亭顶宝瓶与小屋窗棂

## 图鉴和编辑器边界

[星布谷地工具站](https://xbgd.gamefun66.com/)本轮返回的页面标题是「星布谷地·菜肴图鉴」。[BWIKI 月照鹤栖梅花亭第 31767 版](https://wiki.biligame.com/xbgd/index.php?title=月照鹤栖梅花亭&oldid=31767)列出占格 4×4、负荷 225，颜色黑、灰、红，材质石制和木制。前两项与[编辑器目录](../../src/config/catalog/outdoor/decoration-moonlit-crane-plum-pavilion.json)相符。沿用现有屋脊高度、金色木饰和石基，外部模型仅用作旋转体剖面。图鉴没有确认饰件的具体造型。

桃穗侠舍、竹果丰年、星泊港湾和松间四时小屋的带角色名与不带角色名条目均返回 HTTP 404。小屋的尺寸、横窗位置及主题颜色采用仓库目录。保留 Classic、碰撞范围、拾取面和朝向。没有加载游戏图片或游戏模型。

## 四件新候选的几何实测

下载 Poly Haven 的 1k glTF 和对应二进制缓冲，逐网格累加三角索引数除以三。下表各模型适用 [Poly Haven CC0 许可](https://polyhaven.com/license)。

| 资产 | 作者 | 三角形 | 适配判断 |
|---|---|---:|---|
| [Brass Vase 03](https://polyhaven.com/a/brass_vase_03) | Rico Cilliers | 2,616 | 采用九个水平截面的外半径。给亭顶制作六棱闭合宝瓶和尖帽。 |
| [Brass Candleholders](https://polyhaven.com/a/brass_candleholders) | Tina | 41,936 | 三件的面数分别为 32,160、7,404、2,372。即使最小一件也远超亭顶饰件的 128 面预算。 |
| [Wooden Lantern 01](https://polyhaven.com/a/wooden_lantern_01) | James Ray Cock | 8,321 | 框架、灯体和吊环适合近看，整件超过现有细节亭的面数，不直接挂到各个檐角。 |
| [Brass Diya Lantern](https://polyhaven.com/a/brass_diya_lantern) | Bhargav Kubal | 12,742 | 开口器皿与螺旋件无法自然封住屋脊汇合处，未采用。 |

[亭顶实现](../../src/view/map3d/assets/district-roofs.ts)将截面高度从 2–200 毫米映射到原饰件高度的 0–82%，以原饰件宽度限制最大直径。最上方 18% 封成尖帽。六棱朝向对齐屋脊，两个凹槽共用较深的赭色。包括底盖在内共 108 个三角形，原饰件为 128 个。六片屋坡按方位错开瓦色。运行时无额外纹理和网络请求。

[小屋实现](../../src/view/map3d/assets/district.ts)针对六种小屋，将每扇窗下四道横向窗台的倒角从每道 44 面精简至 28 面，以 16 面制作菱形窗棂。侧窗和背窗各一套，每栋合计省 96 面。松间四时保留异形窗。另按门框主题选择铺砖顺序、转折叶尖和明度。在房屋着色器中用实例位置改变木色冷暖，机位与绘制顺序不参与取值。几何节省不能直接换算成帧时。

## 宝瓶剖面复核

| 文件 | SHA-256 |
|---|---|
| [brass_vase_03_1k.gltf](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/brass_vase_03/brass_vase_03_1k.gltf) | `b65379454ee1c8a608e757b513dc72013cfc5b4156deaf33a46e4f58338b5e8c` |
| [brass_vase_03.bin](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/brass_vase_03/brass_vase_03.bin) | `55332659811893d1903cbff6aebee7ea4b2824d330171bd9cb20f80f305c4aeb` |

将两个文件保存到同一目录。该版本的局部 Y 轴竖直，POSITION 为三维浮点，索引为无符号短整数。以下脚本求水平面与各三角形边的交点，输出毫米高度、最大半径。

```python
import json
import math
import struct

g = json.load(open('brass_vase_03_1k.gltf'))
buf = open('brass_vase_03.bin', 'rb').read()
primitive = g['meshes'][0]['primitives'][0]

def values(accessor, fmt):
    a = g['accessors'][accessor]
    view = g['bufferViews'][a['bufferView']]
    start = view.get('byteOffset', 0) + a.get('byteOffset', 0)
    stride = view.get('byteStride', struct.calcsize(fmt))
    return [struct.unpack_from('<' + fmt, buf, start + i * stride) for i in range(a['count'])]

points = values(primitive['attributes']['POSITION'], 'fff')
indices = [v[0] for v in values(primitive['indices'], 'H')]
for height in [2, 10, 25, 45, 65, 125, 150, 175, 200]:
    h = height / 1000
    radii = []
    for i, a in enumerate(indices):
        x, y, z = points[a]
        u, v, w = points[indices[i - 2 if i % 3 == 2 else i + 1]]
        if y <= h < v or v <= h < y:
            f = (h - y) / (v - y)
            radii.append(1000 * math.hypot(x + f * (u - x), z + f * (w - z)))
    print(height, round(max(radii), 2))
```
