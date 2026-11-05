import React from 'react';
import Modal from './Modal.jsx';
import { KEYBOARD_SHORTCUTS } from '../hooks/useKeyboardShortcuts.js';
import { IconKeyboard } from './Icons.jsx';
export default function KeyboardShortcutsModal({ open = true, onClose }) {
  return <Modal open={open} onClose={onClose} title="Pintasan keyboard" description="Sedikit lebih cepat, tanpa mengurangi fokus." className="shortcuts-modal">
    <div className="modal-body"><div className="shortcuts-intro"><IconKeyboard size={22}/><p>Pintasan aktif saat Anda tidak sedang mengetik. Gunakan <kbd>Tab</kbd> untuk menjelajah dan <kbd>Esc</kbd> untuk menutup dialog.</p></div><div className="shortcuts-list">{KEYBOARD_SHORTCUTS.map((shortcut) => <div key={shortcut.keys.join('+')} className="shortcut-row"><span className="shortcut-desc">{shortcut.description}{shortcut.requiresAuth && <small>Perlu masuk</small>}</span><span className="shortcut-keys">{shortcut.keys.map((key) => <kbd key={key} className="shortcut-key">{key}</kbd>)}</span></div>)}</div></div>
  </Modal>;
}
