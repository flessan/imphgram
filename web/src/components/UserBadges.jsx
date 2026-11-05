import React from 'react';
import { IconSeedling, IconFeather, IconBookOpen, IconTrophy, IconStar, IconFlame, IconGlobe, IconBolt } from './Icons.jsx';
const BADGE_DEFS = [
  { id: 'newcomer', label: 'Pendatang Baru', icon: IconSeedling, condition: (s) => s.postsCount >= 1 },
  { id: 'contributor', label: 'Kontributor', icon: IconFeather, condition: (s) => s.postsCount >= 10 },
  { id: 'storyteller', label: 'Pencerita', icon: IconBookOpen, condition: (s) => s.postsCount >= 50 },
  { id: 'veteran', label: 'Veteran', icon: IconTrophy, condition: (s) => s.postsCount >= 200 },
  { id: 'legend', label: 'Legenda', icon: IconStar, condition: (s) => s.postsCount >= 500 },
  { id: 'popular', label: 'Populer', icon: IconFlame, condition: (s) => s.followersCount >= 50 },
  { id: 'social', label: 'Sosialita', icon: IconGlobe, condition: (s) => s.followersCount >= 200 },
  { id: 'streak', label: 'Konsisten', icon: IconBolt, condition: (s, streaks) => (streaks?.longest || 0) >= 7 },
];
export default function UserBadges({ profile }) {
  if (!profile) return null;
  const stats = { postsCount: profile.postsCount || profile.stats?.postsCount || 0, followersCount: profile.followersCount || profile.stats?.followersCount || 0 };
  const earned = BADGE_DEFS.filter((badge) => badge.condition(stats, profile.streaks || {}));
  if (!earned.length) return null;
  return <div className="user-badges-row" aria-label="Lencana pencapaian">{earned.map(({ id, label, icon: Icon }) => <span key={id} className={`user-badge badge-${id}`} title={label}><Icon size={12}/>{label}</span>)}</div>;
}
