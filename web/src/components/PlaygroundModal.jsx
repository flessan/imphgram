import React, { useState } from 'react';
import Modal from './Modal.jsx';
import { IconCheck, IconPalette, IconRefreshCw } from './Icons.jsx';
import {
  THEME_MODES, CORNERS, DENSITIES, MOTIONS, PAPERS, CONTRASTS, FEED_WIDTHS,
  DEFAULT_PLAYGROUND, DEFAULT_THEME_MODE, DEFAULT_ACCENT_INDEX,
  loadPlayground, savePlayground, applyPlayground,
} from '../utils/playground.js';
import { pop } from '../utils/effects.js';

function OptionRow({ label, hint, options, value, onChange }) {
  return (
    <fieldset className="playground-row">
      <legend>{label}</legend>
      {hint && <p className="field-hint">{hint}</p>}
      <div className="playground-options" role="radiogroup" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={value === option.id}
            className={`playground-option ${value === option.id ? 'is-active' : ''}`}
            onClick={(event) => { onChange(option.id); pop(event.currentTarget); }}
          >
            {value === option.id && <IconCheck size={12} />}
            <span>{option.label}</span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export default function PlaygroundModal({ open, onClose, themeMode, setThemeMode, accentIndex, setAccent, presets }) {
  const [settings, setSettings] = useState(loadPlayground);
  function update(patch) {
    const next = { ...settings, ...patch };
    setSettings(next); savePlayground(next); applyPlayground(next);
  }
  function resetAll() {
    setThemeMode(DEFAULT_THEME_MODE);
    setAccent(DEFAULT_ACCENT_INDEX);
    update({ ...DEFAULT_PLAYGROUND });
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Playground tampilan"
      description="Atur rasa ruang menulis Anda. Semua preferensi tersimpan di perangkat ini."
      className="playground-modal"
      footer={<><button type="button" className="btn-text" onClick={resetAll}><IconRefreshCw size={14} />Reset semua</button><button type="button" className="btn-filled" onClick={onClose}>Selesai</button></>}
    >
      <div className="modal-body playground-body">
        <div className="playground-preview" aria-hidden="true"><span className="playground-preview-card" /><span className="playground-preview-chip" /><span className="playground-preview-dot" /></div>
        <OptionRow label="Tema" hint="Terang adalah bawaan; Sistem mengikuti preferensi perangkat." options={THEME_MODES} value={themeMode} onChange={setThemeMode} />
        <fieldset className="playground-row">
          <legend>Warna aksen</legend>
          <div className="accent-picker-row">
            {presets.map((preset, index) => (
              <button
                key={preset.name}
                type="button"
                className={`accent-swatch ${accentIndex === index ? 'active' : ''}`}
                onClick={(event) => { setAccent(index); pop(event.currentTarget); }}
                style={{ background: preset.light }}
                title={preset.name}
                aria-label={`Warna ${preset.name}`}
                aria-pressed={accentIndex === index}
              >
                {accentIndex === index && <IconCheck size={14} />}
              </button>
            ))}
          </div>
        </fieldset>
        <OptionRow label="Sudut kartu" options={CORNERS} value={settings.corners} onChange={(corners) => update({ corners })} />
        <OptionRow label="Kepadatan" hint="Ringkas menampilkan lebih banyak konten tanpa mengubah data." options={DENSITIES} value={settings.density} onChange={(density) => update({ density })} />
        <OptionRow label="Lebar feed" options={FEED_WIDTHS} value={settings.feedWidth} onChange={(feedWidth) => update({ feedWidth })} />
        <OptionRow label="Kontras" hint="Tinggi memperkuat teks sekunder dan garis tepi." options={CONTRASTS} value={settings.contrast} onChange={(contrast) => update({ contrast })} />
        <OptionRow label="Gerak" hint="Hemat/Mati tetap menghormati preferensi reduced-motion sistem." options={MOTIONS} value={settings.motion} onChange={(motion) => update({ motion })} />
        <OptionRow label="Tekstur latar" options={PAPERS} value={settings.paper} onChange={(paper) => update({ paper })} />
        <p className="field-hint"><IconPalette size={12} /> Buka cepat dengan <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd>.</p>
      </div>
    </Modal>
  );
}
