import * as THREE from 'three';
import { LAYOUT } from './layout.js';
import { CHARACTER, ROOM } from './palette.js';
import { energyDashTexture } from './textures.js';

/**
 * Glowing floor energy paths: foresight traps → clocks → levers → resonance panel → gate.
 * Visible in Option C PLAN/EXECUTE to show causal order.
 */
export class ChallengeConduits {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.name = 'challengeConduits';
    scene.add(this.group);
    this.fade = 0;
    this.pulse = 0;

    const tex = energyDashTexture();
    const mkMat = (hex) =>
      new THREE.MeshBasicMaterial({
        map: tex,
        color: new THREE.Color(hex).multiplyScalar(1.8),
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

    const waypoints = this._waypoints();
    this.segments = [];
    for (let i = 0; i < waypoints.length - 1; i++) {
      const a = waypoints[i];
      const b = waypoints[i + 1];
      const mid = a.clone().lerp(b, 0.5);
      mid.y = 0.04;
      const len = a.distanceTo(b);
      const geo = new THREE.PlaneGeometry(0.22, len, 1, Math.max(8, Math.floor(len * 3)));
      const mat = mkMat(i < 1 ? CHARACTER.anne.flash : i < 2 ? CHARACTER.maya.main : i < 3 ? CHARACTER.eli.main : CHARACTER.vibrion.main);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.copy(mid);
      mesh.lookAt(b.x, mid.y, b.z);
      mesh.rotateY(Math.PI / 2);
      this.group.add(mesh);
      this.segments.push({ mesh, mat, index: i, baseColor: mat.color.clone() });
    }

    // Node orbs at each station
    this.nodes = waypoints.slice(0, -1).map((p, i) => {
      const c = [CHARACTER.anne, CHARACTER.maya, CHARACTER.eli, CHARACTER.vibrion][i];
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(c.flash).multiplyScalar(2.2),
        transparent: true,
        opacity: 0.7,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), mat);
      mesh.position.set(p.x, 0.08, p.z);
      this.group.add(mesh);
      return { mesh, mat };
    });
  }

  _waypoints() {
    const trapMid = LAYOUT.traps.reduce((acc, [x, z]) => acc.add(new THREE.Vector3(x, 0, z)), new THREE.Vector3()).multiplyScalar(1 / LAYOUT.traps.length);
    const clocks = new THREE.Vector3(...LAYOUT.clocks.heroRow.position);
    const leverX = (LAYOUT.levers.xs[0] + LAYOUT.levers.xs[LAYOUT.levers.xs.length - 1]) / 2;
    const levers = new THREE.Vector3(leverX, 0, LAYOUT.levers.z);
    const panel = new THREE.Vector3(LAYOUT.panel.x, 0, LAYOUT.panel.z);
    const gate = new THREE.Vector3(0, 0, LAYOUT.gate.z + 0.8);
    return [trapMid, clocks, levers, panel, gate];
  }

  setVisible(on) {
    this.targetFade = on ? 1 : 0;
  }

  setStepHighlight(step) {
    this.highlightStep = step;
  }

  flashFail(step) {
    this.failFlash = { step, t: 0 };
  }

  /** After 2+ execute fails: ambient pulse on one segment only (not the whole chain). */
  setPassivePulse(segmentIndex) {
    this.passivePulseIndex = segmentIndex;
  }

  update(dt, t) {
    this.targetFade ??= 0;
    this.fade += (this.targetFade - this.fade) * (1 - Math.exp(-4 * dt));
    this.group.visible = this.fade > 0.02;
    if (!this.group.visible) return;

    if (this.failFlash) {
      this.failFlash.t += dt;
      if (this.failFlash.t > 1.2) this.failFlash = null;
    }

    this.segments.forEach((s) => {
      const lit = this.highlightStep == null || s.index <= this.highlightStep;
      const fail = this.failFlash?.step === s.index;
      const passive =
        this.passivePulseIndex != null &&
        s.index === this.passivePulseIndex &&
        this.failFlash == null;
      const breathe = passive ? 0.55 + 0.45 * Math.sin(t * 3.6) : 1;
      const wobble = fail ? 0.35 + 0.65 * Math.sin(t * 28) : 1;
      const baseOp = (lit ? 0.52 : 0.18) * this.fade * wobble;
      s.mat.opacity = passive ? Math.min(0.98, baseOp * (1.35 + breathe * 0.85)) : baseOp;
      if (fail) s.mat.color.set(ROOM.warning).multiplyScalar(3);
      else {
        s.mat.color.copy(s.baseColor);
        if (passive) s.mat.color.multiplyScalar(1.35 + breathe * 0.55);
      }
      const widthScale = passive ? 1 + breathe * 0.55 : 1;
      s.mesh.scale.set(widthScale, 1 + (passive ? breathe * 0.12 : 0), 1);
      s.mat.map.offset.y = (t * (passive ? 0.85 : 0.35) + s.index * 0.1) % 1;
    });
    this.nodes.forEach((n, i) => {
      const fail = this.failFlash?.step === i;
      const passive = this.passivePulseIndex === i && this.failFlash == null;
      const breathe = passive ? 0.5 + 0.5 * Math.sin(t * 3.6) : 0.45 + 0.35 * Math.sin(t * 2 + i);
      n.mat.opacity = breathe * this.fade * (fail ? 1.4 : passive ? 1.65 : 1);
      if (fail) n.mat.color.set(ROOM.warning).multiplyScalar(2.5);
      else if (passive) {
        n.mesh.scale.setScalar(1 + breathe * 0.35);
      } else {
        n.mesh.scale.setScalar(1);
      }
    });
  }
}