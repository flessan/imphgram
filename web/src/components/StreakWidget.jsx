import React from 'react';
import { IconFlame, IconTrophy } from './Icons.jsx';

export default function StreakWidget({ streaks }) {
  if (!streaks) return null;
  const { current = 0, longest = 0 } = streaks;
  if (current === 0 && longest === 0) return null;

  const flameCount = Math.min(5, Math.floor(current / 3) + 1);
  const flames = Array.from({ length: flameCount }, (_, index) => <IconFlame key={index} size={17}/>);

  return (
    <div className="streak-row">
      {current > 0 && (
        <span className="streak-badge" title={`${current} hari berturut-turut memposting`}>
          {flames} {current} hari streak
        </span>
      )}
      {longest > 0 && (
        <span className="streak-badge-secondary" title="Streak terpanjang">
          <IconTrophy size={14}/> Terpanjang: {longest}h
        </span>
      )}
    </div>
  );
}
