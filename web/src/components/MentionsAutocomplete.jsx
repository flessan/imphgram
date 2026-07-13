import React, { useState, useEffect, useRef } from 'react';
import api from '../api';

/**
 * MentionsAutocomplete — Dropdown suggestion saat user ketik @
 * 
 * Usage: <MentionsAutocomplete textareaRef={ref} value={content} onChange={setContent} />
 */
export default function MentionsAutocomplete({ textareaRef, value, onChange }) {
  const [suggestions, setSuggestions] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [matchStart, setMatchStart] = useState(-1);
  const [query, setQuery] = useState('');
  const dropdownRef = useRef(null);
  const debounceRef = useRef(null);

  // Detect @mention trigger on cursor position
  useEffect(() => {
    const ta = textareaRef?.current;
    if (!ta) return;

    const handleInput = (e) => {
      const cursorPos = ta.selectionStart;
      const textBeforeCursor = value.substring(0, cursorPos);

      // Cari @ terakhir sebelum cursor
      const lastAt = textBeforeCursor.lastIndexOf('@');
      if (lastAt === -1) { setShowDropdown(false); return; }

      // @ harus di awal teks, setelah spasi, atau setelah newline
      const charBefore = lastAt > 0 ? textBeforeCursor[lastAt - 1] : ' ';
      if (!/[\s\n]/.test(charBefore)) { setShowDropdown(false); return; }

      const query = textBeforeCursor.substring(lastAt + 1);
      // Hanya trigger kalau query valid (alphanumeric, _, min 1 char)
      if (query.length >= 1 && /^[a-zA-Z0-9_]*$/.test(query)) {
        setQuery(query);
        setMatchStart(lastAt);
        fetchSuggestions(query);
      } else {
        setShowDropdown(false);
      }
    };

    ta.addEventListener('input', handleInput);
    return () => ta.removeEventListener('input', handleInput);
  }, [value, textareaRef]);

  function fetchSuggestions(q) {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await api.get(`/users/search?q=${encodeURIComponent(q)}`);
        const users = (res.data.users || []).slice(0, 5);
        setSuggestions(users);
        setShowDropdown(users.length > 0);
        setActiveIdx(0);
      } catch { setSuggestions([]); setShowDropdown(false); }
    }, 200);
  }

  function selectUser(user) {
    if (matchStart === -1) return;
    const before = value.substring(0, matchStart);
    const after = value.substring(textareaRef.current?.selectionStart || matchStart + query.length + 1);
    const mention = `@${user.username} `;
    const newValue = before + mention + after;
    onChange(newValue);
    setShowDropdown(false);
    // Set cursor after insertion
    setTimeout(() => {
      const ta = textareaRef.current;
      if (ta) {
        const pos = before.length + mention.length;
        ta.focus();
        ta.setSelectionRange(pos, pos);
      }
    }, 0);
  }

  function handleKeyDown(e) {
    if (!showDropdown) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActiveIdx(i => Math.min(i + 1, suggestions.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActiveIdx(i => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      if (suggestions[activeIdx]) selectUser(suggestions[activeIdx]);
    }
    else if (e.key === 'Escape') { setShowDropdown(false); }
  }

  // Attach keydown listener
  useEffect(() => {
    const ta = textareaRef?.current;
    if (!ta) return;
    ta.addEventListener('keydown', handleKeyDown);
    return () => ta.removeEventListener('keydown', handleKeyDown);
  }, [showDropdown, activeIdx, suggestions]);

  if (!showDropdown) return null;

  // Calculate position relative to textarea
  const ta = textareaRef?.current;
  const rect = ta?.getBoundingClientRect();
  const style = rect ? {
    position: 'absolute',
    left: `${rect.left}px`,
    top: `${rect.bottom + window.scrollY + 4}px`,
    width: '240px',
    zIndex: 999
  } : {};

  return (
    <div ref={dropdownRef} style={{
      ...style,
      position: 'fixed',
      background: 'var(--md-surface-container-high)',
      border: '1px solid var(--md-outline-variant)',
      borderRadius: 'var(--md-shape-corner-md)',
      boxShadow: 'var(--md-elevation-level4)',
      overflow: 'hidden',
      zIndex: 999
    }}>
      {suggestions.map((u, i) => (
        <div key={u.id}
          onClick={() => selectUser(u)}
          style={{
            display: 'flex', alignItems: 'center', gap: 10,
            padding: '10px 14px', cursor: 'pointer',
            background: i === activeIdx ? 'var(--md-surface-container-highest)' : 'transparent',
            borderBottom: i < suggestions.length - 1 ? '1px solid var(--md-outline-variant)' : 'none'
          }}>
          {u.avatarUrl ? (
            <img src={u.avatarUrl} alt="" style={{ width: 32, height: 32, borderRadius: '50%', objectFit: 'cover' }} />
          ) : (
            <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--md-primary-container)', color: 'var(--md-on-primary-container)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 13 }}>
              {(u.displayName || u.username).charAt(0).toUpperCase()}
            </div>
          )}
          <div>
            <div style={{ fontWeight: 600, fontSize: 14 }}>{u.displayName || u.username}</div>
            <div style={{ fontSize: 12, color: 'var(--md-on-surface-variant)' }}>@{u.username}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
