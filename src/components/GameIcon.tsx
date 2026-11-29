import type { CSSProperties } from 'react';
import type { BuildingType, TechId, UnitType } from '../engine/types';

export type GameIconName =
  | 'wood'
  | 'food'
  | 'gold'
  | 'stone'
  | 'pop'
  | 'crown'
  | 'idle_villager'
  | 'tech_tree'
  | 'save'
  | 'check'
  | 'pause'
  | 'play'
  | 'settings'
  | 'hub'
  | 'pan'
  | 'box_select'
  | 'zoom_in'
  | 'zoom_out'
  | 'close'
  | 'home'
  | 'map'
  | 'lock'
  | 'star'
  | 'star_empty'
  | 'sword'
  | 'shield'
  | 'flame'
  | 'anchor'
  | 'stop'
  | 'economy'
  | 'military'
  | 'sound_on'
  | 'sound_off'
  | 'music'
  | 'grid'
  | 'bug'
  | 'idea'
  | 'trophy'
  | 'bolt'
  | 'tree'
  | 'mountain'
  | 'help'
  | BuildingType
  | UnitType
  | TechId;

interface GameIconProps {
  name: GameIconName;
  size?: number;
  className?: string;
  style?: CSSProperties;
}

function renderPaths(name: GameIconName) {
  switch (name) {
    /* ===== RESOURCES ===== */
    case 'wood':
      return (
        <>
          <rect x="3" y="13" width="18" height="6" rx="2.5" fill="#9a5b2c" stroke="#451a03" strokeWidth="1.4" />
          <ellipse cx="19" cy="16" rx="2" ry="3" fill="#deb887" stroke="#451a03" strokeWidth="1.2" />
          <rect x="5" y="7" width="14" height="5.5" rx="2.2" fill="#b46a34" stroke="#451a03" strokeWidth="1.4" />
          <ellipse cx="17.2" cy="9.8" rx="1.8" ry="2.7" fill="#ecd0a5" stroke="#451a03" strokeWidth="1.2" />
        </>
      );
    case 'food':
      return (
        <>
          <path d="M12 21V9" stroke="#ca8a04" strokeWidth="2.2" strokeLinecap="round" />
          <ellipse cx="9" cy="13" rx="3" ry="1.8" transform="rotate(-35 9 13)" fill="#facc15" />
          <ellipse cx="15" cy="13" rx="3" ry="1.8" transform="rotate(35 15 13)" fill="#eab308" />
          <ellipse cx="9.2" cy="8.5" rx="2.8" ry="1.7" transform="rotate(-35 9.2 8.5)" fill="#fde047" />
          <ellipse cx="14.8" cy="8.5" rx="2.8" ry="1.7" transform="rotate(35 14.8 8.5)" fill="#facc15" />
          <ellipse cx="12" cy="5.2" rx="2" ry="3" fill="#fef08a" />
        </>
      );
    case 'gold':
      return (
        <>
          <circle cx="12" cy="12" r="8.5" fill="#eab308" stroke="#854d0e" strokeWidth="1.6" />
          <circle cx="12" cy="12" r="5.6" fill="#fde047" stroke="#b45309" strokeWidth="1.1" />
          <path d="M12 8.5l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.2-2.4 1.2.5-2.6-1.9-1.8 2.6-.4z" fill="#b45309" />
        </>
      );
    case 'stone':
      return (
        <>
          <polygon points="4,16 7,7 16,6 20,13 17,19 7,19" fill="#94a3b8" stroke="#334155" strokeWidth="1.5" strokeLinejoin="round" />
          <polygon points="7,7 16,6 14,13 5,14" fill="#cbd5e1" />
          <polygon points="14,13 20,13 17,19 11,19" fill="#64748b" />
        </>
      );
    case 'pop':
      return (
        <>
          <circle cx="9" cy="8" r="3.2" fill="#93c5fd" />
          <path d="M3.5 19c0-3.2 2.4-5.2 5.5-5.2s5.5 2 5.5 5.2" fill="#60a5fa" />
          <circle cx="16.2" cy="9.2" r="2.6" fill="#bfdbfe" />
          <path d="M13 19c.4-2.5 2-4.1 4.2-4.1 2 0 3.5 1.4 3.8 4.1" fill="#3b82f6" />
        </>
      );

    /* ===== TOP BAR & CONTROLS ===== */
    case 'crown':
    case 'age_imperial':
    case 'paladin':
      return (
        <>
          <path d="M3.5 17.5L5.2 7.5l4.4 4.2L12 5.5l2.4 6.2 4.4-4.2 1.7 10z" fill="#facc15" stroke="#854d0e" strokeWidth="1.5" strokeLinejoin="round" />
          <rect x="4" y="17.5" width="16" height="2.6" rx="1" fill="#eab308" stroke="#854d0e" strokeWidth="1.2" />
          <circle cx="12" cy="13.5" r="1.4" fill="#dc2626" />
        </>
      );
    case 'idle_villager':
    case 'villager':
      return (
        <>
          <path d="M5 19l9.5-9.5" stroke="#d6a36c" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M10.5 5.5c3.5-.5 6.8 1.2 8.2 4.2l-2.6 1.5c-1-2-3.2-3.2-5.6-3z" fill="#e2e8f0" stroke="#475569" strokeWidth="1.3" strokeLinejoin="round" />
        </>
      );
    case 'tech_tree':
    case 'university':
      return (
        <>
          <path d="M6 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="#f3d689" stroke="#78502b" strokeWidth="1.5" />
          <path d="M8 9h8M8 12.5h8M8 16h5" stroke="#5c3a21" strokeWidth="1.6" strokeLinecap="round" />
        </>
      );
    case 'save':
      return (
        <>
          <path d="M5 4h11l3 3v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" fill="#60a5fa" stroke="#1e3a8a" strokeWidth="1.5" />
          <rect x="8" y="4.5" width="7" height="5" rx="0.8" fill="#e2e8f0" />
          <rect x="8" y="13" width="8" height="6" rx="1" fill="#f8fafc" />
        </>
      );
    case 'check':
      return (
        <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#4ade80" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      );
    case 'pause':
      return (
        <>
          <rect x="6" y="5" width="4.2" height="14" rx="1.2" fill="#f7efe0" />
          <rect x="13.8" y="5" width="4.2" height="14" rx="1.2" fill="#f7efe0" />
        </>
      );
    case 'play':
      return <polygon points="7,5 19.5,12 7,19" fill="#4ade80" stroke="#166534" strokeWidth="1.3" strokeLinejoin="round" />;
    case 'settings':
      return (
        <>
          <circle cx="12" cy="12" r="3.4" fill="none" stroke="#f3d689" strokeWidth="2.1" />
          <path
            d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4L18 18M18 6l-1.6 1.6M7.6 16.4L6 18"
            stroke="#f3d689"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </>
      );
    case 'hub':
      return (
        <path d="M15 6l-6 6 6 6M9 12h10" fill="none" stroke="#f7efe0" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      );
    case 'pan':
      return (
        <path
          d="M12 3v18M3 12h18M12 3l-2.5 2.8M12 3l2.5 2.8M12 21l-2.5-2.8M12 21l2.5-2.8M3 12l2.8-2.5M3 12l2.8 2.5M21 12l-2.8-2.5M21 12l-2.8 2.5"
          fill="none"
          stroke="#f3d689"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    case 'box_select':
      return (
        <>
          <rect x="4" y="4" width="16" height="16" rx="2" fill="rgba(74,222,128,0.18)" stroke="#4ade80" strokeWidth="2" strokeDasharray="3.5 2.5" />
          <circle cx="12" cy="12" r="2.2" fill="#86efac" />
        </>
      );
    case 'zoom_in':
      return (
        <path d="M12 5v14M5 12h14" fill="none" stroke="#f7efe0" strokeWidth="2.6" strokeLinecap="round" />
      );
    case 'zoom_out':
      return (
        <path d="M5 12h14" fill="none" stroke="#f7efe0" strokeWidth="2.6" strokeLinecap="round" />
      );
    case 'close':
      return (
        <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="#f7efe0" strokeWidth="2.4" strokeLinecap="round" />
      );
    case 'home':
    case 'town_center':
      return (
        <>
          <polygon points="3,10.5 12,4 21,10.5" fill="#3b82f6" stroke="#1e3a8a" strokeWidth="1.3" strokeLinejoin="round" />
          <rect x="5" y="10.5" width="14" height="9" fill="#d6c09e" stroke="#5c4630" strokeWidth="1.3" />
          <rect x="10" y="13.5" width="4" height="6" fill="#452c16" />
          <path d="M12 4V1.8M12 2l3.5 1.1L12 4.2" stroke="#facc15" fill="#facc15" strokeWidth="1" />
        </>
      );
    case 'map':
      return (
        <>
          <polygon points="3,6 9,4 15,6.5 21,4.5 21,18 15,20 9,17.5 3,19.5" fill="#d9b97e" stroke="#685038" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M9 4v13.5M15 6.5V20" stroke="#78502b" strokeWidth="1.3" />
          <circle cx="12" cy="11.5" r="2" fill="#2563eb" />
        </>
      );
    case 'lock':
      return (
        <>
          <path d="M8 10V7.5a4 4 0 0 1 8 0V10" fill="none" stroke="#cbd5e1" strokeWidth="2" strokeLinecap="round" />
          <rect x="6" y="10" width="12" height="9.5" rx="2" fill="#eab308" stroke="#854d0e" strokeWidth="1.4" />
        </>
      );
    case 'star':
      return (
        <path d="M12 3l2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1-4.4-4.3 6.1-.9z" fill="#facc15" stroke="#a16207" strokeWidth="1.3" strokeLinejoin="round" />
      );
    case 'star_empty':
      return (
        <path d="M12 3l2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1-4.4-4.3 6.1-.9z" fill="rgba(250,204,21,0.16)" stroke="#78502b" strokeWidth="1.3" strokeLinejoin="round" />
      );
    case 'help':
      return (
        <>
          <circle cx="12" cy="12" r="9.2" fill="#3b2d1f" stroke="#e2b857" strokeWidth="1.7" />
          <path
            d="M9.6 9.3a2.6 2.6 0 0 1 5 .8c0 1.7-2.6 2.1-2.6 3.7"
            fill="none"
            stroke="#f3d689"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <circle cx="12" cy="17.2" r="1.2" fill="#f3d689" />
        </>
      );

    /* ===== COMMANDS & STANCES ===== */
    case 'sword':
    case 'military':
    case 'militia':
    case 'barracks':
    case 'forging':
    case 'iron_casting':
    case 'man_at_arms':
      return (
        <>
          <path d="M5 19l12-12M14 5l5 5M7.5 13.5l3 3" stroke="#e2e8f0" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M19 19L7 7" stroke="#cbd5e1" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M4.5 16.5l3 3M16.5 19.5l3-3" stroke="#f59e0b" strokeWidth="2.2" strokeLinecap="round" />
        </>
      );
    case 'shield':
    case 'knight':
    case 'age_feudal':
    case 'scale_mail':
    case 'chain_mail':
    case 'padded_archer_armor':
      return (
        <>
          <path d="M12 3l7 3v5.5c0 4.6-3 7.8-7 9.5-4-1.7-7-4.9-7-9.5V6z" fill="#3b82f6" stroke="#e2e8f0" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M12 6.5v10.5M8 10.5h8" stroke="#facc15" strokeWidth="1.8" strokeLinecap="round" />
        </>
      );
    case 'flame':
      return (
        <path d="M12 3c2.5 3 5.5 5.8 5.5 10a5.5 5.5 0 1 1-11 0c0-2.6 1.5-4.7 2.8-6.4.2 1.8 1.2 2.9 2.2 2.9-.5-2.1-.3-4.6.5-6.5z" fill="#f97316" stroke="#fde047" strokeWidth="1.2" strokeLinejoin="round" />
      );
    case 'anchor':
      return (
        <>
          <circle cx="12" cy="6" r="2.2" fill="none" stroke="#93c5fd" strokeWidth="1.8" />
          <path d="M12 8.2V19M8 11.5h8M6 15.5a6 6 0 0 0 12 0" fill="none" stroke="#93c5fd" strokeWidth="2" strokeLinecap="round" />
        </>
      );
    case 'stop':
      return (
        <>
          <polygon points="8,3.5 16,3.5 20.5,8 20.5,16 16,20.5 8,20.5 3.5,16 3.5,8" fill="#dc2626" stroke="#fecaca" strokeWidth="1.5" />
          <rect x="8" y="10.8" width="8" height="2.4" rx="1" fill="#fff" />
        </>
      );
    case 'economy':
    case 'house':
      return (
        <>
          <polygon points="4,11.5 12,5 20,11.5" fill="#d97706" stroke="#78350f" strokeWidth="1.4" strokeLinejoin="round" />
          <rect x="6" y="11.5" width="12" height="8" fill="#e5d6bc" stroke="#5c4630" strokeWidth="1.3" />
          <rect x="10.2" y="14" width="3.6" height="5.5" fill="#6b4423" />
        </>
      );

    /* ===== BUILDINGS ===== */
    case 'mill':
      return (
        <>
          <polygon points="8,19 10,9 14,9 16,19" fill="#d6c09e" stroke="#5c4630" strokeWidth="1.3" />
          <polygon points="9,9 12,5 15,9" fill="#b45309" />
          <path d="M5 5l14 10M19 5L5 15" stroke="#fef3c7" strokeWidth="2.1" strokeLinecap="round" />
          <circle cx="12" cy="10" r="1.8" fill="#92400e" />
        </>
      );
    case 'lumber_camp':
      return (
        <>
          <polygon points="3,10 12,5 21,10" fill="#92400e" stroke="#451a03" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M6 10v9M18 10v9" stroke="#78350f" strokeWidth="2" />
          <rect x="8" y="14" width="8" height="4.5" rx="1.5" fill="#b46a34" stroke="#451a03" strokeWidth="1.1" />
          <circle cx="15" cy="16.2" r="1.6" fill="#ecd0a5" />
        </>
      );
    case 'mining_camp':
      return (
        <>
          <path d="M5 19L12 5l7 14" fill="none" stroke="#b46a34" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M8.5 12h7" stroke="#b46a34" strokeWidth="2" />
          <polygon points="7,19 9,14 15,14 17,19" fill="#eab308" stroke="#78350f" strokeWidth="1.2" />
        </>
      );
    case 'farm':
      return (
        <>
          <polygon points="12,4 21,12 12,20 3,12" fill="#78502b" stroke="#451a03" strokeWidth="1.4" />
          <path d="M7 10.5l6.5 6.5M9.5 8l6.5 6.5M12 6.5l5.5 5.5" stroke="#facc15" strokeWidth="1.8" strokeLinecap="round" />
        </>
      );
    case 'palisade_wall':
      return (
        <>
          <path d="M5 19V8l1.8-2.5L8.5 8v11M10.2 19V7l1.8-2.5L13.8 7v12M15.5 19V8l1.8-2.5L19 8v11" fill="#9a5b2c" stroke="#451a03" strokeWidth="1.2" />
          <path d="M4 13h16" stroke="#d6a36c" strokeWidth="2" />
        </>
      );
    case 'stone_wall':
    case 'masonry':
      return (
        <>
          <path d="M4 8h3v2.5h3V8h4v2.5h3V8h3v11H4z" fill="#94a3b8" stroke="#334155" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M4 14h16M10 14v5M16 14v5" stroke="#475569" strokeWidth="1.2" />
        </>
      );
    case 'archery_range':
    case 'archer':
    case 'crossbowman':
    case 'fletching':
    case 'bodkin_arrow':
      return (
        <>
          <path d="M7 5c5.5 2 5.5 12 0 14" fill="none" stroke="#d97706" strokeWidth="2.3" strokeLinecap="round" />
          <line x1="7" y1="5.5" x2="7" y2="18.5" stroke="#e5d6bc" strokeWidth="1.2" />
          <path d="M5 12h14M15.5 9l3.5 3-3.5 3" fill="none" stroke="#f8fafc" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case 'stable':
    case 'scout':
      return (
        <>
          <path d="M6 18c.5-4.5 2.5-7 5-8l2-4.5 3 1.5 2.5 2.5-1.5 2.5-3-1-1 3.5 1.5 3.5H6z" fill="#c27c44" stroke="#5c3317" strokeWidth="1.4" strokeLinejoin="round" />
          <circle cx="15.2" cy="8.5" r="0.9" fill="#1c150e" />
        </>
      );
    case 'blacksmith':
      return (
        <>
          <path d="M4 11h16l-2.5 4H7.5z" fill="#94a3b8" stroke="#1e293b" strokeWidth="1.4" strokeLinejoin="round" />
          <rect x="8.5" y="15" width="7" height="3.8" fill="#64748b" stroke="#1e293b" strokeWidth="1.2" />
          <circle cx="17" cy="7.5" r="2.6" fill="#f97316" />
          <circle cx="17" cy="7.5" r="1.2" fill="#fde047" />
        </>
      );
    case 'market':
      return (
        <>
          <path d="M4 10l2-5h12l2 5z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.3" />
          <path d="M8 5l-1 5M12 5v5M16 5l1 5" stroke="#fef3c7" strokeWidth="1.8" />
          <rect x="5.5" y="10" width="13" height="8.5" fill="#d6c09e" stroke="#5c4630" strokeWidth="1.3" />
          <rect x="8" y="13" width="8" height="3.5" fill="#eab308" />
        </>
      );
    case 'watch_tower':
      return (
        <>
          <path d="M7 6h2.5v2h5V6H17v4h-1.2l1.2 9.5H7L8.2 10H7z" fill="#94a3b8" stroke="#334155" strokeWidth="1.4" strokeLinejoin="round" />
          <rect x="11" y="11.5" width="2" height="3.5" fill="#1e293b" />
        </>
      );
    case 'castle':
    case 'age_castle':
      return (
        <>
          <path d="M4 7h3v3h2.5V6h5v4H17V7h3v12H4z" fill="#cbd5e1" stroke="#334155" strokeWidth="1.4" strokeLinejoin="round" />
          <rect x="10" y="13.5" width="4" height="5.5" rx="1.5" fill="#1e293b" />
          <polygon points="9.5,6 12,2.5 14.5,6" fill="#3b82f6" />
        </>
      );
    case 'siege_workshop':
    case 'mangonel':
      return (
        <>
          <circle cx="8" cy="16.5" r="3" fill="#92400e" stroke="#451a03" strokeWidth="1.4" />
          <circle cx="16.5" cy="16.5" r="3" fill="#92400e" stroke="#451a03" strokeWidth="1.4" />
          <rect x="6" y="12.5" width="12.5" height="3" fill="#b46a34" />
          <path d="M12 13L18 5.5" stroke="#d6a36c" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="18.2" cy="5.5" r="2.4" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
        </>
      );
    case 'monastery':
    case 'monk':
      return (
        <>
          <path d="M12 3.5v16.5M7 9h10" stroke="#facc15" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="12" cy="9" r="1.4" fill="#fef08a" />
        </>
      );

    /* ===== EXTRA UNITS & TECHS ===== */
    case 'spearman':
    case 'pikeman':
      return (
        <>
          <path d="M6 19L17 6" stroke="#d6a36c" strokeWidth="2.2" strokeLinecap="round" />
          <polygon points="18.5,4 18,9.5 14,6.5" fill="#e2e8f0" stroke="#475569" strokeWidth="1.1" />
        </>
      );
    case 'skirmisher':
    case 'arbalest':
      return (
        <>
          <circle cx="12" cy="12" r="7.5" fill="#dc2626" stroke="#f8fafc" strokeWidth="1.4" />
          <circle cx="12" cy="12" r="4.5" fill="#f8fafc" />
          <circle cx="12" cy="12" r="2" fill="#dc2626" />
        </>
      );
    case 'trebuchet':
      return (
        <>
          <path d="M5 19l5-10 5 10M4 19h14" fill="none" stroke="#b46a34" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M7 10L19 4.5" stroke="#e5d6bc" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="19" cy="4.5" r="2" fill="#f97316" />
        </>
      );
    case 'loom':
      return (
        <>
          <rect x="7.5" y="6" width="9" height="12" rx="2" fill="#60a5fa" stroke="#1e3a8a" strokeWidth="1.4" />
          <path d="M7.5 9.5h9M7.5 12.5h9M7.5 15.5h9" stroke="#bfdbfe" strokeWidth="1.3" />
          <rect x="6" y="4.5" width="12" height="2" rx="1" fill="#d6a36c" />
          <rect x="6" y="17.5" width="12" height="2" rx="1" fill="#d6a36c" />
        </>
      );
    case 'wheelbarrow':
      return (
        <>
          <circle cx="12" cy="12" r="7.2" fill="none" stroke="#e2b857" strokeWidth="2.2" />
          <path d="M12 5v14M5 12h14M7 7l10 10M17 7L7 17" stroke="#c89b3c" strokeWidth="1.4" />
          <circle cx="12" cy="12" r="2" fill="#f3d689" />
        </>
      );
    case 'champion':
    case 'trophy':
      return (
        <>
          <path d="M7 5h10v5a5 5 0 0 1-10 0V5z" fill="#facc15" stroke="#854d0e" strokeWidth="1.4" />
          <path d="M12 15v3.5M8.5 19h7" stroke="#eab308" strokeWidth="2.2" strokeLinecap="round" />
        </>
      );
    case 'chemistry':
      return (
        <>
          <path d="M9.5 4h5M10.5 4v5.5L6.5 17a2 2 0 0 0 1.8 2.8h7.4a2 2 0 0 0 1.8-2.8l-4-7.5V4" fill="#f97316" stroke="#fde047" strokeWidth="1.5" strokeLinejoin="round" />
        </>
      );
    case 'sound_on':
      return (
        <>
          <polygon points="4,9 8.5,9 13,5.5 13,18.5 8.5,15 4,15" fill="#f3d689" />
          <path d="M16 9a4.5 4.5 0 0 1 0 6M18.5 6.8a7.5 7.5 0 0 1 0 10.4" fill="none" stroke="#f3d689" strokeWidth="1.8" strokeLinecap="round" />
        </>
      );
    case 'sound_off':
      return (
        <>
          <polygon points="4,9 8.5,9 13,5.5 13,18.5 8.5,15 4,15" fill="#94a3b8" />
          <path d="M16 9l5 6M21 9l-5 6" stroke="#f87171" strokeWidth="2" strokeLinecap="round" />
        </>
      );
    case 'music':
      return (
        <>
          <path d="M10 17V6.5l8-1.5v10.5" fill="none" stroke="#f3d689" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="8" cy="17" r="2.4" fill="#f3d689" />
          <circle cx="16" cy="15.5" r="2.4" fill="#f3d689" />
        </>
      );
    case 'grid':
      return (
        <path d="M4 4h16v16H4zM4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16" fill="none" stroke="#f3d689" strokeWidth="1.6" />
      );
    case 'bug':
      return (
        <>
          <ellipse cx="12" cy="13" rx="4.5" ry="5.5" fill="#ef4444" stroke="#fef2f2" strokeWidth="1.2" />
          <circle cx="12" cy="6.8" r="2.2" fill="#1c150e" stroke="#f7efe0" strokeWidth="1.1" />
          <path d="M7.5 11H4.5M19.5 11h-3M7.5 15H4.5M19.5 15h-3" stroke="#f7efe0" strokeWidth="1.6" strokeLinecap="round" />
        </>
      );
    case 'idea':
      return (
        <>
          <path d="M9 15.5c-1.8-1.2-3-3.1-3-5.2a6 6 0 1 1 12 0c0 2.1-1.2 4-3 5.2V17H9z" fill="#fde047" stroke="#a16207" strokeWidth="1.4" />
          <path d="M9.5 19.5h5" stroke="#cbd5e1" strokeWidth="2" strokeLinecap="round" />
        </>
      );
    case 'bolt':
      return (
        <polygon points="13.5,3 6,13 11.5,13 10.5,21 18,11 12.5,11" fill="#facc15" stroke="#854d0e" strokeWidth="1.2" strokeLinejoin="round" />
      );
    case 'tree':
      return (
        <>
          <rect x="10.8" y="15" width="2.4" height="5" fill="#78350f" />
          <polygon points="12,3.5 18.5,11 15.5,11 19.5,16 4.5,16 8.5,11 5.5,11" fill="#22c55e" stroke="#14532d" strokeWidth="1.2" strokeLinejoin="round" />
        </>
      );
    case 'mountain':
      return (
        <>
          <polygon points="3,19 10,6 15,14 17.5,10 21,19" fill="#94a3b8" stroke="#334155" strokeWidth="1.3" strokeLinejoin="round" />
          <polygon points="10,6 12.2,10 10,9 7.8,10" fill="#f8fafc" />
        </>
      );
    default:
      return <circle cx="12" cy="12" r="6" fill="#e2b857" />;
  }
}

export function GameIcon({ name, size = 16, className, style }: GameIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className={className ? `game-icon ${className}` : 'game-icon'}
      style={{ flexShrink: 0, display: 'inline-block', verticalAlign: 'middle', ...style }}
    >
      {renderPaths(name)}
    </svg>
  );
}
