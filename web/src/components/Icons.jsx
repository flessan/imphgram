import React from 'react';

/* ============================================
   ICONS — Lucide-style SVG
   ============================================ */
const svgProps = (size = 24) => ({
  width: size, height: size, viewBox: '0 0 24 24',
  fill: 'none', stroke: 'currentColor', strokeWidth: '2',
  strokeLinecap: 'round', strokeLinejoin: 'round'
});

export function IconHome({ filled, size = 24 }) {
  return filled ? (
    <svg {...svgProps(size)} fill="currentColor" stroke="none">
      <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9,22 9,12 15,12 15,22"/>
    </svg>
  ) : (
    <svg {...svgProps(size)}>
      <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9,22 9,12 15,12 15,22"/>
    </svg>
  );
}

export function IconSearch({ filled, size = 24 }) {
  return (<svg {...svgProps(size)}><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>);
}

export function IconBell({ filled, size = 24 }) {
  return filled ? (
    <svg {...svgProps(size)} fill="currentColor" stroke="none">
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>
    </svg>
  ) : (<svg {...svgProps(size)}><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>);
}
export const IconNotification = IconBell;

export function IconUser({ filled, size = 24 }) {
  return filled ? (
    <svg {...svgProps(size)} fill="currentColor" stroke="none">
      <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
    </svg>
  ) : (<svg {...svgProps(size)}><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>);
}
export const IconProfile = IconUser;

export function IconHeart({ filled, size = 24 }) {
  return (<svg {...svgProps(size)} fill={filled ? 'currentColor' : 'none'} stroke={filled ? 'none' : 'currentColor'}><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>);
}

export function IconMessageCircle({ size = 24 }) {
  return (<svg {...svgProps(size)}><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/></svg>);
}
export const IconComment = IconMessageCircle;

export function IconRepeat({ size = 24 }) {
  return (<svg {...svgProps(size)}><polyline points="17,1 21,5 17,9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7,23 3,19 7,15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>);
}
export const IconRepost = IconRepeat;

export function IconShare2({ size = 24 }) {
  return (<svg {...svgProps(size)}><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>);
}
export const IconShare = IconShare2;

export function IconBookmark({ filled, size = 24 }) {
  return (<svg {...svgProps(size)} fill={filled ? 'currentColor' : 'none'} stroke={filled ? 'none' : 'currentColor'}><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>);
}

export function IconTrash2({ size = 24 }) {
  return (<svg {...svgProps(size)}><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>);
}
export const IconTrash = IconTrash2;

export function IconEdit3({ size = 24 }) {
  return (<svg {...svgProps(size)}><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>);
}
export const IconEdit = IconEdit3;

export function IconSun({ size = 24 }) {
  return (<svg {...svgProps(size)}><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2m-10-10h2m16 0h2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/></svg>);
}
export function IconMoon({ size = 24 }) {
  return (<svg {...svgProps(size)}><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>);
}
export function IconTheme({ dark, size = 24 }) {
  return dark ? <IconMoon size={size} /> : <IconSun size={size} />;
}

export function IconArrowLeft({ size = 24 }) {
  return (<svg {...svgProps(size)}><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12,19 5,12 12,5"/></svg>);
}
export const IconBack = IconArrowLeft;

export function IconPlus({ size = 24, filled = false }) {
  return (<svg {...svgProps(size)}><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>);
}
export const IconCreate = IconPlus;

export function IconSettings({ size = 24 }) {
  return (<svg {...svgProps(size)}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>);
}

export function IconShield({ size = 24 }) {
  return (<svg {...svgProps(size)}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>);
}

export function IconInfo({ filled, size = 24 }) {
  return (<svg {...svgProps(size)}><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>);
}

export function IconMoreHorizontal({ size = 24 }) {
  return (<svg {...svgProps(size)} fill="currentColor" stroke="none"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>);
}
export const IconMore = IconMoreHorizontal;

export function IconX({ size = 24 }) {
  return (<svg {...svgProps(size)}><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>);
}
export const IconClose = IconX;

export function IconCheck({ size = 24 }) {
  return (<svg {...svgProps(size)}><polyline points="20,6 9,17 4,12"/></svg>);
}

/* ---- Content Icons ---- */
export function IconFileText({ size = 24 }) {
  return (<svg {...svgProps(size)}><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14,2 14,8 20,8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><line x1="10" y1="9" x2="8" y2="9"/></svg>);
}
export const IconPost = IconFileText;

export function IconPenLine({ size = 24 }) {
  return (<svg {...svgProps(size)}><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>);
}

export function IconBookOpen({ size = 24 }) {
  return (<svg {...svgProps(size)}><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>);
}

export function IconEye({ size = 24 }) {
  return (<svg {...svgProps(size)}><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>);
}

export function IconBarChart3({ size = 24 }) {
  return (<svg {...svgProps(size)}><line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/></svg>);
}

export function IconClock({ size = 24 }) {
  return (<svg {...svgProps(size)}><circle cx="12" cy="12" r="10"/><polyline points="12,6 12,12 16,14"/></svg>);
}

export function IconTag({ size = 24 }) {
  return (<svg {...svgProps(size)}><path d="M12 2H2v10l9.17 9.17a2 2 0 0 0 2.83 0l7-7a2 2 0 0 0 0-2.83L12 2Z"/><path d="M7 7h.01"/></svg>);
}

export function IconMapPin({ size = 24 }) {
  return (<svg {...svgProps(size)}><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>);
}

export function IconLogOut({ size = 24 }) {
  return (<svg {...svgProps(size)}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16,17 21,12 16,7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>);
}

export function IconAlert({ size = 24 }) {
  return (<svg {...svgProps(size)}><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>);
}

export function IconFlame({ size = 24 }) {
  return (<svg {...svgProps(size)}><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>);
}

export function IconGlobe({ size = 24 }) {
  return (<svg {...svgProps(size)}><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>);
}

export function IconSparkles({ size = 24 }) {
  return (<svg {...svgProps(size)}><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>);
}

export function IconLink({ size = 24 }) {
  return (<svg {...svgProps(size)}><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>);
}

export function IconImage({ size = 24 }) {
  return (<svg {...svgProps(size)}><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21,15 16,10 5,21"/></svg>);
}

export function IconPin({ size = 24 }) {
  return (<svg {...svgProps(size)}><line x1="12" y1="17" x2="12" y2="22"/><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/></svg>);
}

export function IconSave({ size = 24 }) {
  return (<svg {...svgProps(size)}><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17,21 17,13 7,13 7,21"/><polyline points="7,3 7,8 15,8"/></svg>);
}

export function IconMaximize2({ size = 24 }) {
  return (<svg {...svgProps(size)}><polyline points="15,3 21,3 21,9"/><polyline points="9,21 3,21 3,15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>);
}
export const IconFocus = IconMaximize2;

export function IconMinimize2({ size = 24 }) {
  return (<svg {...svgProps(size)}><polyline points="4,14 10,14 10,20"/><polyline points="20,10 14,10 14,4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>);
}

export function IconExternalLink({ size = 24 }) {
  return (<svg {...svgProps(size)}><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15,3 21,3 21,9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>);
}

export function IconMail({ size = 24 }) {
  return (<svg {...svgProps(size)}><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>);
}

export function IconGithub({ size = 24 }) {
  return (<svg {...svgProps(size)}><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/></svg>);
}

export function IconInstagram({ size = 24 }) {
  return (<svg {...svgProps(size)}><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>);
}

export function IconTwitter({ size = 24 }) {
  return (<svg {...svgProps(size)}><path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z"/></svg>);
}

export function IconGif({ size = 24 }) {
  return (<svg {...svgProps(size)}><rect x="2" y="2" width="20" height="20" rx="3"/><line x1="6" y1="12" x2="10" y2="12"/><line x1="8" y1="10" x2="8" y2="14"/><line x1="15" y1="10" x2="15" y2="14"/><line x1="12" y1="12" x2="18" y2="12"/></svg>);
}

export function IconPlay({ size = 24 }) {
  return (<svg {...svgProps(size)} fill="currentColor" stroke="none"><polygon points="5,3 19,12 5,21 5,3"/></svg>);
}

export function IconMusic({ size = 24 }) {
  return (<svg {...svgProps(size)}><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>);
}

export function IconVideo({ size = 24 }) {
  return (<svg {...svgProps(size)}><polygon points="23,7 16,12 23,17 23,7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>);
}

export function IconType({ size = 24 }) {
  return (<svg {...svgProps(size)}><polyline points="4,7 4,4 20,4 20,7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/></svg>);
}

export function IconSliders({ size = 24 }) {
  return (<svg {...svgProps(size)}><line x1="21" y1="4" x2="14" y2="4"/><line x1="10" y1="4" x2="3" y2="4"/><line x1="21" y1="12" x2="12" y2="12"/><line x1="8" y1="12" x2="3" y2="12"/><line x1="21" y1="20" x2="16" y2="20"/><line x1="12" y1="20" x2="3" y2="20"/><line x1="14" y1="2" x2="14" y2="6"/><line x1="8" y1="10" x2="8" y2="14"/><line x1="16" y1="18" x2="16" y2="22"/></svg>);
}
