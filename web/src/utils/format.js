// web/src/utils/format.js
//
// Presentation helpers shared by the feed, media grid, notifications and
// settings pages. Kept free of React so they can be unit tested directly.

export function formatBytes(bytes, { decimals = 1 } = {}) {
  const value = Number(bytes);
  if (!Number.isFinite(value) || value <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const index = Math.min(units.length - 1, Math.floor(Math.log(value) / Math.log(1024)));
  const size = value / Math.pow(1024, index);
  const rounded = index === 0 ? Math.round(size) : Number(size.toFixed(decimals));
  return `${rounded} ${units[index]}`;
}

export function relativeTime(dateStr, now = new Date()) {
  if (!dateStr) return '';
  const then = new Date(dateStr);
  if (Number.isNaN(then.getTime())) return '';

  const diffMs = now - then;
  const seconds = Math.floor(diffMs / 1000);
  if (seconds < 5) return 'Baru saja';
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}j`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Kemarin';
  if (days < 7) return `${days}h`;
  if (days < 30) return `${Math.floor(days / 7)}mg`;
  return then.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: then.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
}

export function fullTimestamp(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('id-ID', {
    day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

export function compactNumber(value) {
  const number = Number(value) || 0;
  if (number < 1000) return String(number);
  if (number < 1_000_000) {
    const thousands = number / 1000;
    return `${thousands >= 10 ? Math.round(thousands) : thousands.toFixed(1).replace(/\.0$/, '')}rb`;
  }
  return `${(number / 1_000_000).toFixed(1).replace(/\.0$/, '')}jt`;
}

export function initialsOf(name, fallback = '?') {
  const value = String(name || '').trim();
  if (!value) return fallback;
  const parts = value.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function groupNotificationsByDay(notifications, now = new Date()) {
  const buckets = new Map();
  for (const notification of notifications || []) {
    const date = new Date(notification.createdAt);
    const key = Number.isNaN(date.getTime()) ? 'unknown' : date.toDateString();
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(notification);
  }

  return [...buckets.entries()].map(([key, items]) => {
    const first = new Date(items[0].createdAt);
    let label = key;
    if (key !== 'unknown') {
      const daysAgo = Math.floor((now - first) / 86400000);
      if (daysAgo <= 0) label = 'Hari ini';
      else if (daysAgo === 1) label = 'Kemarin';
      else label = first.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });
    }
    return { key, label, items };
  });
}

export function readingMinutes(text) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  if (words < 50) return null;
  return Math.max(1, Math.ceil(words / 200));
}

export function truncate(value, max = 120) {
  const text = String(value || '');
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}
