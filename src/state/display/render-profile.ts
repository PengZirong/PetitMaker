export const environments = ['day', 'sunset', 'night', 'snow'] as const;
export const effects = {
  bevel: ['地形圆角', 'Bevel'], turf: ['草皮', 'Turf'], texture: ['地形纹理', 'Terrain texture'],
  grass: ['草丛', 'Grass'], trees: ['树木增强', 'Trees'], wind: ['风动', 'Wind'],
  remodel: ['替换模型、树冠和路缘', 'Alternate models, crowns and road edges'],
  water: ['水体增强', 'Water'], waves: ['动态水面', 'Waves'], falls: ['瀑布特效', 'Falls'],
  arrows: ['流向标记', 'Flow arrows'], reflection: ['环境反射', 'Reflection'], ao: ['环境遮蔽', 'Occlusion'], contact: ['接触阴影', 'Contact'],
  sky: ['天空', 'Sky'], fog: ['雾效', 'Haze'], particles: ['粒子', 'Particles'],
  grade: ['色彩分级', 'Grade'], bloom: ['辉光', 'Bloom'], post: ['后处理', 'Post'],
} as const;
export type Effect = keyof typeof effects;
export const effectKeys = Object.keys(effects) as Effect[];
export type RenderProfile = Record<Effect, boolean> & {
  environment: typeof environments[number];
  ultra: boolean;
  exposure: number;
  haze: number;
};
export const defaultProfile: RenderProfile = {
  ...Object.fromEntries(effectKeys.map(k => [k, true])) as Record<Effect, boolean>,
  remodel: false, environment: 'day', ultra: false, exposure: 1, haze: 1,
};

/** Accept only recognised controls. A damaged preset cannot put NaN into the renderer. */
export function readProfile(json: string): RenderProfile {
  const result = { ...defaultProfile };
  try {
    const data = JSON.parse(json) as Partial<RenderProfile>;
    if (!data || typeof data !== 'object') return result;
    for (const k of [...effectKeys, 'ultra'] as const) if (typeof data[k] === 'boolean') result[k] = data[k];
    if (data.environment && environments.includes(data.environment)) result.environment = data.environment;
    for (const k of ['exposure', 'haze'] as const) {
      const v = data[k];
      if (typeof v === 'number' && Number.isFinite(v)) result[k] = Math.min(1.5, Math.max(.5, v));
    }
  } catch { /* A missing or older preset falls back to the defaults. */ }
  return result;
}
