import * as THREE from 'three';
import { CHARACTER } from './palette.js';
import { LAYOUT } from './layout.js';

const DAIS = new THREE.Vector3(0, 0.42, -4.35);

const STATION_FOR_CHAR = {
  anne: () => new THREE.Vector3(LAYOUT.traps[1][0], 0.35, LAYOUT.traps[1][1]),
  maya: () => new THREE.Vector3(0, 2.0, LAYOUT.clocks.heroRow.position[2]),
  eli: () => {
    const x = (LAYOUT.levers.xs[0] + LAYOUT.levers.xs[LAYOUT.levers.xs.length - 1]) / 2;
    return new THREE.Vector3(x, 0.55, LAYOUT.levers.z);
  },
  vibrion: () => new THREE.Vector3(LAYOUT.panel.x, 0.6, LAYOUT.panel.z),
};

/** Lightweight color-coded silhouettes for EXECUTE playback. */
export class ChallengePawns {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.name = 'challengePawns';
    scene.add(this.group);
    this.byId = {};
    this.active = null;
    this.travel = null;

    for (const id of Object.keys(STATION_FOR_CHAR)) {
      const c = CHARACTER[id];
      const g = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.14, 0.32, 6, 12),
        new THREE.MeshStandardMaterial({
          color: c.flash,
          emissive: c.flash,
          emissiveIntensity: 0.45,
          metalness: 0.2,
          roughness: 0.45,
        }),
      );
      body.position.y = 0.35;
      const crest = new THREE.Mesh(
        new THREE.ConeGeometry(0.12, 0.22, 4),
        new THREE.MeshStandardMaterial({ color: c.main, emissive: c.main, emissiveIntensity: 0.3 }),
      );
      crest.position.y = 0.72;
      crest.rotation.y = Math.PI / 4;
      g.add(body, crest);
      g.visible = false;
      g.position.copy(DAIS);
      this.group.add(g);
      this.byId[id] = g;
    }
  }

  resetAll() {
    Object.values(this.byId).forEach((g) => {
      g.visible = false;
      g.position.copy(DAIS);
    });
    this.active = null;
    this.travel = null;
  }

  /** @returns {Promise<void>} */
  glideTo(charId, durationMs) {
    const pawn = this.byId[charId];
    if (!pawn) return Promise.resolve();
    const target = STATION_FOR_CHAR[charId]();
    pawn.visible = true;
    this.active = charId;
  return new Promise((resolve) => {
      const from = pawn.position.clone();
      this.travel = { pawn, from, to: target, t0: performance.now(), dur: durationMs, resolve };
    });
  }

  update() {
    const tr = this.travel;
    if (!tr) return;
    const u = Math.min(1, (performance.now() - tr.t0) / tr.dur);
    const ease = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
    tr.pawn.position.lerpVectors(tr.from, tr.to, ease);
    tr.pawn.position.y += Math.sin(u * Math.PI) * 0.12;
    if (u >= 1) {
      this.travel = null;
      tr.resolve();
    }
  }
}