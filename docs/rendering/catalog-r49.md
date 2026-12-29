# R49 车站巴士、轮胎与遮阳伞

## 图鉴核对

| 图鉴条目 | 复核结果 | 本轮处理 |
|---|---|---|
| [绿色街心遮阳伞，第 32144 版](https://wiki.biligame.com/xbgd/index.php?title=绿色街心遮阳伞&oldid=32144) | 1×1，负荷 100，绿、棕，布艺和木制 | [伞面材质](../../src/view/map3d/assets/finish.ts)沿用绿色和木质底座，分为玉色滚边、柑橘菱花和海绿贝纹。图案随实例位置确定，风动和转动镜头时保持稳定。 |
| [向日葵躺椅，第 32280 版](https://wiki.biligame.com/xbgd/index.php?title=向日葵躺椅&oldid=32280) | 1×2，负荷 225，白、黄、棕，布艺和木制 | 保留原有向日葵绣花，与伞面新花色区分。 |
| [车站](https://wiki.biligame.com/xbgd/车站) | 本次请求返回 HTTP 404 | 按[项目条目](../../src/config/catalog/facility/facility-station.json)和[原模型](../../src/config/catalog/facility/facility-station.model.json)判断。目录标注黄、橙色，模型含四个轮胎，D 近景可见前大灯和进气格栅，因此保留停在码头的黄色巴士。 |

BWIKI 仅作核对。图案、车漆分色和车身压条是本轮设计，未从图鉴提取模型或贴图。Classic、选择面、车位、占地和建造规则保持不变。

## 车轮候选与几何适配

读取 [Poly Haven 模型目录](https://api.polyhaven.com/assets?t=models)与三件资产的 1k glTF 及二进制缓冲。三者均适用 [CC0 许可](https://polyhaven.com/license)。按网格的索引数除以三计面，按顶点到局部 Z 轴的距离测半径。

| 模型 | 作者 | 三角形 | 最大半径 | 选择依据 |
|---|---|---:|---:|---|
| [Old Tyre](https://polyhaven.com/a/old_tyre) | MP | 2,880 | 300.0 mm | 胎口最小半径为 165.3 mm。采用胎面与胎肩截面。 |
| [Rusted Wheel Rim 01](https://polyhaven.com/a/rusted_wheel_rim_01) | John Hutcheson | 16,440 | 202.5 mm | 比此轮胎的胎口大 37.2 mm，会占据明显的侧壁，未采用。 |
| [Rusted Wheel Rim 02](https://polyhaven.com/a/rusted_wheel_rim_02) | John Hutcheson | 15,256 | 169.1 mm | 比胎口大 3.8 mm。采用外缘半径，用浅色锥形轮盖封口。 |

[车站巴士实现](../../src/view/map3d/assets/station-bus.ts)取得轮胎右半侧的胎面和肩部，以轴向位置、半径记录为毫米对 (19.8, 300.0)、(74.4, 273.4)。外缘使用胎侧的 79.1 mm 轴向位置与轮毂 02 的 169.1 mm 半径组合。背面埋入底盘，以最大正向宽度 82.2 mm 镜像延伸。轮胎按 12 等分连接三段，每段每格两面，轮盖再加 12 面，每轮共 84 面。只带入这些尺寸，原始 glTF、纹理和二进制数据均未加入运行包。

R48 的轮轴高度为 0.6，栈台顶面为 0.8。校准前的模型高度为 4.25，渲染后为 3.6。新轮半径设为 0.473，沿竖直方向乘以 4.25/3.6 抵消压缩，轮轴抬至台面加校正半径。前后轮仍位于原来的 Z 坐标 −0.4 和 −4.6。玻璃采用单层围窗，车窗分格、斜向反光及侧腰线均随车身定位。

[码头](../../src/view/map3d/assets/pier.ts)把 15 段车位标线从悬空的盒体改为略高于台面的面片，并去掉木板与基座重叠的底面，省下 278 个三角形。包括后视镜在内，巴士增加 216 面。码头总计近档 6,848 → 6,786，中档 5,552 → 5,490，分别节省 62 面。未新增贴图和绘制批次。着色工作量发生变化，帧时以完整场景实测为准。[回归测试](../../src/__tests__/view/map3d/coast-detail.test.ts)检查四只轮胎落地、双档面数、包围盒和着色器隔离。

## 尺寸复测

下载下列输入文件，保存在同一目录中。三个模型均为单网格、单图元，位置使用浮点三元组。脚本输出三角面总数、最小和最大半径，并列出胎面右半侧的截面样本。

| 文件 | SHA-256 |
|---|---|
| [old_tyre_1k.gltf](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/old_tyre/old_tyre_1k.gltf) | `ba7b417eb3dc747c356ac3cd1f125754755684eb664737a9f1fc9e490c0b766e` |
| [old_tyre.bin](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/old_tyre/old_tyre.bin) | `659e7982c2de92ca1d13194c97bf112b6dec22d91daecc88e3912d37ce1b7252` |
| [rusted_wheel_rim_02_1k.gltf](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/rusted_wheel_rim_02/rusted_wheel_rim_02_1k.gltf) | `3d78f3b1cef2bd00635b9753c0fccb5ba5fbd0f3edfa4355ca3dc7d15e2c49ba` |
| [rusted_wheel_rim_02.bin](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/rusted_wheel_rim_02/rusted_wheel_rim_02.bin) | `08898ca7b885d91d28c154491c51dcf8d42ff989f82d45ed12f15e64d65051f9` |

```python
import json
import math
import struct
from pathlib import Path

for name in ['old_tyre', 'rusted_wheel_rim_02']:
    model = json.loads(Path(name + '_1k.gltf').read_bytes())
    buf = Path(name + '.bin').read_bytes()
    primitive = model['meshes'][0]['primitives'][0]
    faces = model['accessors'][primitive['indices']]['count'] // 3
    pos = model['accessors'][primitive['attributes']['POSITION']]
    view = model['bufferViews'][pos['bufferView']]
    start = view.get('byteOffset', 0) + pos.get('byteOffset', 0)
    samples = set()
    for i in range(pos['count']):
        offset = start + i * view.get('byteStride', 12)
        x, y, z = struct.unpack_from('<fff', buf, offset)
        samples.add((round(1000 * z, 1), round(1000 * math.hypot(x, y), 1)))
    radii = [r for z, r in samples]
    print(name, faces, min(radii), max(radii))
    if name == 'old_tyre':
        print(sorted((z, r) for z, r in samples if z > 0))
```
