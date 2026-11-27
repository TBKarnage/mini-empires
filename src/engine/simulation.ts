import { updateAI } from './aiController';
import {
  computeArmorClassDamage,
  getEffectiveBuildingStats,
  getEffectiveUnitStats,
} from './combat';
import {
  commandUnitsBuildOrFarm,
  commandUnitsGatherNode,
  commandUnitsMove,
} from './commands';
import { BUILDING_DEFS, TECH_DEFS, UNIT_DEFS } from './data';
import { updateFogOfWar } from './fogOfWar';
import { recalcPlayerPop } from './mapGen';
import { findNearestWalkableAround, findPath, getTile, isTileWalkable } from './pathfinding';
import type {
  BuildingEntity,
  GameState,
  PlayerId,
  ResourceNode,
  ResourceType,
  SimSoundEvent,
  TechId,
  UnitEntity,
} from './types';

function addFloatingText(
  state: GameState,
  x: number,
  y: number,
  text: string,
  color: string,
  ttl = 1.1
): void {
  if (state.floatingEffects.length > 40) state.floatingEffects.shift();
  state.floatingEffects.push({
    id: state.nextEntityId++,
    x,
    y,
    text,
    color,
    ttl,
    maxTtl: ttl,
  });
}

function getElevationAt(state: GameState, x: number, y: number): number {
  const t = getTile(state, Math.floor(x), Math.floor(y));
  return t ? t.elevation : 0;
}

function distToBuildingEdge(x: number, y: number, b: BuildingEntity): number {
  const clampedX = Math.max(b.gx, Math.min(b.gx + b.size, x));
  const clampedY = Math.max(b.gy, Math.min(b.gy + b.size, y));
  return Math.hypot(x - clampedX, y - clampedY);
}

function findNearestDropoff(
  state: GameState,
  owner: PlayerId,
  resType: ResourceType,
  fromX: number,
  fromY: number
): BuildingEntity | null {
  let best: BuildingEntity | null = null;
  let bestDist = Infinity;
  for (const b of state.buildings) {
    if (b.owner !== owner || b.hp <= 0 || !b.completed) continue;
    const drops = BUILDING_DEFS[b.type].dropoffTypes;
    if (!drops || !drops.includes(resType)) continue;
    const d = distToBuildingEdge(fromX, fromY, b);
    if (d < bestDist) {
      bestDist = d;
      best = b;
    }
  }
  return best;
}

function findReplacementResource(
  state: GameState,
  resType: ResourceType,
  nearX: number,
  nearY: number,
  maxDist = 9
): ResourceNode | null {
  let best: ResourceNode | null = null;
  let bestDist = maxDist;
  for (const r of state.resources) {
    if (r.amount <= 0 || r.type !== resType) continue;
    const d = Math.hypot(r.gx - nearX, r.gy - nearY);
    if (d < bestDist) {
      bestDist = d;
      best = r;
    }
  }
  return best;
}

function applyTechCompletion(
  state: GameState,
  owner: PlayerId,
  techId: TechId,
  events: SimSoundEvent[]
): void {
  const player = state.players[owner];
  if (!player.researched.includes(techId)) {
    player.researched.push(techId);
  }
  const def = TECH_DEFS[techId];
  if (def.advancesToAge) {
    player.age = def.advancesToAge;
    if (def.advancesToAge === 'feudal') player.stats.feudalTimeSec = Math.round(state.elapsedSeconds);
    if (def.advancesToAge === 'castle') player.stats.castleTimeSec = Math.round(state.elapsedSeconds);
    if (def.advancesToAge === 'imperial') player.stats.imperialTimeSec = Math.round(state.elapsedSeconds);
    if (owner === 1) {
      events.push('age_advance');
      state.alertMessage = `👑 Welcome to the ${def.advancesToAge.toUpperCase()} AGE!`;
      state.alertTimer = 5.0;
    } else {
      state.alertMessage = `⚠️ Crimson Empire advanced to ${def.advancesToAge.toUpperCase()} AGE!`;
      state.alertTimer = 4.0;
    }
  } else if (owner === 1) {
    events.push('unit_ready');
    state.alertMessage = `📜 Researched ${def.name}!`;
    state.alertTimer = 3.2;
  }

  // Refresh existing units' and buildings' maxHp proportionally
  for (const u of state.units) {
    if (u.owner !== owner || u.hp <= 0) continue;
    const newMax = getEffectiveUnitStats(u.type, player).maxHp;
    if (newMax > u.maxHp) {
      u.hp += newMax - u.maxHp;
      u.maxHp = newMax;
    }
  }
  for (const b of state.buildings) {
    if (b.owner !== owner || b.hp <= 0) continue;
    const newMax = getEffectiveBuildingStats(b.type, player).maxHp;
    if (newMax > b.maxHp) {
      b.hp += newMax - b.maxHp;
      b.maxHp = newMax;
    }
  }
}

function moveAlongPath(state: GameState, u: UnitEntity, speed: number, dt: number): boolean {
  if (u.path.length === 0) {
    const dx = u.targetX - u.x;
    const dy = u.targetY - u.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= 0.14) {
      u.vx = 0;
      u.vy = 0;
      return true;
    }
    const step = Math.min(dist, speed * dt);
    const nx = u.x + (dx / dist) * step;
    const ny = u.y + (dy / dist) * step;
    if (isTileWalkable(state, Math.floor(nx), Math.floor(ny))) {
      u.x = nx;
      u.y = ny;
      u.facing = Math.atan2(dy, dx);
    }
    return dist - step <= 0.15;
  }

  const wp = u.path[0];
  const wx = wp.gx + 0.5;
  const wy = wp.gy + 0.5;
  const dx = wx - u.x;
  const dy = wy - u.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= 0.18) {
    u.path.shift();
    return u.path.length === 0;
  }
  const step = Math.min(dist, speed * dt);
  u.x += (dx / dist) * step;
  u.y += (dy / dist) * step;
  u.facing = Math.atan2(dy, dx);
  return false;
}

export function stepSimulation(
  state: GameState,
  dt: number,
  revealFog: boolean,
  eventsOut: SimSoundEvent[]
): void {
  if (state.status !== 'playing' && !state.sandboxContinue) return;

  state.tick++;
  state.elapsedSeconds += dt;

  if (state.alertTimer > 0) {
    state.alertTimer = Math.max(0, state.alertTimer - dt);
    if (state.alertTimer === 0) state.alertMessage = null;
  }

  // Decay resource shake, floating text, click markers
  for (const r of state.resources) {
    if (r.shakeTimer > 0) r.shakeTimer = Math.max(0, r.shakeTimer - dt);
  }
  for (let i = state.floatingEffects.length - 1; i >= 0; i--) {
    state.floatingEffects[i].ttl -= dt;
    if (state.floatingEffects[i].ttl <= 0) state.floatingEffects.splice(i, 1);
  }
  for (let i = state.clickMarkers.length - 1; i >= 0; i--) {
    state.clickMarkers[i].ttl -= dt;
    if (state.clickMarkers[i].ttl <= 0) state.clickMarkers.splice(i, 1);
  }

  // AI step
  updateAI(state, dt);

  // Recalculate population caps
  recalcPlayerPop(state, 1);
  recalcPlayerPop(state, 2);

  // 1. Update Buildings: Production Queues & Defensive Arrow Fire
  for (const b of state.buildings) {
    if (b.hp <= 0 || !b.completed) continue;
    const ownerPlayer = state.players[b.owner];

    if (b.queue.length > 0) {
      const head = b.queue[0];
      if (head.kind === 'unit' && head.unitType) {
        const popNeeded = UNIT_DEFS[head.unitType].popCost;
        if (ownerPlayer.popUsed + popNeeded <= ownerPlayer.popCap || head.remainingTime > 0.3) {
          head.remainingTime -= dt;
        }
        if (head.remainingTime <= 0 && ownerPlayer.popUsed + popNeeded <= ownerPlayer.popCap) {
          b.queue.shift();
          const uType = head.unitType;
          const uStats = getEffectiveUnitStats(uType, ownerPlayer);
          const spawnTile =
            findNearestWalkableAround(state, b.gx, b.gy, b.size, 4) ?? {
              gx: Math.max(1, b.gx - 1),
              gy: Math.max(1, b.gy - 1),
            };
          const newUnit: UnitEntity = {
            id: state.nextEntityId++,
            owner: b.owner,
            type: uType,
            x: spawnTile.gx + 0.5,
            y: spawnTile.gy + 0.5,
            vx: 0,
            vy: 0,
            facing: Math.PI / 4,
            hp: uStats.maxHp,
            maxHp: uStats.maxHp,
            stance: uType === 'villager' ? 'defensive' : 'aggressive',
            order: 'idle',
            targetX: spawnTile.gx + 0.5,
            targetY: spawnTile.gy + 0.5,
            targetEntityId: null,
            path: [],
            pathCooldown: 0,
            attackCooldown: 0,
            gatherTimer: 0,
            carryType: null,
            carryAmount: 0,
            lastResourceType: null,
            lastGatherPos: null,
            animTime: 0,
          };
          state.units.push(newUnit);
          ownerPlayer.popUsed += popNeeded;
          ownerPlayer.stats.unitsTrained++;
          if (b.owner === 1) eventsOut.push('unit_ready');

          // Dispatch to rally point (if villager rallied onto resource or farm, start gathering!)
          const rGx = Math.round(b.rallyX);
          const rGy = Math.round(b.rallyY);
          const rallyNode = state.resources.find(
            (r) => r.amount > 0 && Math.abs(r.gx - rGx) <= 1 && Math.abs(r.gy - rGy) <= 1
          );
          if (uType === 'villager' && rallyNode) {
            commandUnitsGatherNode(state, [newUnit.id], rallyNode.id);
          } else {
            commandUnitsMove(state, [newUnit.id], b.rallyX, b.rallyY, false);
          }
        }
      } else if (head.kind === 'tech' && head.techId) {
        head.remainingTime -= dt;
        if (head.remainingTime <= 0) {
          b.queue.shift();
          applyTechCompletion(state, b.owner, head.techId, eventsOut);
        }
      }
    }

    // Defensive arrow fire (Town Center, Watch Tower, Castle)
    const bDef = BUILDING_DEFS[b.type];
    if (bDef.firesArrows) {
      b.attackCooldown = Math.max(0, b.attackCooldown - dt);
      if (b.attackCooldown <= 0) {
        const effB = getEffectiveBuildingStats(b.type, ownerPlayer);
        const cx = b.gx + b.size * 0.5;
        const cy = b.gy + b.size * 0.5;
        let closestEnemy: UnitEntity | null = null;
        let closestDist = effB.arrowRange;
        for (const u of state.units) {
          if (u.owner === b.owner || u.hp <= 0) continue;
          const d = Math.hypot(u.x - cx, u.y - cy);
          if (d <= closestDist) {
            closestDist = d;
            closestEnemy = u;
          }
        }
        if (closestEnemy) {
          b.attackCooldown = bDef.firesArrows.attackRate;
          state.projectiles.push({
            id: state.nextEntityId++,
            owner: b.owner,
            kind: 'arrow',
            startX: cx,
            startY: cy,
            x: cx,
            y: cy,
            targetX: closestEnemy.x,
            targetY: closestEnemy.y,
            targetUnitId: closestEnemy.id,
            targetBuildingId: null,
            progress: 0,
            speed: 2.8,
            arcHeight: 22,
            attacks: { pierce: effB.arrowDamage },
            splashRadius: 0,
            sourceElevation: getElevationAt(state, cx, cy) + 1,
          });
          if (b.owner === 1) eventsOut.push('arrow');
        }
      }
    }
  }

  // 2. Update Units: State Machines, Gathering, Building, Healing, Combat
  for (const u of state.units) {
    if (u.hp <= 0) continue;
    u.animTime += dt;
    u.attackCooldown = Math.max(0, u.attackCooldown - dt);
    u.pathCooldown = Math.max(0, u.pathCooldown - dt);

    const ownerPlayer = state.players[u.owner];
    const eff = getEffectiveUnitStats(u.type, ownerPlayer);
    const uDef = UNIT_DEFS[u.type];

    // Monk auto-healing behavior
    if (uDef.heals) {
      let wounded: UnitEntity | null = null;
      let bestRatio = 1.0;
      for (const ally of state.units) {
        if (ally.owner !== u.owner || ally.hp <= 0 || ally.id === u.id) continue;
        if (ally.hp >= ally.maxHp) continue;
        const d = Math.hypot(ally.x - u.x, ally.y - u.y);
        if (d <= eff.range + 2.5 && ally.hp / ally.maxHp < bestRatio) {
          bestRatio = ally.hp / ally.maxHp;
          wounded = ally;
        }
      }
      if (wounded) {
        const d = Math.hypot(wounded.x - u.x, wounded.y - u.y);
        if (d > eff.range) {
          u.targetX = wounded.x;
          u.targetY = wounded.y;
          moveAlongPath(state, u, eff.speed, dt);
        } else if (u.attackCooldown <= 0) {
          u.attackCooldown = uDef.attackRate;
          const healAmt = Math.min(8, wounded.maxHp - wounded.hp);
          wounded.hp += healAmt;
          if (u.owner === 1) {
            eventsOut.push('heal');
            addFloatingText(state, wounded.x, wounded.y, `+${healAmt}`, '#4ade80', 0.9);
          }
        }
        continue;
      }
    }

    // Auto-acquire nearby threats when idle or attack-moving
    if (
      u.type !== 'monk' &&
      u.stance !== 'stand_ground' &&
      (u.order === 'idle' || u.order === 'attack_move')
    ) {
      const scanRange =
        u.type === 'villager'
          ? 2.2
          : Math.max(eff.range + 1.5, u.stance === 'aggressive' ? 6.5 : 4.2);

      let nearestEnemy: UnitEntity | null = null;
      let nearestDist = scanRange;
      for (const other of state.units) {
        if (other.owner === u.owner || other.hp <= 0) continue;
        const d = Math.hypot(other.x - u.x, other.y - u.y);
        if (d < nearestDist) {
          nearestDist = d;
          nearestEnemy = other;
        }
      }

      if (nearestEnemy) {
        u.order = 'attack_unit';
        u.targetEntityId = nearestEnemy.id;
        u.path = findPath(state, u.x, u.y, nearestEnemy.x, nearestEnemy.y, 260);
        u.pathCooldown = 0.45;
      } else if (u.order === 'attack_move' && u.type !== 'villager') {
        // Also scan for hostile buildings while attack-moving
        let nearestBld: BuildingEntity | null = null;
        let bDist = scanRange;
        for (const b of state.buildings) {
          if (b.owner === u.owner || b.hp <= 0) continue;
          const d = distToBuildingEdge(u.x, u.y, b);
          if (d < bDist) {
            bDist = d;
            nearestBld = b;
          }
        }
        if (nearestBld) {
          u.order = 'attack_building';
          u.targetEntityId = nearestBld.id;
          const adj = findNearestWalkableAround(state, nearestBld.gx, nearestBld.gy, nearestBld.size, 3);
          if (adj) u.path = findPath(state, u.x, u.y, adj.gx, adj.gy, 260);
          u.pathCooldown = 0.5;
        }
      }
    }

    // Handle active order
    if (u.order === 'move' || u.order === 'attack_move') {
      const arrived = moveAlongPath(state, u, eff.speed, dt);
      if (arrived) {
        u.order = 'idle';
      }
    } else if (u.order === 'build' && u.type === 'villager') {
      const b = state.buildings.find((bld) => bld.id === u.targetEntityId && bld.hp > 0);
      if (!b) {
        u.order = 'idle';
        u.targetEntityId = null;
      } else if (b.completed && b.hp >= b.maxHp) {
        // Finished building! Auto-transition to farming or nearby resource gathering
        if (b.type === 'farm' && b.farmFoodRemaining > 0) {
          commandUnitsBuildOrFarm(state, [u.id], b.id);
        } else {
          const dropTypes = BUILDING_DEFS[b.type].dropoffTypes;
          if (dropTypes && dropTypes.length > 0 && b.type !== 'town_center') {
            const nearby = findReplacementResource(state, dropTypes[0], b.gx + 1, b.gy + 1, 10);
            if (nearby) {
              commandUnitsGatherNode(state, [u.id], nearby.id);
            } else {
              u.order = 'idle';
            }
          } else {
            u.order = 'idle';
          }
        }
      } else {
        const dEdge = distToBuildingEdge(u.x, u.y, b);
        if (dEdge > 1.35) {
          if (u.path.length === 0 && u.pathCooldown <= 0) {
            const adj =
              b.type === 'farm'
                ? { gx: b.gx, gy: b.gy }
                : findNearestWalkableAround(state, b.gx, b.gy, b.size, 3);
            if (adj) {
              u.targetX = adj.gx + 0.5;
              u.targetY = adj.gy + 0.5;
              u.path = findPath(state, u.x, u.y, adj.gx, adj.gy);
            }
            u.pathCooldown = 0.6;
          }
          moveAlongPath(state, u, eff.speed, dt);
        } else {
          u.facing = Math.atan2(b.gy + b.size * 0.5 - u.y, b.gx + b.size * 0.5 - u.x);
          const bDef = BUILDING_DEFS[b.type];
          if (!b.completed) {
            const rate = dt / bDef.buildTime;
            b.buildProgress = Math.min(1, b.buildProgress + rate);
            b.hp = Math.min(b.maxHp, b.hp + b.maxHp * rate * 0.92);
            if (b.buildProgress >= 1) {
              b.completed = true;
              b.hp = b.maxHp;
              ownerPlayer.stats.buildingsBuilt++;
              recalcPlayerPop(state, b.owner);
              if (b.owner === 1) eventsOut.push('build_complete');
            }
          } else if (b.hp < b.maxHp) {
            // Repair damaged building
            b.hp = Math.min(b.maxHp, b.hp + 35 * dt);
          }
        }
      }
    } else if (u.order === 'gather' && u.type === 'villager') {
      if (u.carryAmount >= eff.carryCap && u.carryType) {
        u.order = 'return_dropoff';
        u.path = [];
      } else if (u.targetEntityId !== null && u.targetEntityId < 0) {
        // Harvesting a Farm!
        const farmId = -u.targetEntityId;
        const farm = state.buildings.find(
          (b) => b.id === farmId && b.hp > 0 && b.completed && b.farmFoodRemaining > 0
        );
        if (!farm) {
          u.order = u.carryAmount > 0 ? 'return_dropoff' : 'idle';
          u.targetEntityId = null;
        } else {
          const fx = farm.gx + 1.0;
          const fy = farm.gy + 1.0;
          if (Math.hypot(u.x - fx, u.y - fy) > 1.25) {
            u.targetX = fx;
            u.targetY = fy;
            moveAlongPath(state, u, eff.speed, dt);
          } else {
            u.gatherTimer += dt;
            const farmInterval =
              u.owner === 2
                ? state.difficulty === 'easy'
                  ? 1.75
                  : state.difficulty === 'normal'
                    ? 1.15
                    : 0.9
                : 0.9;
            if (u.gatherTimer >= farmInterval) {
              u.gatherTimer = 0;
              const take = Math.min(2, farm.farmFoodRemaining, eff.carryCap - u.carryAmount);
              farm.farmFoodRemaining -= take;
              u.carryType = 'food';
              u.carryAmount += take;
              if (farm.farmFoodRemaining <= 0) {
                farm.hp = 0; // Farm exhausted
              }
              if (u.carryAmount >= eff.carryCap) {
                u.order = 'return_dropoff';
                u.path = [];
              }
            }
          }
        }
      } else {
        // Gathering natural resource node
        const node = state.resources.find((r) => r.id === u.targetEntityId && r.amount > 0);
        if (!node) {
          const nextNode =
            u.lastResourceType && u.lastGatherPos
              ? findReplacementResource(
                  state,
                  u.lastResourceType,
                  u.lastGatherPos.gx,
                  u.lastGatherPos.gy
                )
              : null;
          if (nextNode) {
            commandUnitsGatherNode(state, [u.id], nextNode.id);
          } else if (u.carryAmount > 0) {
            u.order = 'return_dropoff';
            u.path = [];
          } else {
            u.order = 'idle';
          }
        } else {
          const d = Math.hypot(u.x - (node.gx + 0.5), u.y - (node.gy + 0.5));
          if (d > 1.55) {
            if (u.path.length === 0 && u.pathCooldown <= 0) {
              const adj = findNearestWalkableAround(state, node.gx, node.gy, 1, 3);
              if (adj) {
                u.targetX = adj.gx + 0.5;
                u.targetY = adj.gy + 0.5;
                u.path = findPath(state, u.x, u.y, adj.gx, adj.gy);
              }
              u.pathCooldown = 0.6;
            }
            moveAlongPath(state, u, eff.speed, dt);
          } else {
            u.facing = Math.atan2(node.gy + 0.5 - u.y, node.gx + 0.5 - u.x);
            u.gatherTimer += dt;
            const nodeInterval =
              u.owner === 2
                ? state.difficulty === 'easy'
                  ? 1.65
                  : state.difficulty === 'normal'
                    ? 1.1
                    : 0.85
                : 0.85;
            if (u.gatherTimer >= nodeInterval) {
              u.gatherTimer = 0;
              const take = Math.min(2, node.amount, eff.carryCap - u.carryAmount);
              node.amount -= take;
              node.shakeTimer = 0.25;
              u.carryType = node.type;
              u.carryAmount += take;
              if (u.owner === 1) {
                if (node.type === 'wood') eventsOut.push('chop');
                else if (node.type === 'gold' || node.type === 'stone') eventsOut.push('mine');
              }
              if (u.carryAmount >= eff.carryCap || node.amount <= 0) {
                u.order = 'return_dropoff';
                u.path = [];
              }
            }
          }
        }
      }
    } else if (u.order === 'return_dropoff' && u.type === 'villager') {
      if (!u.carryType || u.carryAmount <= 0) {
        u.order = 'idle';
      } else {
        const dropoff = findNearestDropoff(state, u.owner, u.carryType, u.x, u.y);
        if (!dropoff) {
          u.order = 'idle';
        } else {
          const dEdge = distToBuildingEdge(u.x, u.y, dropoff);
          if (dEdge > 1.45) {
            if (u.path.length === 0 && u.pathCooldown <= 0) {
              const adj = findNearestWalkableAround(state, dropoff.gx, dropoff.gy, dropoff.size, 3);
              if (adj) {
                u.targetX = adj.gx + 0.5;
                u.targetY = adj.gy + 0.5;
                u.path = findPath(state, u.x, u.y, adj.gx, adj.gy);
              }
              u.pathCooldown = 0.6;
            }
            moveAlongPath(state, u, eff.speed, dt);
          } else {
            // Deposit carried resources!
            const amt = u.carryAmount;
            const cType = u.carryType;
            ownerPlayer.resources[cType] += amt;
            if (cType === 'food') ownerPlayer.stats.foodGathered += amt;
            else if (cType === 'wood') ownerPlayer.stats.woodGathered += amt;
            else if (cType === 'gold') ownerPlayer.stats.goldGathered += amt;
            else if (cType === 'stone') ownerPlayer.stats.stoneGathered += amt;

            if (u.owner === 1) {
              const colors: Record<ResourceType, string> = {
                food: '#f87171',
                wood: '#a3e635',
                gold: '#facc15',
                stone: '#cbd5e1',
              };
              addFloatingText(state, u.x, u.y, `+${amt}`, colors[cType], 1.0);
            }
            u.carryAmount = 0;
            u.carryType = null;

            // Resume gathering previous farm or natural resource
            if (u.targetEntityId !== null && u.targetEntityId < 0) {
              const farm = state.buildings.find(
                (b) => b.id === -u.targetEntityId! && b.hp > 0 && b.farmFoodRemaining > 0
              );
              if (farm) {
                commandUnitsBuildOrFarm(state, [u.id], farm.id);
              } else {
                u.order = 'idle';
              }
            } else if (u.targetEntityId !== null) {
              const node = state.resources.find((r) => r.id === u.targetEntityId && r.amount > 0);
              if (node) {
                commandUnitsGatherNode(state, [u.id], node.id);
              } else if (u.lastResourceType && u.lastGatherPos) {
                const next = findReplacementResource(
                  state,
                  u.lastResourceType,
                  u.lastGatherPos.gx,
                  u.lastGatherPos.gy
                );
                if (next) commandUnitsGatherNode(state, [u.id], next.id);
                else u.order = 'idle';
              } else {
                u.order = 'idle';
              }
            } else {
              u.order = 'idle';
            }
          }
        }
      }
    } else if (u.order === 'attack_unit') {
      const target = state.units.find((other) => other.id === u.targetEntityId && other.hp > 0);
      if (!target) {
        u.order = 'idle';
        u.targetEntityId = null;
      } else {
        const d = Math.hypot(target.x - u.x, target.y - u.y);
        const atkRange = eff.range > 0 ? eff.range : 1.25;
        const minR = uDef.minRange ?? 0;

        if (d > atkRange) {
          if (u.pathCooldown <= 0) {
            u.targetX = target.x;
            u.targetY = target.y;
            u.path = findPath(state, u.x, u.y, target.x, target.y, 260);
            u.pathCooldown = 0.5;
          }
          moveAlongPath(state, u, eff.speed, dt);
        } else if (minR > 0 && d < minR) {
          // Step slightly back if inside minimum siege/skirmisher range
          const dx = u.x - target.x;
          const dy = u.y - target.y;
          const len = Math.max(0.1, Math.hypot(dx, dy));
          const nx = u.x + (dx / len) * eff.speed * dt;
          const ny = u.y + (dy / len) * eff.speed * dt;
          if (isTileWalkable(state, Math.floor(nx), Math.floor(ny))) {
            u.x = nx;
            u.y = ny;
          }
        } else {
          u.path = [];
          u.facing = Math.atan2(target.y - u.y, target.x - u.x);
          if (u.attackCooldown <= 0) {
            u.attackCooldown = uDef.attackRate;
            const srcElev = getElevationAt(state, u.x, u.y);
            if (eff.range > 0) {
              const kind =
                u.type === 'mangonel'
                  ? 'boulder'
                  : u.type === 'trebuchet'
                    ? 'treb_shot'
                    : u.type === 'skirmisher'
                      ? 'javelin'
                      : 'arrow';
              state.projectiles.push({
                id: state.nextEntityId++,
                owner: u.owner,
                kind,
                startX: u.x,
                startY: u.y,
                x: u.x,
                y: u.y,
                targetX: target.x,
                targetY: target.y,
                targetUnitId: target.id,
                targetBuildingId: null,
                progress: 0,
                speed: kind === 'treb_shot' ? 1.5 : kind === 'boulder' ? 1.9 : 3.2,
                arcHeight: kind === 'treb_shot' ? 58 : kind === 'boulder' ? 36 : 18,
                attacks: eff.attacks,
                splashRadius: uDef.splashRadius ?? 0,
                sourceElevation: srcElev,
              });
              if (u.owner === 1) {
                eventsOut.push(kind === 'boulder' || kind === 'treb_shot' ? 'siege' : 'arrow');
              }
            } else {
              // Direct melee strike
              const tgtStats = getEffectiveUnitStats(target.type, state.players[target.owner]);
              const tgtElev = getElevationAt(state, target.x, target.y);
              const { damage, elevationBonus } = computeArmorClassDamage(
                eff.attacks,
                tgtStats.armors,
                srcElev,
                tgtElev
              );
              damageUnit(state, target, damage, u.owner, elevationBonus === 'high', eventsOut);
              if (u.owner === 1) eventsOut.push('sword');
            }
          }
        }
      }
    } else if (u.order === 'attack_building') {
      const target = state.buildings.find((b) => b.id === u.targetEntityId && b.hp > 0);
      if (!target) {
        u.order = 'idle';
        u.targetEntityId = null;
      } else {
        const dEdge = distToBuildingEdge(u.x, u.y, target);
        const atkRange = eff.range > 0 ? eff.range : 1.35;
        const cx = target.gx + target.size * 0.5;
        const cy = target.gy + target.size * 0.5;
        if (dEdge > atkRange) {
          if (u.path.length === 0 && u.pathCooldown <= 0) {
            const adj = findNearestWalkableAround(state, target.gx, target.gy, target.size, 4);
            if (adj) {
              u.targetX = adj.gx + 0.5;
              u.targetY = adj.gy + 0.5;
              u.path = findPath(state, u.x, u.y, adj.gx, adj.gy, 280);
            }
            u.pathCooldown = 0.6;
          }
          moveAlongPath(state, u, eff.speed, dt);
        } else {
          u.path = [];
          u.facing = Math.atan2(cy - u.y, cx - u.x);
          if (u.attackCooldown <= 0) {
            u.attackCooldown = uDef.attackRate;
            const srcElev = getElevationAt(state, u.x, u.y);
            if (eff.range > 0) {
              const kind =
                u.type === 'mangonel'
                  ? 'boulder'
                  : u.type === 'trebuchet'
                    ? 'treb_shot'
                    : u.type === 'skirmisher'
                      ? 'javelin'
                      : 'arrow';
              state.projectiles.push({
                id: state.nextEntityId++,
                owner: u.owner,
                kind,
                startX: u.x,
                startY: u.y,
                x: u.x,
                y: u.y,
                targetX: cx,
                targetY: cy,
                targetUnitId: null,
                targetBuildingId: target.id,
                progress: 0,
                speed: kind === 'treb_shot' ? 1.45 : kind === 'boulder' ? 1.85 : 3.0,
                arcHeight: kind === 'treb_shot' ? 60 : kind === 'boulder' ? 38 : 18,
                attacks: eff.attacks,
                splashRadius: uDef.splashRadius ?? 0,
                sourceElevation: srcElev,
              });
              if (u.owner === 1) {
                eventsOut.push(kind === 'boulder' || kind === 'treb_shot' ? 'siege' : 'arrow');
              }
            } else {
              const bStats = getEffectiveBuildingStats(target.type, state.players[target.owner]);
              const tgtElev = getElevationAt(state, cx, cy);
              const { damage } = computeArmorClassDamage(
                eff.attacks,
                bStats.armors,
                srcElev,
                tgtElev
              );
              damageBuilding(state, target, damage, u.owner, eventsOut);
              if (u.owner === 1) eventsOut.push('sword');
            }
          }
        }
      }
    }
  }

  // 3. Boids Separation Steering (Blueprint Section 5.2) so units never stack identically
  for (let i = 0; i < state.units.length; i++) {
    const a = state.units[i];
    if (a.hp <= 0) continue;
    let sepX = 0;
    let sepY = 0;
    for (let j = i + 1; j < state.units.length; j++) {
      const b = state.units[j];
      if (b.hp <= 0) continue;
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.52) {
        const push = (0.52 - d) * 1.8 * dt;
        const ux = d > 0.001 ? dx / d : 0.707;
        const uy = d > 0.001 ? dy / d : 0.707;
        sepX += ux * push;
        sepY += uy * push;
        const bx = b.x - ux * push;
        const by = b.y - uy * push;
        if (isTileWalkable(state, Math.floor(bx), Math.floor(by))) {
          b.x = bx;
          b.y = by;
        }
      }
    }
    if (sepX !== 0 || sepY !== 0) {
      const ax = a.x + sepX;
      const ay = a.y + sepY;
      if (isTileWalkable(state, Math.floor(ax), Math.floor(ay))) {
        a.x = ax;
        a.y = ay;
      }
    }
  }

  // 4. Advance Projectiles & Resolve Impacts
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const p = state.projectiles[i];
    if (p.targetUnitId !== null) {
      const tu = state.units.find((u) => u.id === p.targetUnitId && u.hp > 0);
      if (tu) {
        p.targetX = tu.x;
        p.targetY = tu.y;
      }
    }
    p.progress += p.speed * dt;
    p.x = p.startX + (p.targetX - p.startX) * Math.min(1, p.progress);
    p.y = p.startY + (p.targetY - p.startY) * Math.min(1, p.progress);

    if (p.progress >= 1) {
      state.projectiles.splice(i, 1);
      if (p.splashRadius > 0) {
        // Area splash damage (Mangonel / Trebuchet)
        for (const u of state.units) {
          if (u.owner === p.owner || u.hp <= 0) continue;
          if (Math.hypot(u.x - p.targetX, u.y - p.targetY) <= p.splashRadius) {
            const tgtStats = getEffectiveUnitStats(u.type, state.players[u.owner]);
            const { damage, elevationBonus } = computeArmorClassDamage(
              p.attacks,
              tgtStats.armors,
              p.sourceElevation,
              getElevationAt(state, u.x, u.y)
            );
            damageUnit(state, u, damage, p.owner, elevationBonus === 'high', eventsOut);
          }
        }
        if (p.targetBuildingId !== null) {
          const tb = state.buildings.find((b) => b.id === p.targetBuildingId && b.hp > 0);
          if (tb) {
            const bStats = getEffectiveBuildingStats(tb.type, state.players[tb.owner]);
            const { damage } = computeArmorClassDamage(
              p.attacks,
              bStats.armors,
              p.sourceElevation,
              getElevationAt(state, p.targetX, p.targetY)
            );
            damageBuilding(state, tb, damage, p.owner, eventsOut);
          }
        }
      } else if (p.targetUnitId !== null) {
        const tu = state.units.find((u) => u.id === p.targetUnitId && u.hp > 0);
        if (tu) {
          const tgtStats = getEffectiveUnitStats(tu.type, state.players[tu.owner]);
          const { damage, elevationBonus } = computeArmorClassDamage(
            p.attacks,
            tgtStats.armors,
            p.sourceElevation,
            getElevationAt(state, tu.x, tu.y)
          );
          damageUnit(state, tu, damage, p.owner, elevationBonus === 'high', eventsOut);
        }
      } else if (p.targetBuildingId !== null) {
        const tb = state.buildings.find((b) => b.id === p.targetBuildingId && b.hp > 0);
        if (tb) {
          const bStats = getEffectiveBuildingStats(tb.type, state.players[tb.owner]);
          const { damage } = computeArmorClassDamage(
            p.attacks,
            bStats.armors,
            p.sourceElevation,
            getElevationAt(state, p.targetX, p.targetY)
          );
          damageBuilding(state, tb, damage, p.owner, eventsOut);
        }
      }
    }
  }

  // 5. Prune dead units, destroyed buildings, and depleted resources
  state.units = state.units.filter((u) => u.hp > 0);
  state.buildings = state.buildings.filter((b) => b.hp > 0);
  state.resources = state.resources.filter((r) => r.amount > 0);

  // 6. Update Fog of War
  updateFogOfWar(state, revealFog);

  // 7. Check Victory / Defeat conditions (unless continuing in post-game sandbox)
  if (state.status === 'playing') {
    const p1Alive =
      state.units.some((u) => u.owner === 1) ||
      state.buildings.some(
        (b) => b.owner === 1 && b.completed && BUILDING_DEFS[b.type].trains.length > 0
      );
    const p2Alive =
      state.units.some((u) => u.owner === 2) ||
      state.buildings.some(
        (b) => b.owner === 2 && b.completed && BUILDING_DEFS[b.type].trains.length > 0
      );

    if (!p2Alive) {
      state.status = 'victory';
      eventsOut.push('victory');
    } else if (!p1Alive) {
      state.status = 'defeat';
      eventsOut.push('defeat');
    }
  }
}

function damageUnit(
  state: GameState,
  target: UnitEntity,
  damage: number,
  attackerOwner: PlayerId,
  highGround: boolean,
  eventsOut: SimSoundEvent[]
): void {
  target.hp -= damage;
  if (highGround && attackerOwner === 1) {
    addFloatingText(state, target.x, target.y, `-${damage} ▲`, '#fbbf24', 0.75);
  }
  if (target.owner === 1) {
    eventsOut.push('under_attack');
    if (!state.alertMessage) {
      state.alertMessage = '⚔️ Your forces are under attack!';
      state.alertTimer = 3.5;
    }
  }
  // Defensive retaliation if target was idle/gathering
  if (target.hp > 0 && target.order === 'idle' && target.stance !== 'stand_ground') {
    const attacker = state.units.find(
      (u) => u.owner === attackerOwner && u.hp > 0 && Math.hypot(u.x - target.x, u.y - target.y) <= 7
    );
    if (attacker && target.type !== 'villager') {
      target.order = 'attack_unit';
      target.targetEntityId = attacker.id;
    }
  }
  if (target.hp <= 0) {
    state.players[target.owner].stats.unitsLost++;
    state.players[attackerOwner].stats.enemiesDefeated++;
  }
}

function damageBuilding(
  state: GameState,
  target: BuildingEntity,
  damage: number,
  attackerOwner: PlayerId,
  eventsOut: SimSoundEvent[]
): void {
  target.hp -= damage;
  if (target.owner === 1) {
    eventsOut.push('under_attack');
    if (!state.alertMessage) {
      state.alertMessage = `🔥 Your ${BUILDING_DEFS[target.type].name} is under attack!`;
      state.alertTimer = 4.0;
    }
  }
  if (target.hp <= 0) {
    state.players[attackerOwner].stats.buildingsRazed++;
    addFloatingText(
      state,
      target.gx + target.size * 0.5,
      target.gy + target.size * 0.5,
      '💥 RAZED!',
      '#f97316',
      1.3
    );
  }
}

export function calculateMatchScoreAndStars(state: GameState): {
  score: number;
  stars: 0 | 1 | 2 | 3;
} {
  const p1 = state.players[1];
  const econScore = Math.round(
    (p1.stats.foodGathered +
      p1.stats.woodGathered +
      p1.stats.goldGathered * 1.5 +
      p1.stats.stoneGathered * 1.5) *
      0.35
  );
  const milScore =
    p1.stats.enemiesDefeated * 65 +
    p1.stats.buildingsRazed * 180 -
    p1.stats.unitsLost * 20;
  const ageBonus =
    p1.age === 'imperial' ? 900 : p1.age === 'castle' ? 550 : p1.age === 'feudal' ? 250 : 0;
  const diffMult =
    state.difficulty === 'hard' ? 1.45 : state.difficulty === 'normal' ? 1.2 : 1.0;

  const raw = Math.max(100, econScore + Math.max(0, milScore) + ageBonus);
  const score = Math.round(raw * diffMult);

  if (state.status !== 'victory') {
    return { score, stars: 0 };
  }

  let stars: 1 | 2 | 3 = 1;
  if (score >= 1600 && p1.stats.unitsLost <= p1.stats.enemiesDefeated + 6) {
    stars = 2;
  }
  if (
    score >= 2400 ||
    (state.elapsedSeconds <= 660 && p1.stats.unitsLost <= Math.max(8, p1.stats.enemiesDefeated))
  ) {
    stars = 3;
  }
  return { score, stars };
}
