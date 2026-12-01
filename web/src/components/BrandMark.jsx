import React from 'react';

/** A conversation bubble holding a shared document. */
export default function BrandMark({ size = 25, className = '' }) {
  return (
    <svg className={`brand-mark-svg ${className}`} width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
      <path d="M13 7h38a8 8 0 0 1 8 8v27a8 8 0 0 1-8 8H31L16 60v-10h-3a8 8 0 0 1-8-8V15a8 8 0 0 1 8-8Z" fill="currentColor"/>
      <path d="M21 16h18l7 7v20H21V16Z" fill="var(--ig-paper, #fffefa)" stroke="var(--ig-paper, #fffefa)" strokeWidth="2" strokeLinejoin="round"/>
      <path d="M39 16v8h7" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round"/>
      <path d="M26 31h14M26 37h14" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
    </svg>
  );
}
