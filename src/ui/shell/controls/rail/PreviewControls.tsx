import { PreviewLab } from './PreviewLab';
import { useState, type CSSProperties } from 'react';
import { useLocale } from '../../../../i18n/context';
import { useEditorStore } from '../../../../state/store';
import { detailLenses, districtLenses, sceneLenses, fitSquare, type PreviewCamera } from '../../../../state/display/preview-camera';
import { calibrate3D, fitDetail3D, startSubjectPhoto3D, startTrailPhoto3D, streetLens3D, subjectLens3D, visitingSubject3D } from '../../../../view/map3d/scene/renderer-registry';
import { INK } from '../../../design/tokens';
import { RAIL } from '../../units';

const plate: CSSProperties = {
  pointerEvents: 'auto', background: '#fff9e4', borderRadius: 20, color: INK,
  boxShadow: '0 3px 12px #4c381e30', padding: 4, fontSize: 13, fontWeight: 700,
};
const button: CSSProperties = {
  border: 0, borderRadius: 16, padding: '6px 10px', color: 'inherit', font: 'inherit',
  background: 'transparent', cursor: 'pointer', whiteSpace: 'nowrap', minHeight: 32,
};
const selected = { ...button, background: '#ffda80' };
const views = [
  ['river', '河谷', 'River'], ['courtyard', '庭院', 'Courtyard'],
  ['forest', '密林', 'Forest'], ['coast', '海岸', 'Coast'],
] as const;
const districts = [
  ['E', '阶地住宅', 'Terrace'], ['G', '果园步道', 'Orchard'],
  ['H', '池畔聚落', 'Pond'], ['F', '大型街区', 'District'],
] as const;
const closeups = [
  ['woodland', '林间小径', 'Woodland path'], ['orchardRow', '果树行间', 'Orchard row'],
  ['house', '住宅', 'House'], ['shore', '沿岸', 'Beach'],
  ['pier', '码头', 'Pier'], ['surf', '浅滩', 'Surf'],
  ['approach', '屋前', 'Approach'], ['entry', '门阶', 'Entrance'],
  ['inlet', '海湾', 'Inlet'], ['ramp', '栈桥口', 'Landing'],
] as const;
const fields = [
  ['side', '正方形边长（格）', 'Square side (cells)', 4],
  ['near', '近边宽度（px）', 'Near width (px)', 556],
  ['far', '远边宽度（px）', 'Far width (px)', 424],
  ['rise', '两边垂直间距（px）', 'Row separation (px)', 328],
  ['height', '原图高度（px）', 'Image height (px)', 1080],
] as const;

/** Independent controls keep the lens fixed during a visual comparison. */
export function PreviewControls({ free }: { free: boolean }) {
  const zh = useLocale() === 'zh';
  const high = useEditorStore(s => s.highQualityPreview);
  const setHigh = useEditorStore(s => s.setHighQualityPreview);
  const [lab, setLab] = useState(false);
  const p = useEditorStore(s => s.renderProfile);
  const setProfile = useEditorStore(s => s.setRenderProfile);
  const mode = (ultra: boolean) => {
    if (ultra !== p.ultra) setProfile({ ...p, ultra });
    setHigh(true);
  };
  const [open, setOpen] = useState(false);
  const [heading, setHeading] = useState(true);
  const [status, setStatus] = useState('');
  const visiting = useEditorStore(s => s.sceneView === 'photo') && visitingSubject3D();
  const title = zh ? '相机标定' : 'Calibrate camera';
  const apply = (lens: PreviewCamera | null, showBearing = false) => {
    if (!calibrate3D(lens)) {
      setStatus(zh ? '请等待自由相机就绪，或检查距离与还原状态。' : 'Check free camera, distance or saved pose.');
    } else setStatus(lens
      ? 'FOV ' + lens.fov.toFixed(1) + '° · ' + (zh ? '俯角 ' : 'Pitch ') + lens.pitch.toFixed(1) + '° · ' + lens.distance.toFixed(1) + (zh ? ' 格' : ' cells')
        + (showBearing && lens.azimuth !== undefined ? (zh ? ' · 方位 ' : ' · Bearing ') + lens.azimuth.toFixed(1) + '°' : '')
      : zh ? '已还原镜头' : 'Camera restored');
  };
  return (
    <div style={{ position: 'absolute', right: 'calc(100% + 8px)', top: (RAIL.button - 40) / 2, display: 'flex', gap: 5, flexWrap: 'wrap', justifyContent: 'flex-end', width: 'max-content', maxWidth: 'calc(100vw - 140px)' }}>
      <div style={{ ...plate, display: 'flex' }} role="group" aria-label={zh ? '3D 预览画质' : '3D preview quality'}>
        <button type="button" style={!high ? selected : button} aria-pressed={!high} onClick={() => setHigh(false)}>{zh ? '原版' : 'Classic'}</button>
        <button type="button" data-testid="preview-hq" style={high && !p.ultra ? selected : button} aria-pressed={high && !p.ultra} onClick={() => mode(false)}>{zh ? '高品质' : 'HQ'}</button>
        <button type="button" style={high && p.ultra ? selected : button} aria-pressed={high && p.ultra} onClick={() => mode(true)}>Ultra</button>
      </div>
      <button type="button" aria-expanded={lab} style={{ ...button, ...plate, padding: '0 9px' }}
        onClick={() => { setOpen(false); setLab(!lab); }}>{zh ? '调试' : 'Lab'}</button>
      {lab && <PreviewLab zh={zh} />}
      {visiting && <button type="button" data-testid="preview-photo-back"
        style={{ ...button, ...plate, padding: '0 10px' }}
        onClick={() => useEditorStore.getState().setSceneView('free')}>{zh ? '返回原视角' : 'Back to orbit'}</button>}
      {free && <button type="button" aria-label={title} title={title} aria-expanded={open}
        style={{ ...button, ...plate, padding: '0 10px' }} onClick={() => { setLab(false); setOpen(!open); }}>{zh ? '标定' : 'Lens'}</button>}
      {open && free && <form aria-label={title} onKeyDown={e => {
        e.stopPropagation();
        if (e.key === 'Escape') setOpen(false);
      }} onSubmit={e => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const [side, near, far, rise, height] = fields.map(([key]) => Number(data.get(key)));
        const lens = fitSquare(side!, near!, far!, rise!, height!);
        if (lens) apply(lens);
        else setStatus(zh ? '测量值无效，请检查近远边及画面范围。' : 'Invalid dimensions or lens out of range.');
      }} style={{ ...plate, position: 'absolute', right: 0, bottom: 'calc(100% + 8px)', padding: 14,
        width: 'min(260px, 64vw)', maxHeight: 'min(44vh, 380px)', overflowY: 'auto', boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <strong>{title}</strong>
          <button type="button" style={button} aria-label={zh ? '关闭' : 'Close'} onClick={() => setOpen(false)}>×</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, marginBlock: 6 }}>
          {views.map(([key, cn, en]) => <button key={key} type="button" style={{ ...button, background: '#f5eacb' }}
            onClick={() => {
              const { azimuth, ...pose } = sceneLenses[key];
              apply(heading ? { ...pose, azimuth } : pose);
            }}>{zh ? cn : en}</button>)}
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <input type="checkbox" checked={heading} onChange={e => setHeading(e.currentTarget.checked)} />
          {zh ? '使用参考朝向' : 'Use reference heading'}
        </label>
        <button type="button" data-testid="preview-street" style={{ ...button, background: '#f5eacb' }}
          title={zh ? '先将主体移到画面中央。遇遮挡会微调朝向或俯角。' : 'Centre the subject first. Tries nearby angles if blocked.'}
          onClick={() => {
            const lens = streetLens3D();
            if (lens) apply(lens, true);
            else setStatus(zh ? '未找到通畅视线，请稍微转向或平移后重试。' : 'No clear view. Turn or pan slightly and try again.');
          }}>{zh ? '街巷视角' : 'Street view'}</button>
        <button type="button" data-testid="preview-subject" style={{ ...button, background: '#f5eacb' }}
          title={zh ? '选中一件物品，或把主体对准画面中心。' : 'Select one object or centre it in the frame.'}
          onClick={() => {
            const lens = subjectLens3D();
            if (lens) apply(lens, true);
            else setStatus(zh ? '请选择一件较高的物品，或将它对准画心后转向重试。'
              : 'Select a taller object, or centre it and try another bearing.');
          }}>{zh ? '主体特写' : 'Frame object'}</button>
        <button type="button" data-testid="preview-front" style={{ ...button, background: '#f5eacb' }}
          title={zh ? '选中或对准建筑或摊位，转到入口一侧。近看门面时屋顶可能出框。'
            : 'Select or centre a building or stall, then turn towards the entrance. The roof may be cropped.'}
          onClick={() => {
            const lens = subjectLens3D('front');
            if (lens) apply(lens, true);
            else setStatus(zh ? '请选中或对准较高的物品，并转到开阔的一侧。'
              : 'Select or centre a taller object and turn to an open side.');
          }}>{zh ? '门前近景' : 'Front detail'}</button>
        <button type="button" data-testid="preview-trail" style={{ ...button, background: '#f5eacb' }}
          title={zh ? '将路面、桥面或水边放在画面中心，从附近步行。对准水面时会找能看过去的干岸。'
            : 'Centre a path, bridge or shoreline. Start walking nearby. Water picks a dry bank facing the spot.'}
          onClick={() => {
            if (!startTrailPhoto3D()) {
              setStatus(zh ? '没有找到通畅的落脚点。请对准路面、桥中间或近岸水面。'
                : 'No clear approach. Centre the path, middle of a bridge or water near shore.');
              return;
            }
            setOpen(false);
            setStatus('');
          }}>{zh ? '从这里逛' : 'Walk here'}</button>
        <button type="button" data-testid="preview-photo" style={{ ...button, background: '#f5eacb' }}
          title={zh ? '选择建筑或摊位，转到入口一侧。将在附近可站立处进入第一人称，可继续步行。'
            : 'Select a building or stall and face its entrance. Start walking from a clear spot nearby.'}
          onClick={() => {
            if (!startSubjectPhoto3D()) {
              setStatus(zh ? '未找到能看清主体的落脚点，请选中建筑或摊位后稍微转向。'
                : 'No clear landing. Select a building or stall and turn slightly.');
              return;
            }
            setOpen(false);
            setStatus('');
          }}>{zh ? '走到门前' : 'Walk up'}</button>
        <button type="button" style={button} onClick={() => apply(null)}>{zh ? '还原镜头' : 'Restore'}</button>
        <div role="status" style={{ fontSize: 12, marginBlock: 5 }}>{status}</div>
        <details>
          <summary style={{ cursor: 'pointer' }}>{zh ? '街区镜头' : 'Neighbourhoods'}</summary>
          <p style={{ margin: '6px 0', fontWeight: 500 }}>{zh
            ? '先将目标移到画面中央，切换镜头时保留中心点。'
            : 'Centre your subject first. Both lenses keep your focus point.'}</p>
          {districts.map(([key, cn, en]) => <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 4 }}>
            <span style={{ flex: 1 }}>{zh ? cn : en}</span>
            {(['focus', 'side'] as const).map(view => {
              const label = view === 'focus' ? (zh ? '近景' : 'Near') : (zh ? '侧视' : 'Side');
              return <button key={view} type="button" style={{ ...button, background: '#f5eacb' }}
                aria-label={`${zh ? cn : en} ${label}`} onClick={() => {
                  const { azimuth, ...pose } = districtLenses[key][view];
                  apply(fitDetail3D(heading ? { ...pose, azimuth } : pose));
                }}>{label}</button>;
            })}
          </div>)}
        </details>
        <details>
          <summary style={{ cursor: 'pointer' }}>{zh ? '近景镜头' : 'Close-ups'}</summary>
          <p style={{ margin: '6px 0', fontWeight: 500, lineHeight: 1.45 }}>{zh
            ? '先将目标移到画面中央。低机位看小径时，请对准路面。窄屏会自动拉远。'
            : 'Centre your subject first. For low views, aim at the path. Narrow screens pull back automatically.'}</p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, marginBottom: 8 }}>
            {closeups.map(([key, cn, en]) => <button key={key} type="button" style={{ ...button, background: '#f5eacb' }}
              onClick={() => {
                const { azimuth, ...pose } = detailLenses[key];
                apply(fitDetail3D(heading ? { ...pose, azimuth } : pose));
              }}>{zh ? cn : en}</button>)}
          </div>
        </details>
        <details><summary style={{ cursor: 'pointer' }}>{zh ? '手动标定' : 'Manual calibration'}</summary>
        <p style={{ fontWeight: 500, margin: '2px 0 10px', lineHeight: 1.45 }}>{zh
          ? '在未裁剪的参考图中，选中心对准镜头、近远边水平的平地正方形。下方为示例值。'
          : 'Measure a centred, level square with horizontal edges in an uncropped frame. Example values below.'}</p>
        {fields.map(([key, cn, en, value]) => <label key={key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 }}>
          {zh ? cn : en}
          <input type="number" min="0.01" step="any" required name={key} defaultValue={value}
            style={{ width: 68, font: 'inherit', color: INK, background: '#fff', border: '1px solid #e2d6b7', borderRadius: 8, padding: 5 }} />
        </label>)}
        <button type="submit" style={selected}>{zh ? '应用标定' : 'Apply'}</button>
        </details>
      </form>}
    </div>
  );
}
