import React from 'react';
/** Compact original Anonimbuz mark: a conversation bubble holding an anonymous mask. */
export default function BrandMark({ size = 25, className = '' }) {
  return <svg className={`brand-mark-svg ${className}`} width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false"><path d="M14 8h36a8 8 0 0 1 8 8v28a8 8 0 0 1-8 8H30L17 61v-9h-3a8 8 0 0 1-8-8V16a8 8 0 0 1 8-8Z" fill="currentColor" opacity=".14"/><path d="M14 8h36a8 8 0 0 1 8 8v28a8 8 0 0 1-8 8H30L17 61v-9h-3a8 8 0 0 1-8-8V16a8 8 0 0 1 8-8Z" stroke="currentColor" strokeWidth="4" strokeLinejoin="round"/><path d="M18 25c4-4 9-5 14-2 5-3 10-2 14 2l-2 9c-1 6-6 10-12 12-6-2-11-6-12-12l-2-9Z" fill="currentColor"/><path d="M23 30c2-2 5-2 7 0-2 3-5 3-7 0Zm11 0c2-2 5-2 7 0-2 3-5 3-7 0Z" fill="var(--md-primary)"/><path d="M26 39c4 3 8 3 12 0" stroke="var(--md-primary)" strokeWidth="2.5" strokeLinecap="round"/></svg>;
}
