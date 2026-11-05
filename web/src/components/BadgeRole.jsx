import React from 'react';
import { IconFeather, IconShield } from './Icons.jsx';
const BADGE_CONFIG = { dev: { label: 'Developer', icon: IconFeather }, mod: { label: 'Moderator', icon: IconShield } };
export default function BadgeRole({ role }) {
  const config = BADGE_CONFIG[role];
  if (!config) return null;
  const Icon = config.icon;
  return <span className={`badge-role ${role}`} title={config.label}><Icon size={10}/><span className="badge-label">{config.label}</span></span>;
}
