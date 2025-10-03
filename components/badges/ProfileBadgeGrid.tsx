import React from 'react';
import { BADGE_CATALOG } from '../../badges/catalog';
import { loadBadgeStore } from '../../badges/store';

const ProfileBadgeGrid: React.FC = () => {
  const earned = loadBadgeStore().earned.map(e => e.id);
  
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
      {BADGE_CATALOG.map(b => {
        const got = earned.includes(b.id);
        return (
          <div key={b.id} className={`overflow-hidden border rounded-lg ${got ? 'border-emerald-400/40 bg-white/5' : 'border-zinc-800 bg-black/20'}`}>
            <div className="p-4 flex flex-col items-center">
              <div className={`aspect-square w-full rounded-xl bg-black/30 grid place-items-center`}>
                <img src={b.iconUrl} alt={b.title}
                     className={`w-3/4 h-3/4 object-contain transition-opacity ${got ? '' : 'opacity-25 grayscale'}`} />
              </div>
              <div className="mt-3 text-center">
                <div className="text-sm font-semibold">{b.title}</div>
                <div className="text-xs text-zinc-400">{b.description}</div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default ProfileBadgeGrid;