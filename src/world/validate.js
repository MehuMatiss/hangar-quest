// Plānojuma pārbaudes. Lieto Node testi (`npm test`), `npm run check` un spēle (F2).

import { buildWorldModel, aircraftTypeOf } from './model.js';
import { Physics } from './physics.js';
import { bfs } from './nav.js';
import {
  rectOverlap, rectDistance, segmentRectDistance, stairEnds, stairApproachRects, toRect, pointInRect, levelOf, mapBounds,
} from './geom.js';

const f1 = (v) => (Math.round(v * 10) / 10).toFixed(1);

/** BFS meklēšanas apgabals: ēka (v20: + apkārtne – pāreja, caurlaižu punkts) + 2 m josla apkārt. */
function navBounds(layout) {
  const b = mapBounds(layout);
  return { x: [b.x[0] - 2, b.x[1] + 2], z: [b.z[0] - 2, b.z[1] + 2] };
}

function section(name) {
  return { name, errors: [], warnings: [], info: [] };
}

// ---------------------------------------------------------------------------------------------
export function checkAircraft(model) {
  const S = section('Lidmašīnas');
  const L = model.layout;
  const C = L.clearances;
  const env = C.aircraftEnvelope;
  const hd = L.hangarDoor;

  if (model.aircraft.length !== 3) S.errors.push(`Gaidītas 3 lidmašīnas, ir ${model.aircraft.length}.`);

  for (const ac of model.aircraft) {
    const T = aircraftTypeOf(L, ac);
    for (const p of ac.parts) {
      if (p.x0 < env.x[0] - 1e-6 || p.x1 > env.x[1] + 1e-6 || p.z0 < env.z[0] - 1e-6 || p.z1 > env.z[1] + 1e-6) {
        S.errors.push(`${ac.id}: daļa "${p.id}" [x ${f1(p.x0)}…${f1(p.x1)}, z ${f1(p.z0)}…${f1(p.z1)}] iziet ārpus atļautās zonas (x ${env.x.join('…')}, z ${env.z.join('…')}).`);
      }
    }
    const gx = L.gallery?.x?.[0];
    if (gx !== undefined) {
      const dock = (L.tailDocks || []).find((d) => d.id === ac.tailDock);
      for (const p of ac.parts) {
        if (p.x1 <= gx + 1e-6) continue;
        const c = dock?.cutout;
        // virs klāja ejoša daļa (stabilizators) – atļauta, ja ir augstāk par izgriezuma margu
        const deckY = L.gallery.y;
        if (c && !p.collide && p.y0 >= deckY + (dock.cutRailH ?? 1.1) - 1e-6 && p.x1 <= c.x[1] + 1e-6) {
          S.info.push(`${ac.id}: ${p.id} iet virs mezanīna klāja (${f1(p.y0 - deckY)} m virs klāja; izgriezuma marga ${dock.cutRailH} m).`);
          continue;
        }
        if (!c || p.x1 > c.x[1] + 1e-6 || p.z0 < c.z[0] - 1e-6 || p.z1 > c.z[1] + 1e-6) {
          S.errors.push(`${ac.id}: daļa "${p.id}" iesniedzas galerijas zonā (x > ${gx}) ārpus astes doka izgriezuma.`);
        } else {
          const m = Math.min(p.z0 - c.z[0], c.z[1] - p.z1, c.x[1] - p.x1);
          if (m < 0.5) S.errors.push(`${ac.id}: daļa "${p.id}" tikai ${f1(m)} m no astes doka izgriezuma malas (vajag ≥ 0,5 m).`);
        }
      }
      if (dock) {
        S.info.push(`${ac.id}: aste astes dokā ${dock.id} (izgriezums x ${dock.cutout.x.join('…')}, z ${f1(dock.cutout.z[0])}…${f1(dock.cutout.z[1])}; platformas ${dock.levels.join(' / ')} m).`);
      } else if (C.galleryEdgeToAircraft) {
        const maxX = Math.max(...ac.parts.map((p) => p.x1));
        if (gx - maxX < C.galleryEdgeToAircraft - 1e-6) S.errors.push(`${ac.id}: tikai ${f1(gx - maxX)} m līdz galerijas malai (vajag ≥ ${C.galleryEdgeToAircraft} m).`);
      }
    }
    if (T.height > L.hall.height - C.tailToRoof) S.errors.push(`${ac.id}: astes augstums ${T.height} m pārsniedz zāles augstumu ${L.hall.height} m − ${C.tailToRoof} m.`);
    if (T.height > hd.height - C.tailToDoor) S.errors.push(`${ac.id}: astes augstums ${T.height} m neiet caur vārtiem (${hd.height} m).`);
    const z0 = Math.min(...ac.parts.map((p) => p.z0));
    const z1 = Math.max(...ac.parts.map((p) => p.z1));
    if (z0 < hd.z[0] + C.doorSideMargin || z1 > hd.z[1] - C.doorSideMargin) {
      S.errors.push(`${ac.id}: spārnu platums z ${f1(z0)}…${f1(z1)} neietilpst vārtu ailā ${hd.z[0]}…${hd.z[1]} ar ${C.doorSideMargin} m rezervi.`);
    }
    S.info.push(`${ac.id}: deguns (${ac.nose.join(', ')}), virziens ${ac.heading}, aizņem x ${f1(Math.min(...ac.parts.map((p) => p.x0)))}…${f1(Math.max(...ac.parts.map((p) => p.x1)))}, z ${f1(z0)}…${f1(z1)}.`);
  }

  for (let i = 0; i < model.aircraft.length; i++) {
    for (let j = i + 1; j < model.aircraft.length; j++) {
      const a = model.aircraft[i];
      const b = model.aircraft[j];
      let min = Infinity;
      let pair = '';
      for (const p of a.parts) {
        for (const q of b.parts) {
          const d = rectDistance(p, q);
          if (d < min) {
            min = d;
            pair = `${p.id}↔${q.id}`;
          }
        }
      }
      if (min < C.aircraftToAircraft - 1e-6) S.errors.push(`${a.id}–${b.id}: atstarpe ${f1(min)} m (${pair}) < ${C.aircraftToAircraft} m.`);
      S.info.push(`${a.id}–${b.id}: mazākā atstarpe ${f1(min)} m (${pair}).`);
    }
  }

  // Izvilkšana caur vārtiem (uz −x): kuras lidmašīnas jāpārvieto vispirms.
  for (const a of model.aircraft) {
    const blockers = new Set();
    for (const p of a.parts) {
      const sweep = { x0: -1e6, x1: p.x1, z0: p.z0, z1: p.z1 };
      for (const b of model.aircraft) {
        if (b === a) continue;
        for (const q of b.parts) if (q.x1 <= p.x0 + 1e-6 && rectOverlap(sweep, q)) blockers.add(b.id);
      }
    }
    S.info.push(blockers.size
      ? `${a.id}: izvilkšanai caur vārtiem vispirms jāpārvieto ${[...blockers].join(', ')}.`
      : `${a.id}: var izvilkt caur vārtiem bez citu pārvietošanas.`);
  }
  return S;
}

// ---------------------------------------------------------------------------------------------
export function doorZones(model) {
  const depth = model.layout.clearances.doorApproachDepth;
  const zones = [];
  for (const o of model.openings) {
    if (o.kind === 'window' || !o.matched) continue;
    const r = o.axis === 'x'
      ? { x0: o.s - o.w / 2, x1: o.s + o.w / 2, z0: o.c - depth, z1: o.c + depth }
      : { x0: o.c - depth, x1: o.c + depth, z0: o.s - o.w / 2, z1: o.s + o.w / 2 };
    zones.push({ rect: r, level: o.level, gap: o.kind === 'gap', label: `${o.kind === 'gap' ? 'aile' : 'durvis'} (${o.room}${o.side ? ' ' + o.side : ''} @ ${o.s})` });
  }
  return zones;
}

export function checkEquipment(model) {
  const S = section('Ekipējums');
  const L = model.layout;
  const C = L.clearances;
  const Y = model.levelsY;
  const B = toRect(L.building.x, L.building.z);
  const keep = L.keepClear.map((k) => ({ rect: toRect(k.x, k.z), level: k.level, label: `${k.id} (${k.why})`, allow: k.allow || [] }));
  const doors = doorZones(model);
  const stairZones = [];
  for (const st of L.stairs) {
    const ap = stairApproachRects(st, C.stairApproachDepth);
    stairZones.push({ rect: ap.bottom, level: levelOf(Y, st.y0), label: `${st.id} apakšējā pieeja` });
    stairZones.push({ rect: ap.top, level: levelOf(Y, st.y1), label: `${st.id} augšējā pieeja` });
    // v17: underUse – objekti, kas drīkst stāvēt zem kāpnēm (pietiekams brīvais augstums; kolīzija – stairColliders)
    stairZones.push({ rect: toRect(st.x, st.z), level: levelOf(Y, st.y0), label: `${st.id} kāpnes`, allow: st.underUse || [] });
  }
  const holes = L.slabs.filter((s) => Math.abs(s.y - Y[1]) < 1e-6).flatMap((s) => (s.holes || []).map((h) => ({ rect: toRect(h.x, h.z), level: 1, label: `atvere ${h.id}` })));
  const upperSlabs = L.slabs.filter((s) => Math.abs(s.y - Y[1]) < 1e-6).map((s) => toRect(s.x, s.z));
  const ceilingMax = Y[1] - L.levels.slabThickness - 0.05;
  const statics = model.solids.filter((b) => ['wall', 'glass', 'rail', 'column', 'stairGuard', 'stairPost'].includes(b.kind));

  // pārvietojamie objekti tiek pārbaudīti sākuma vietā tāpat kā ekipējums
  const items = [...model.equipment, ...(model.movables || []), ...(model.structures || []), ...(model.cargo || [])];
  // v20: ārā (outdoor – caurlaižu punkts) objekti drīkst būt ārpus ēkas, bet apkārtnes (layout.site) robežās
  const SB = L.site ? toRect(L.site.x, L.site.z) : null;
  for (const e of items) {
    const r = e.rect;
    const tag = `${e.id} (${e.type})`;
    const inB = (q) => !(r.x0 < q.x0 || r.x1 > q.x1 || r.z0 < q.z0 || r.z1 > q.z1);
    if (!inB(B) && !(e.outdoor && SB && inB(SB))) S.errors.push(`${tag}: ārpus ēkas.`);
    // grīdas līmeņa objekti (restes, lūkas) – pa tiem var staigāt; ejas, atstarpes un lidmašīnu tuvums nav jāpārbauda
    if (e.flush) continue;
    for (const z of [...keep, ...doors, ...stairZones, ...holes]) {
      // v21: openPlan – objekts atvērtā telpu savienojumā (aile bez sienas, piem., reģistratūra L1 / L1a robežā); durvis paliek
      if (e.openPlan && z.gap) continue;
      if (z.level === e.level && rectOverlap(r, z.rect) && !(z.allow || []).includes(e.id)) S.errors.push(`${tag}: aizšķērso ${z.label}.`);
    }
    if (e.level === 0) {
      if (upperSlabs.some((s) => rectOverlap(r, s)) && e.h > ceilingMax) S.errors.push(`${tag}: augstums ${e.h} m neietilpst zem pārseguma (${f1(ceilingMax)} m).`);
      // platformas un doki stāv pie lidmašīnas (dockToAircraft), pārējais – tālāk (equipmentToAircraft)
      // v19: pieliktas ieejas platformas (docked) stāv pie pašām durvīm – dockedToAircraft
      const margin = e.docked ? (C.dockedToAircraft ?? C.dockToAircraft) : e.dock || e.jack ? (C.dockToAircraft ?? C.equipmentToAircraft) : C.equipmentToAircraft;
      for (const ac of model.aircraft) {
        for (const p of ac.parts) {
          // pacēlājs stāv zem lidmašīnas un ar galvu pieskaras atbalsta punktam (fizelāža / spārns); pārbauda tikai
          // zemās daļas (šasija, dzinēji) – līdz tām ≥ dockToAircraft un bez iestrēgšanas spraugas
          if (e.jack && p.y0 >= 1.2) continue;
          // sprauga 0,6…1,0 m: tēls (0,6 m) tajā var ieiet, bet iestrēgst – vai nu ciešāk (doks), vai brīvāk
          // (salona iekšpuse – sēdekļi, galley – aiz fizelāžas sienas, tur tēls neiestrēgst)
          if (p.collide && !p.cabin) {
            const gap = rectDistance(r, p);
            if (gap >= 0.6 && gap < 1.0) S.errors.push(`${tag}: ${f1(gap)} m sprauga līdz ${ac.id} ${p.id} – tēls tajā iestrēgst (vajag < 0,6 vai ≥ 1,0 m).`);
          }
          if (!rectOverlap(r, p, margin)) continue;
          if (p.overhead) {
            if (e.h > Math.min(C.underWingMaxHeight, p.y0 - 0.3)) S.errors.push(`${tag}: zem ${ac.id} ${p.id}, bet augstums ${e.h} m > ${C.underWingMaxHeight} m.`);
          } else {
            S.errors.push(`${tag}: tuvāk par ${margin} m lidmašīnas ${ac.id} daļai ${p.id}.`);
          }
        }
      }
    }
    for (const b of statics) {
      if (b.y1 <= e.y0 + 0.01 || b.y0 >= e.y1 - 0.01) continue;
      if (rectOverlap(r, b)) {
        S.errors.push(`${tag}: krustojas ar ${b.kind} [x ${f1(b.x0)}…${f1(b.x1)}, z ${f1(b.z0)}…${f1(b.z1)}].`);
        break;
      }
    }
  }
  // vai starp diviem objektiem ir siena (piem., izlietne zālē un kabīnes tualetē) – tad atstarpe netiek prasīta
  const walls = model.solids.filter((b) => b.kind === 'wall');
  const wallBetween = (a, b, level) => {
    const y = Y[level] + 1.0;
    const mx = a.x1 <= b.x0 ? (a.x1 + b.x0) / 2 : b.x1 <= a.x0 ? (b.x1 + a.x0) / 2 : (Math.max(a.x0, b.x0) + Math.min(a.x1, b.x1)) / 2;
    const mz = a.z1 <= b.z0 ? (a.z1 + b.z0) / 2 : b.z1 <= a.z0 ? (b.z1 + a.z0) / 2 : (Math.max(a.z0, b.z0) + Math.min(a.z1, b.z1)) / 2;
    return walls.some((w) => y > w.y0 && y < w.y1 && mx >= w.x0 - 1e-6 && mx <= w.x1 + 1e-6 && mz >= w.z0 - 1e-6 && mz <= w.z1 + 1e-6);
  };
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      if (items[i].level !== items[j].level) continue;
      // pie sienas piekārti (plakāti, instrumentu dēļi) – virs mēbelēm, atstarpes neprasa
      if (items[i].wall || items[j].wall || items[i].flush || items[j].flush) continue;
      // v18: objekts nožogojuma iekšpusē (within) – atstarpi līdz pašam nožogojumam neprasa
      if (items[i].within === items[j].id || items[j].within === items[i].id) continue;
      // v20: vienas kontroles līnijas daļas (group – stikla barjeras, metāla detektors, skeneris, operators) stāv cieši blakus
      const sameGroup = items[i].group && items[i].group === items[j].group;
      if (rectOverlap(items[i].rect, items[j].rect)) S.errors.push(`${items[i].id} pārklājas ar ${items[j].id}.`);
      else {
        const gap = items[i].furniture || items[j].furniture ? (C.furnitureGap ?? C.equipmentToEquipment) : C.equipmentToEquipment;
        if (!sameGroup && gap && rectDistance(items[i].rect, items[j].rect) < gap - 1e-6 && !wallBetween(items[i].rect, items[j].rect, items[i].level)) {
          S.errors.push(`${items[i].id} un ${items[j].id}: atstarpe ${f1(rectDistance(items[i].rect, items[j].rect))} m < ${gap} m.`);
        }
      }
    }
  }
  const byZone = {};
  for (const e of items) byZone[e.zone || '-'] = (byZone[e.zone || '-'] || 0) + 1;
  S.info.push(`${items.length} objekti: ${Object.entries(byZone).map(([k, v]) => `${k} ${v}`).join(', ')}.`);
  return S;
}

// ---------------------------------------------------------------------------------------------
/** Ugunsdzēšamie aparāti un aptieciņas: unikāli id, pie sienas (ne ailā), brīva grīdas zīme priekšā, sasniedzami. */
export function checkSafety(model) {
  const S = section('Drošības aprīkojums');
  const L = model.layout;
  const list = model.safety || [];
  const ids = new Set();
  const walls = model.solids.filter((b) => b.kind === 'wall');
  const items = [...model.equipment, ...(model.movables || []), ...(model.structures || [])];
  const doors = doorZones(model);
  const phys = new Physics(model);
  for (const s of list) {
    if (ids.has(s.id)) S.errors.push(`${s.id}: id atkārtojas.`);
    ids.add(s.id);
    const y = model.levelsY[s.level];
    const yMid = y + s.mountY + s.h / 2;
    // aiz objekta (0,12 m) jābūt sienai tajā augstumā
    const [nx, nz] = { N: [0, 1], S: [0, -1], W: [1, 0], E: [-1, 0] }[s.wall];
    const bx = s.x - nx * 0.12;
    const bz = s.z - nz * 0.12;
    if (!walls.some((w) => bx >= w.x0 - 1e-6 && bx <= w.x1 + 1e-6 && bz >= w.z0 - 1e-6 && bz <= w.z1 + 1e-6 && yMid > w.y0 && yMid < w.y1)) {
      S.errors.push(`${s.id}: aiz tā nav sienas (${f1(s.x)}, ${f1(s.z)}, ${s.wall}).`);
    }
    for (const w of walls) {
      if (w.y1 > y + s.mountY && w.y0 < y + s.mountY + s.h && rectOverlap(s.rect, w)) { S.errors.push(`${s.id}: iespiests sienā.`); break; }
    }
    const a = s.access;
    for (const e of items) {
      if (e.level === s.level && !e.wall && rectOverlap(a.rect, e.rect)) S.errors.push(`${s.id}: grīdas zīmi aizšķērso ${e.id}.`);
    }
    for (const z of doors) if (z.level === s.level && rectOverlap(s.rect, z.rect)) S.errors.push(`${s.id}: aizšķērso ${z.label}.`);
    if (phys.blocked(a.x, a.z, y)) S.errors.push(`${s.id}: pieejas vietā (${f1(a.x)}, ${f1(a.z)}) nevar nostāties.`);
  }
  const n = (k) => list.filter((q) => q.kind === k).length;
  S.info.push(`${n('extinguisher')} ugunsdzēšamie aparāti, ${n('firstAid')} aptieciņas: ${list.map((q) => q.id).join(', ')}.`);
  return S;
}

// ---------------------------------------------------------------------------------------------
export function checkOpenings(model) {
  const S = section('Durvis un logi');
  for (const o of model.openings) {
    if (!o.matched) S.warnings.push(`Atvere ${o.kind} telpā ${o.room} (${o.side || o.axis} @ ${o.s}) nav uz nevienas sienas.`);
  }
  for (const r of model.layout.rooms) {
    for (const o of r.openings) {
      const span = o.side === 'N' || o.side === 'S' ? r.x : r.z;
      if (o.at - o.w / 2 < span[0] - 1e-6 || o.at + o.w / 2 > span[1] + 1e-6) {
        S.errors.push(`Telpa ${r.id} (līm. ${r.level}): ${o.kind} @ ${o.at} (platums ${o.w}) iziet ārpus sienas ${span.join('…')}.`);
      }
    }
  }
  const n = (k) => model.openings.filter((o) => o.kind === k).length;
  S.info.push(`${model.layout.rooms.length} telpas, ${n('door')} durvis, ${n('window')} logi, ${n('gap')} ailas, ${model.wallPieces.length} sienu gabali.`);
  return S;
}

// ---------------------------------------------------------------------------------------------
export function checkStairs(layout) {
  const S = section('Kāpnes');
  const Y = layout.levels.y;
  for (const st of layout.stairs) {
    const others = layout.stairs.filter((s) => s.id !== st.id).map((s) => s.id);
    const model = buildWorldModel(layout, { disabledStairs: others });
    const phys = new Physics(model);
    const ends = stairEnds(st, 1.0);
    const rise = st.y1 - st.y0;
    const run = st.dir.endsWith('z') ? st.z[1] - st.z[0] : st.x[1] - st.x[0];
    const n = Math.round(rise / 0.18);
    const walkY = [Y[0], ...model.walkSlabs.map((q) => q.y)];
    if (!walkY.some((y) => Math.abs(y - st.y0) < 1e-6) || !walkY.some((y) => Math.abs(y - st.y1) < 1e-6)) S.errors.push(`${st.id}: nesavieno staigājamus līmeņus (${st.y0} → ${st.y1}).`);
    if (st.y0 > Y[0] + 1e-6) {
      const onLower = model.walkSlabs.some((q) => Math.abs(q.y - st.y0) < 1e-6 && pointInRect(ends.bottom[0], ends.bottom[1], toRect(q.x, q.z)) &&
        !(q.holes || []).some((h) => pointInRect(ends.bottom[0], ends.bottom[1], toRect(h.x, h.z))));
      if (!onLower) S.errors.push(`${st.id}: apakšējais gals nav uz staigājama pārseguma (y ${st.y0}).`);
    }
    const onSlab = model.walkSlabs.some((s) => Math.abs(s.y - st.y1) < 1e-6 && pointInRect(ends.top[0], ends.top[1], toRect(s.x, s.z)) &&
      !(s.holes || []).some((h) => pointInRect(ends.top[0], ends.top[1], toRect(h.x, h.z))));
    if (!onSlab) S.errors.push(`${st.id}: augšējais gals neiziet uz staigājama pārseguma.`);
    const top = { x: ends.top[0], z: ends.top[1] };
    const bot = { x: ends.bottom[0], z: ends.bottom[1] };
    const nb = navBounds(layout);
    const up = bfs(phys, { ...bot, feet: st.y0 }, (x, z, f) => Math.abs(f - st.y1) < 0.05 && Math.hypot(x - top.x, z - top.z) < 0.6, { maxNodes: 400000, bounds: nb });
    const down = bfs(phys, { ...top, feet: st.y1 }, (x, z, f) => Math.abs(f - st.y0) < 0.05 && Math.hypot(x - bot.x, z - bot.z) < 0.6, { maxNodes: 400000, bounds: nb });
    if (!up.found) S.errors.push(`${st.id}: no apakšas (${bot.x}, ${bot.z}) nevar uzkāpt līdz augšai (${top.x}, ${top.z})${up.startBlocked ? ' – sākuma punkts aizšķērsots' : ''}.`);
    if (!down.found) S.errors.push(`${st.id}: no augšas nevar nokāpt lejā${down.startBlocked ? ' – sākuma punkts aizšķērsots' : ''}.`);
    S.info.push(`${st.id} (${st.name}): ${n} pakāpieni × ${(rise / n).toFixed(2)} m, solis ${(run / n).toFixed(2)} m, kāpums ${(Math.atan2(rise, run) * 180 / Math.PI).toFixed(0)}°, uz augšu ${up.found ? 'OK' : 'NĒ'}, uz leju ${down.found ? 'OK' : 'NĒ'} (tikai šīs kāpnes aktīvas).`);
  }
  return S;
}

// ---------------------------------------------------------------------------------------------
export function checkQuestRoute(layout) {
  const S = section('Sūkņa kvesta maršruts');
  const model = buildWorldModel(layout);
  const phys = new Physics(model);
  const Y = layout.levels.y;
  const q = layout.quest;
  let cur = { x: layout.spawn.x, z: layout.spawn.z, feet: Y[layout.spawn.level] };
  for (const step of q.steps) {
    const t = step.target;
    const ty = Y[t.level];
    const res = bfs(phys, cur, (x, z, f) => Math.abs(f - ty) < 0.05 && Math.hypot(x - t.x, z - t.z) <= t.r - 0.3, { bounds: navBounds(layout) });
    if (!res.found) {
      S.errors.push(`Solis "${step.id}": mērķis (${t.x}, ${t.z}, līmenis ${t.level}) nav sasniedzams no (${f1(cur.x)}, ${f1(cur.z)})${res.startBlocked ? ' – sākuma punkts aizšķērsots' : ''}.`);
      break;
    }
    S.info.push(`Solis "${step.id}": sasniedzams (pārbaudīti ${res.visited} režģa stāvokļi).`);
    cur = { x: res.x, z: res.z, feet: res.feet };
  }
  for (const seg of q.route) {
    for (const e of [...model.equipment, ...(model.movables || []), ...(model.structures || [])]) {
      if (e.level !== seg.level || e.type === 'board' || e.wall) continue;
      for (let i = 0; i < seg.path.length - 1; i++) {
        const d = segmentRectDistance(seg.path[i], seg.path[i + 1], e.rect);
        if (d < seg.width / 2) {
          S.errors.push(`${e.id} ir ${f1(d)} m no kvesta koridora ${seg.id} (vajag ≥ ${seg.width / 2} m).`);
          break;
        }
      }
    }
  }
  const pumpLevel = levelOf(Y, Y[q.pump.level]);
  S.info.push(`Sūknis: (${q.pump.x}, ${q.pump.z}), līmenis ${pumpLevel}; ${q.route.length} koridori pārbaudīti pret ekipējumu.`);
  return S;
}

/** Pārvietošanās: ar cartWidth platiem ratiem no dienvidu ejas līdz katrai platformai un starp lidmašīnām. */
export function checkAisles(layout) {
  const S = section('Ejas un pārvietošanās');
  const C = layout.clearances;
  if (!C.cartWidth) return S;
  const model = buildWorldModel(layout);
  const phys = new Physics(model);
  const r = C.cartWidth / 2;
  const start = { x: layout.spawn.x, z: layout.spawn.z, feet: 0 };
  const res = bfs(phys, start, null, { bounds: navBounds(layout), step: 0.5, radius: r, collect: true });
  if (!res.nodes) {
    S.errors.push(`Rati (${C.cartWidth} m) neiet no sākuma punkta (${start.x}, ${start.z}).`);
    return S;
  }
  const near = (x, z, d) => {
    for (let n = 0; n < res.nodes.x.length; n++) if (res.nodes.feet[n] === 0 && Math.hypot(res.nodes.x[n] - x, res.nodes.z[n] - z) <= d) return true;
    return false;
  };
  const nearRect = (rc, d) => {
    for (let n = 0; n < res.nodes.x.length; n++) {
      if (res.nodes.feet[n] !== 0) continue;
      const x = res.nodes.x[n]; const z = res.nodes.z[n];
      const dx = Math.max(rc.x0 - x, 0, x - rc.x1); const dz = Math.max(rc.z0 - z, 0, z - rc.z1);
      if (Math.hypot(dx, dz) <= d) return true;
    }
    return false;
  };
  let ok = 0;
  for (const e of model.equipment.filter((q) => q.level === 0 && q.dock)) {
    if (nearRect(e.rect, r + 0.6)) ok++;
    else S.errors.push(`${e.id}: ar ${C.cartWidth} m platiem ratiem nevar piebraukt (${f1(r + 0.6)} m rādiusā).`);
  }
  for (const k of layout.keepClear.filter((q) => q.level === 0)) {
    const cx = (k.x[0] + k.x[1]) / 2; const cz = (k.z[0] + k.z[1]) / 2;
    if (k.cart !== false && !near(cx, cz, 1.0)) S.errors.push(`Eja ${k.id}: ar ${C.cartWidth} m platiem ratiem nevar iebraukt tās vidū (${f1(cx)}, ${f1(cz)}).`);
  }
  S.info.push(`Rati ${C.cartWidth} m: piebraucami ${ok} platformas/doki; ${layout.keepClear.filter((q) => q.level === 0).length} ejas izbraucamas; ${res.nodes.x.length} režģa vietas (0,5 m).`);
  return S;
}

// ---------------------------------------------------------------------------------------------
export function runAllChecks(layout) {
  const model = buildWorldModel(layout);
  const sections = [
    checkAircraft(model),
    checkOpenings(model),
    checkEquipment(model),
    checkSafety(model),
    checkStairs(layout),
    checkAisles(layout),
    checkQuestRoute(layout),
  ];
  const errors = sections.reduce((n, s) => n + s.errors.length, 0);
  const warnings = sections.reduce((n, s) => n + s.warnings.length, 0);
  return { ok: errors === 0, errors, warnings, sections };
}

export function formatReport(report) {
  const lines = [`Plānojuma pārbaude: ${report.ok ? 'OK' : 'KĻŪDAS'} (${report.errors} kļūdas, ${report.warnings} brīdinājumi)`];
  for (const s of report.sections) {
    lines.push('', `== ${s.name} ==`);
    for (const e of s.errors) lines.push(`  ✗ ${e}`);
    for (const w of s.warnings) lines.push(`  ! ${w}`);
    for (const i of s.info) lines.push(`  · ${i}`);
  }
  return lines.join('\n');
}
