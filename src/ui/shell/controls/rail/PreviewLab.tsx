import { useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { defaultProfile, effects, effectKeys, environments, readProfile, type RenderProfile } from '../../../../state/display/render-profile';
import { useEditorStore } from '../../../../state/store';
import { compare3D } from '../../../../view/map3d/scene/renderer-registry';

const action: CSSProperties = { padding: '7px 10px', borderRadius: 12, background: '#ffe4a3', color: '#483821', fontWeight: 650, border: 0, cursor: 'pointer' };
const row: CSSProperties = { display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' };

export function PreviewLab({ zh }: { zh: boolean }) {
  const p = useEditorStore(s => s.renderProfile);
  const set = useEditorStore(s => s.setRenderProfile);
  const [pair, setPair] = useState<string[] | null>(null);
  const [split, setSplit] = useState(50);
  const [error, setError] = useState(false);
  const patch = (values: Partial<RenderProfile>) => {
    set({ ...p, ...values });
    useEditorStore.getState().setHighQualityPreview(true);
  };
  const label = zh ? '画面对比' : 'Compare captures';
  return <section onKeyDown={e => e.stopPropagation()} style={{
    position: 'absolute', right: 0, top: 'calc(100% + 7px)', width: 'min(306px,70vw)', background: '#fff9e4',
    boxShadow: '0 6px 24px #50371530', padding: 14, borderRadius: 16, maxHeight: 'min(54vh,440px)',
    pointerEvents: 'auto', overflow: 'auto', fontSize: 13, display: 'grid', gap: 12,
  }}>
    <div style={row}>
      {environments.map((environment, i) => <button type="button" key={environment}
        style={{ ...action, background: p.environment === environment ? '#ffc95d' : '#f6eed5' }}
        aria-pressed={p.environment === environment} onClick={() => patch({ environment })}>
        {(zh ? ['晴天','黄昏','夜晚','雪景'] : ['Day','Dusk','Night','Snow'])[i]}
      </button>)}
    </div>
    {(['exposure','haze'] as const).map((k,i) => <label style={row} key={k}>
      {(zh ? ['曝光','雾距'] : ['Exposure','Fog range'])[i]}
      <input type="range" min=".5" max="1.5" step=".05" value={p[k]} onChange={e => patch({ [k]: Number(e.target.value) })} />
      {p[k].toFixed(2)}
    </label>)}
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
      {effectKeys.map(k => <label key={k} style={row}><input type="checkbox" checked={p[k]}
        onChange={() => patch({ [k]: !p[k] })} />{effects[k][zh ? 0 : 1]}</label>)}
    </div>
    <div style={row}>
      <a style={action} href={'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(p))} download="petitmaker-light.json">{zh ? '保存预设' : 'Save'}</a>
      <label style={action}>{zh ? '载入' : 'Load'}<input type="file" accept=".json" style={{ display: 'none' }}
        onChange={async e => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file && file.size <= 16384) patch(readProfile(await file.text()));
        }} /></label>
      <button type="button" style={action} onClick={() => patch(defaultProfile)}>{zh ? '重置' : 'Reset'}</button>
      <button type="button" style={action} onClick={() => {
        const images = compare3D();
        setError(!images);
        setPair(images);
      }}>{zh ? '同机位对比' : 'A/B'}</button>
    </div>
    {error && (zh ? '请等待场景就绪' : 'Wait for the scene to load')}
    {pair && createPortal(<div role="dialog" aria-label={label} aria-modal="true" onKeyDown={e => {
      e.stopPropagation();
      if (e.key === 'Escape') setPair(null);
    }} style={{ position: 'fixed', inset: 0, zIndex: 10000, background: '#172123f5', display: 'grid', alignContent: 'center', justifyItems: 'center', gap: 10, pointerEvents: 'auto' }}>
      <div style={{ position: 'relative', lineHeight: 0 }}>
        <img style={{ maxHeight: '78vh', maxWidth: '96vw' }} src={pair[1]} alt="HQ" />
        <img style={{ position: 'absolute', inset: 0, width: '100%', clipPath: 'inset(0 '+(100-split)+'% 0 0)' }} src={pair[0]} alt="Classic" />
        <div style={{ position: 'absolute', insetBlock: 0, left: split+'%', width: 2, background: 'white' }} />
        <input type="range" min={0} max={100} value={split} aria-label={label} onChange={e => setSplit(Number(e.target.value))}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', cursor: 'ew-resize', opacity: 0 }} />
      </div>
      <div style={row}>
        {pair.map((src,i) => <a key={i} style={action} download={i ? 'HQ.png' : 'Classic.png'} href={src}>{i ? 'HQ ↓' : 'Classic ↓'}</a>)}
        <button type="button" style={action} onClick={() => setPair(null)}>{zh ? '关闭' : 'Close'}</button>
      </div>
    </div>,document.body)}
  </section>;
}
