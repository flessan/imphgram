// @vitest-environment jsdom
import React, { useState } from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import Modal from '../../web/src/components/Modal.jsx';
import ConfirmDialog from '../../web/src/components/ConfirmDialog.jsx';
import { Tabs, Tab, EmptyState, ErrorState } from '../../web/src/components/UI.jsx';
import { acquireBodyScrollLock } from '../../web/src/utils/scrollLock.js';

afterEach(cleanup);

describe('Modal', () => {
  it('labels the dialog, closes on Escape and restores focus', async () => {
    const onClose = vi.fn();
    function Harness() {
      const [open, setOpen] = useState(false);
      return <><button onClick={() => setOpen(true)}>Buka</button><Modal open={open} onClose={() => { setOpen(false); onClose(); }} title="Uji dialog" description="Deskripsi"><div className="modal-body"><input data-autofocus aria-label="Masukan"/></div></Modal></>;
    }
    render(<Harness/>);
    const trigger = screen.getByRole('button', { name: 'Buka' });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = await screen.findByRole('dialog', { name: 'Uji dialog' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Masukan')));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });

  it('does not dismiss while busy', () => {
    const onClose = vi.fn();
    render(<Modal open onClose={onClose} busy title="Sibuk"><div className="modal-body">Isi</div></Modal>);
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.mouseDown(document.querySelector('.modal-backdrop'));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Tutup dialog' }).disabled).toBe(true);
  });
});

describe('body scroll lock', () => {
  it('keeps scrolling disabled until every overlay releases its lock', () => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'auto';

    const releaseDialog = acquireBodyScrollLock();
    const releaseLightbox = acquireBodyScrollLock();
    expect(document.body.style.overflow).toBe('hidden');

    releaseDialog();
    expect(document.body.style.overflow).toBe('hidden');

    releaseLightbox();
    expect(document.body.style.overflow).toBe('auto');

    // A cleanup may run more than once; releasing again must be harmless.
    releaseLightbox();
    expect(document.body.style.overflow).toBe('auto');
    document.body.style.overflow = previousOverflow;
  });
});

describe('ConfirmDialog', () => {
  it('requires an explicit confirmation and supports cancel', () => {
    const onConfirm = vi.fn(); const onClose = vi.fn();
    render(<ConfirmDialog open onClose={onClose} onConfirm={onConfirm} title="Hapus item?" description="Tidak bisa dibatalkan." confirmLabel="Hapus" danger/>);
    fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
    expect(onClose).toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Hapus' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});

describe('Tabs', () => {
  it('supports controlled value and arrow-key navigation', () => {
    function Harness() {
      const [value, setValue] = useState('satu');
      return <Tabs label="Uji tab" value={value} onChange={setValue}><Tab value="satu" label="Satu"/><Tab value="dua" label="Dua"/><Tab value="tiga" label="Tiga"/></Tabs>;
    }
    render(<Harness/>);
    const first = screen.getByRole('tab', { name: 'Satu' });
    first.focus();
    fireEvent.keyDown(first.parentElement, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Dua' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(screen.getByRole('tablist'), { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Tiga' }).getAttribute('aria-selected')).toBe('true');
  });
});

describe('state components', () => {
  it('renders empty and error states with actionable retry', () => {
    const onRetry = vi.fn();
    render(<><EmptyState icon={<span data-testid="ikon"/>} title="Kosong" description="Belum ada data."/><ErrorState message="Gagal memuat." onRetry={onRetry}/></>);
    expect(screen.getByText('Kosong')).toBeTruthy();
    expect(screen.getByTestId('ikon')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Coba lagi/ }));
    expect(onRetry).toHaveBeenCalled();
  });
});
