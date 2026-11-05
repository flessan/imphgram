import React, { useState } from 'react';
import Modal from './Modal.jsx';
import { IconCheck, IconPalette, IconRefreshCw, IconSun, IconMoon } from './Icons.jsx';
import { CORNERS, DENSITIES, MOTIONS, PAPERS, DEFAULT_PLAYGROUND, loadPlayground, savePlayground, applyPlayground } from '../utils/playground.js';
import { pop } from '../utils/effects.js';

function OptionRow({ label, hint, options, value, onChange }) {
  return <fieldset className="playground-row"><legend>{label}</legend>{hint && <p className="field-hint">{hint}</p>}<div className="playground-options" role="radiogroup" aria-label={label}>{options.map((option) => <button key={option.id} type="button" role="radio" aria-checked={value === option.id} className={`playground-option ${value === option.id ? 'is-active' : ''}`} onClick={(event) => { onChange(option.id); pop(event.currentTarget); }}>{value === option.id && <IconCheck size={12}/>}<span>{option.label}</span></button>)}</div></fieldset>;
}

export default function PlaygroundModal({ open, onClose, theme, toggleTheme, accentIndex, setAccent, presets }) {
  const [settings, setSettings] = useState(loadPlayground);
  function update(patch) {
    const next = { ...settings, ...patch };
    setSettings(next); savePlayground(next); applyPlayground(next);
  }
  function reset() { update({ ...DEFAULT_PLAYGROUND }); }
  return <Modal open={open} onClose={onClose} title="Playground tampilan" description="Atur rasa ruang menulis Anda. Tersimpan di perangkat ini." className="playground-modal" footer={<><button type="button" className="btn-text" onClick={reset}><IconRefreshCw size={14}/>Reset</button><button type="button" className="btn-filled" onClick={onClose}>Selesai</button></>}>
    <div className="modal-body playground-body">
      <div className="playground-preview" aria-hidden="true"><span className="playground-preview-card"/><span className="playground-preview-chip"/><span className="playground-preview-dot"/></div>
      <div className="setting-row"><span className="setting-row-label">Tema</span><button type="button" className="btn-tonal" onClick={toggleTheme}>{theme === 'dark' ? <><IconMoon size={16}/> Gelap</> : <><IconSun size={16}/> Terang</>}</button></div>
      <fieldset className="playground-row"><legend>Warna aksen</legend><div className="accent-picker-row">{presets.map((preset, index) => <button key={preset.name} type="button" className={`accent-swatch ${accentIndex === index ? 'active' : ''}`} onClick={(event) => { setAccent(index); pop(event.currentTarget); }} style={{ background: preset.light }} title={preset.name} aria-label={`Warna ${preset.name}`} aria-pressed={accentIndex === index}>{accentIndex === index && <IconCheck size={14}/>}</button>)}</div></fieldset>
      <OptionRow label="Sudut kartu" options={CORNERS} value={settings.corners} onChange={(corners) => update({ corners })}/>
      <OptionRow label="Kepadatan" hint="Ringkas menampilkan lebih banyak konten tanpa mengubah data." options={DENSITIES} value={settings.density} onChange={(density) => update({ density })}/>
      <OptionRow label="Gerak" hint="Hemat/Mati tetap menghormati preferensi reduced-motion sistem." options={MOTIONS} value={settings.motion} onChange={(motion) => update({ motion })}/>
      <OptionRow label="Tekstur latar" options={PAPERS} value={settings.paper} onChange={(paper) => update({ paper })}/>
      <p className="field-hint"><IconPalette size={12}/> Buka cepat dengan <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd>.</p>
    </div>
  </Modal>;
}
