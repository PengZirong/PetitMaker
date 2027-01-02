# 街区模型试装与来源

R33 的新外部几何取自 Poly Haven 一盏铸铁路灯的杆身。灯罩沿用目录六角轮廓，小屋和亭台直接细化仓库已有几何。外部图鉴仅用于目视核对，运行时不请求第三方网站。

## 先核对存档与图鉴

- [街巷铁艺路灯，BWIKI 第 31725 版](https://wiki.biligame.com/xbgd/index.php?title=街巷铁艺路灯&oldid=31725)列出尺寸 1×1、负荷 100、材质玻璃和金属、可染色。存档 E 有 8 盏，F 有 107 盏。物品名称、负荷、占地和拾取仍由原编辑器决定。
- E 有 8 栋不同的小屋，H 复用松间四时和桃树主题的两栋，F 共有 11 种小屋。仓库目录里的拱窗、门把和屋顶剪影因主题而异，故沿各自的门框生成窄边、柱脚和三排石板。图鉴给出的正面不能确定背窗。[P15](https://github.com/architect9331/MaaPetit/issues/852)只用于核对窗洞进深与窗台明暗。
- F 在 (44, 40.5) 的物体为[月照鹤栖梅花亭](../../src/config/catalog/outdoor/decoration-moonlit-crane-plum-pavilion.json)，占地 4×4。沿原本的六根柱子定位柱头、铜箍和梁底。木亭实机参考 [P16](https://github.com/architect9331/MaaPetit/issues/1281)仅能佐证木柱、屋檐和投影的层次，不能确认这座亭子的配色与全部构造。

## 已采用的杆身剖面

[Street Lamp 01](https://polyhaven.com/a/street_lamp_01)，作者 Josh Dean，按 [Poly Haven 的 CC0 许可](https://polyhaven.com/license)改编。实际下载的 [glTF](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/street_lamp_01/street_lamp_01_1k.gltf) 指向[顶点缓冲](https://dl.polyhaven.org/file/ph-assets/Models/gltf/8k/street_lamp_01/street_lamp_01.bin)。文件的 SHA-256 依次为

```
5d0358ede168b5e04547780b99d8e6d651cbe644e468e67cb505019047cbd5c8
c283db9b6d95835d9e8fc1692829acadcb21a0623b2daaa7231cec1440488401
```

源模型的三个图元为 30,050、336 和 224 个三角形。原灯的横臂、玻璃和灯泡未导入。下部回转体在第一个图元，取 Y 从 0 到 2.436 米的顶点，将 Y 和水平半径各自四舍五入到毫米，按高度保留最大半径。选取 [cast-lamp.ts](../../src/view/map3d/assets/cast-lamp.ts) 的 15 个转折环。可用以下 Python 片段从两份下载文件复查。

```python
import json, math, struct
from pathlib import Path

data = json.loads(Path('street_lamp_01_1k.gltf').read_text())
primitive = data['meshes'][0]['primitives'][0]
accessor = data['accessors'][primitive['attributes']['POSITION']]
view = data['bufferViews'][accessor['bufferView']]
buf = Path('street_lamp_01.bin').read_bytes()
start = view.get('byteOffset', 0) + accessor.get('byteOffset', 0)
profile = {}
for i in range(accessor['count']):
    x, y, z = struct.unpack_from('<fff', buf, start + i * view.get('byteStride', 12))
    h = round(y, 3)
    if h <= 2.436:
        profile[h] = max(profile.get(h, 0), round(math.hypot(x, z), 3))
for h in (0, .135, .154, .206, .313, .330, .581, .597, .704, .724, .752, .802, .913, .962, 2.436):
    print(h, profile[h])
```

剖面的高度从 2.436 米映射到 1.66 格，最大半径从 0.149 米映射到 0.22 格，与原灯脚和灯托衔接。六边形截面沿高度连续缝合，省去内部叠放的圆柱盖。玻璃边框用六条折边，统一并入原有实例组。同一目录键在 Classic 为 420 个三角形，R32 近景 HQ 为 532 个，R33 近景 HQ 为 390 个。若整个 F 灯组处于近景档，单次绘制减少 15,194 个三角形。实际开销仍受视距、可见性和投影影响。

## 查过但未试装的候选

[模型索引](https://api.polyhaven.com/assets?t=models)还提供以下三项。面数为索引列出的 polycount，尚未对这三项另做网格测量。

| 模型 | 作者 | 索引面数 | 取舍 |
|---|---|---:|---|
| [Street Lamp 02](https://polyhaven.com/a/street_lamp_02) | Josh Dean | 20,338 | 墙装悬臂，无法直接替换独立立柱 |
| [Chinese Tea Table](https://polyhaven.com/a/chinese_tea_table) | Kirill Sannikov | 2,508 | 木构适合中式庭院，轮廓与池畔的小圆桌不符 |
| [Outdoor Table Chair Set 01](https://polyhaven.com/a/outdoor_table_chair_set_01) | James Ray Cock | 9,828 | 含两把椅子，整组替换会侵入单桌旁的可用空间 |

[原有的图鉴和青苔石试装记录](catalog-sources.md)仍可查阅。
