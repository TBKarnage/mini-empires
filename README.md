# Mini Empires (`mini-empires`)

Classic *Age of Empires II*-inspired 2D dimetric isometric real-time strategy PWA for iPad, phone, and desktop, built for `https://games.burks.pro/mini-empires/`.

## Core Features
- **2:1 Dimetric Isometric World (`64×32` tiles):** Grass, Dirt, Sand, Water, Walkable Shallows, and stepped Elevation (`+25%` high-ground / `-25%` uphill damage modifiers).
- **3-State Fog of War & Diamond Minimap:** Unexplored black, Explored shroud, and live Line-of-Sight with quick-jump minimap navigation.
- **Resource Economy:** Wood, Food, Gold, Stone, Villager carry capacity, drop-off camps (Town Center, Mill, Lumber Camp, Mining Camp), renewable Farms, and Market commodity trading.
- **Full 4-Age Progression & Tech Tree:** Dark, Feudal, Castle, and Imperial Ages with 18 buildings, 10 unit lines, and 20 technologies.
- **Armor-Class Counter Combat:** Spearmen/Pikemen vs. Cavalry, Skirmishers vs. Archers, Knights/Champions vs. Skirmishers, Monks healing allies, and Mangonels/Trebuchets vs. fortifications.
- **Single-Player AI Skirmish:** Selectable **Easy**, **Normal**, and **Hard** AI opponents, Save/Resume skirmish state, Base64 backup codes, and 1–3 Star Ratings.
- **Platform Standard Features:** Native `← Hub` navigation, single-tap Settings gear modal, Kid-Guided **Bugs & Ideas** reporter with Voice-to-Text, and PIN-locked Parent Area.

## Development & Verification
```bash
npm install
npm run test    # Vitest RTS engine unit tests
npm run lint    # Oxlint
npm run build   # TypeScript check + Vite PWA subpath build (base: './')
```

## Docker Build
```bash
docker build \
  --build-arg VITE_PARENT_WEBHOOK_URL="" \
  --build-arg VITE_PARENT_EMAIL="" \
  -t mini-empires:latest .
```
