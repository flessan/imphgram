import React from 'react';
import { Link } from 'react-router-dom';
import { IconArrowRight, IconDraft, IconInfo } from '../components/Icons.jsx';

export default function Files() {
  return (
    <div className="imphgram-files-page">
      <header className="imphgram-page-heading">
        <p className="imphgram-kicker">RUANG BERKAS</p>
        <h1>Berbagi dokumen, semudah mengirim pesan.</h1>
        <p>Dokumen nantinya bisa dikirim langsung dalam percakapan atau dibagikan dengan tautan tersendiri.</p>
      </header>
      <section className="imphgram-files-intro">
        <div className="imphgram-files-mark"><IconDraft size={27}/></div>
        <p className="imphgram-kicker">SEDANG DISIAPKAN</p>
        <h2>Satu tempat untuk file komunitas.</h2>
        <p>PDF, arsip, dokumen kerja, dan berkas lain akan punya preview, tautan berbagi, serta kontrol akses yang jelas.</p>
        <Link to="/" className="btn-tonal">Kembali ke diskusi <IconArrowRight size={14}/></Link>
      </section>
      <aside className="imphgram-files-notice" role="note">
        <IconInfo size={17}/>
        <p><strong>Belum aktif:</strong> backend saat ini baru mendukung unggahan gambar. Upload dokumen umum dan pesan langsung belum tersedia. Kami tidak menampilkan tombol unggah sebelum mekanismenya benar-benar siap.</p>
      </aside>
    </div>
  );
}
