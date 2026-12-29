# R41 图鉴核对与陶盆剖面

## 目录和摆放

[星布谷地工具站](https://xbgd.gamefun66.com/)的首页需要客户端加载。本轮用带版本号的 BWIKI 页面复核目录。图鉴仅用于辨认物品和比对元数据，不把图鉴图片、模型或服务接入编辑器。

| 物件 | 图鉴记录 | 街区存档中的位置 | 采用方式 |
|---|---|---|---|
| [月照鹤栖梅花亭](https://wiki.biligame.com/xbgd/index.php?title=月照鹤栖梅花亭&oldid=31767) | 4×4，负荷 225，石制、木制 | (44, 40.5) | 保留原亭体、瓦脊和六根柱的位置。原柱上下端盖的面数用在略鼓的下段和收窄的上段，柱身与柱脚、铜箍共用相同半径。 |
| [露芽星大盆栽](https://wiki.biligame.com/xbgd/index.php?title=露芽星大盆栽&oldid=31814) | 1×1，负荷 500，玻璃、石制、藤草 | (63, 27)、(58, 27) | 只取外部陶盆的弧形轮廓。保留原入口、藤蔓、绿带、蓝色芽体和目录配色。 |

表中尺寸指游戏建造占格。装饰叶片有外伸，外观边界不能用于推断摆放规则。两个物件都保留目录的拾取网格和校准基准。只改变近中景 HQ 模型，同组实例仍一次绘制。

## 实测后采用的 CC0 几何

[Planter Pot Clay](https://polyhaven.com/a/planter_pot_clay)，作者 Amal Kumar，[Poly Haven CC0 许可](https://polyhaven.com/license)。[1k glTF](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/planter_pot_clay/planter_pot_clay_1k.gltf) 指向[共享顶点缓冲](https://dl.polyhaven.org/file/ph-assets/Models/gltf/4k/planter_pot_clay/planter_pot_clay.bin)。下载件 SHA-256 分别为

```
f2989068dcff9737c9f3d49d435b70e36d553822ac87134daac055ae9706af1e
effd0a038a75a054e55e2f5f71a84c57c1c6efc4e453ae3e62d4ce5167a2913c
```

源网格 3,080 个三角形。沿水平截面求 24 个方向的半宽并取中位数，避免网格中心偏移影响测量。将 3–168 毫米高度映射到本地 0–1.007，将首末半径映射到 0.49–0.748，使两端分别接触基座和原饰带。截面为

| 高度 mm | 半宽中位数 m | 模型高度 | 模型半径 |
|---:|---:|---:|---:|
| 3 | 0.06887 | 0 | 0.490 |
| 12 | 0.07339 | 0.055 | 0.516 |
| 24 | 0.07799 | 0.128 | 0.542 |
| 145 | 0.10708 | 0.867 | 0.707 |
| 168 | 0.11427 | 1.007 | 0.748 |

[花盆构建器](../../src/view/map3d/assets/sprouting-pot.ts)沿剖面旋转 20 段，芽体仍用 24 段以保留八瓣轮廓。整件 HQ 盆栽从 1,816 个三角形减到 1,700 个。两盆同时采用细节档时共少 232 个三角形。未引入网络请求、纹理或额外材质批次。该差值不能直接折算为整帧提速。

将上述 glTF 和缓冲下载至同一目录后，可复核本版本的 POSITION 和索引数据。

```python
import json,struct,math,statistics
m=json.load(open('planter_pot_clay_1k.gltf'));b=open('planter_pot_clay.bin','rb').read()
def unpack(i,fmt):
 a=m['accessors'][i];v=m['bufferViews'][a['bufferView']]
 return [struct.unpack_from('<'+fmt,b,v.get('byteOffset',0)+a.get('byteOffset',0)+k*v.get('byteStride',struct.calcsize('<'+fmt))) for k in range(a['count'])]
pos=unpack(0,'fff');ids=[i for i, in unpack(3,'H')]
for mm in [3,12,24,145,168]:
 h=mm/1000;pts=[]
 for i in range(0,len(ids),3):
  p=[pos[k] for k in ids[i:i+3]]
  for (x,y,z),(X,Y,Z) in zip(p,p[1:]+p[:1]):
   if (Y>h)!=(y>h):
    t=(h-y)/(Y-y);pts.append((x+t*(X-x),z+t*(Z-z)))
 radii=[max(x*math.cos(t)+z*math.sin(t) for x,z in pts) for t in (j*math.pi/24 for j in range(48))]
 rad=statistics.median([(radii[i]+radii[i+24])/2 for i in range(24)])
 print(mm,round(rad,5),round((mm-3)*1.007/165,3),round(.49+(rad-.06887)*.258/.0454,3))
```

## 未采用的附件

[Gate Latch 01](https://polyhaven.com/a/gate_latch_01)，作者 Desktoy，同为 CC0。读取[模型](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/gate_latch_01/gate_latch_01_1k.gltf)和[二进制缓冲](https://dl.polyhaven.org/file/ph-assets/Models/gltf/4k/gate_latch_01/gate_latch_01.bin)后，支架、横闩、挂钩分别为 2,956、1,344、1,180 个三角形。整套比桃穗小屋的 HQ 网格还多，横闩还会穿过门饰，因此保留现有门把。小屋继续利用目录内已有玻璃顶点，按窗扇自身高度和朝向绘制反光及边缘暗部。叶片屋檐在原有面数内弯折末端。
