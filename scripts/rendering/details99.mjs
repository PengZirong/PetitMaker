// Choose these windows before the new captures, using R98 only.
// Clip coordinates on the original 1280 x 720 master, never a thumbnail.
export const crops99=[
  ['E-focus',332,268,'阶地住宅　·　台阶与断面'],
  ['A-medium',850,240,'河谷　·　草坡转角'],
  ['H-focus',300,302,'池畔聚落　·　瀑布两侧'],
  ['K-focus',280,164,'溪谷栈桥　·　下游水口'],
  ['G-focus',176,340,'果园步道　·　树行'],
  ['C-player',372,310,'密林　·　银杏扇叶'],
  ['J-side',504,320,'花市广场　·　铺装复核'],
]
export const native99=[...crops99.slice(0,6).map(([view])=>view),'D-trail95-trail','K-trail95-trail']
