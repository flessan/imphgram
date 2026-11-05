import React from 'react';
import Modal from './Modal.jsx';
import { IconAlert } from './Icons.jsx';
export default function ConfirmDialog({ open, onClose, onConfirm, title, description, confirmLabel = 'Konfirmasi', cancelLabel = 'Batal', danger = false, busy = false, children }) {
  return <Modal open={open} onClose={onClose} busy={busy} title={title} description={description} className="confirmation-modal" footer={<><button type="button" className="btn-text" onClick={onClose} disabled={busy}>{cancelLabel}</button><button type="button" className={danger ? 'btn-danger' : 'btn-filled'} onClick={onConfirm} disabled={busy}>{busy ? <span className="spinner"/> : danger ? <IconAlert size={14}/> : null}{busy ? 'Memproses…' : confirmLabel}</button></>}>{children && <div className="modal-body">{children}</div>}</Modal>;
}
