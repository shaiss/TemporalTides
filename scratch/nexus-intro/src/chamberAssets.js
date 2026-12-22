import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { assetUrl } from './assetUrl.js';
import { ROOM } from './palette.js';
import { structureMaterial } from './materials.js';
import { floorInlayTexture, wallSeamTexture } from './textures.js';

const loader = new GLTFLoader();
const texLoader = new THREE.TextureLoader();
const rgbeLoader = new RGBELoader();

function loadTexture(path, { colorSpace = THREE.SRGBColorSpace, repeat } = {}) {
  return new Promise((resolve, reject) => {
    texLoader.load(
      assetUrl(path),
      (tex) => {
        tex.colorSpace = colorSpace;
        tex.anisotropy = 4;
        if (repeat) {
          tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
          tex.repeat.set(repeat[0], repeat[1]);
        }
        resolve(tex);
      },
      undefined,
      reject,
    );
  });
}

function loadGltf(path) {
  return new Promise((resolve, reject) => {
    loader.load(assetUrl(path), (g) => resolve(g.scene), undefined, reject);
  });
}

function loadHdri(renderer, path) {
  return new Promise((resolve, reject) => {
    rgbeLoader.load(
      assetUrl(path),
      (tex) => {
        const pmrem = new THREE.PMREMGenerator(renderer);
        pmrem.compileEquirectangularShader();
        const env = pmrem.fromEquirectangular(tex).texture;
        tex.dispose();
        pmrem.dispose();
        resolve(env);
      },
      undefined,
      reject,
    );
  });
}

function fallbackEnv(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  return env;
}

async function pbrSet(prefix, colorTint, repeat = [4, 4]) {
  const [map, normalMap, roughnessMap] = await Promise.all([
    loadTexture(`${prefix}_diff.jpg`, { repeat }),
    loadTexture(`${prefix}_nor.jpg`, { colorSpace: THREE.LinearSRGBColorSpace, repeat }),
    loadTexture(`${prefix}_rough.jpg`, { colorSpace: THREE.LinearSRGBColorSpace, repeat }),
  ]);
  return { map, normalMap, roughnessMap, color: new THREE.Color(colorTint) };
}

/**
 * HDRI + PBR surfaces + hero GLBs. On failure, leaves the procedural RoomEnvironment shell intact.
 */
export async function applyChamberVisualUpgrade(renderer, scene, ctx) {
  const { room, gate, clocks } = ctx;
  try {
    const env = await loadHdri(renderer, 'assets/hdri/studio_small_09_1k.hdr');
    if (scene.environment?.isTexture && scene.environment !== env) scene.environment.dispose?.();
    scene.environment = env;
    scene.environmentIntensity = 0.48;

    const [floorMaps, wallMaps, daisMaps] = await Promise.all([
      pbrSet('assets/pbr/floor/floor', ROOM.floor, [6, 6]),
      pbrSet('assets/pbr/wall/wall', ROOM.wall, [10, 2]),
      pbrSet('assets/pbr/dais/dais', 0x3a4468, [2, 2]),
    ]);

    room.applyPbrMaterials?.({ floor: floorMaps, wall: wallMaps });

    const daisMat = new THREE.MeshStandardMaterial({
      map: daisMaps.map,
      normalMap: daisMaps.normalMap,
      roughnessMap: daisMaps.roughnessMap,
      color: daisMaps.color,
      metalness: 0.15,
      roughness: 1,
      envMapIntensity: 0.85,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      map: daisMaps.map,
      normalMap: daisMaps.normalMap,
      roughnessMap: daisMaps.roughnessMap,
      color: new THREE.Color(0x646cff),
      metalness: 0.35,
      roughness: 1,
      emissive: ROOM.primary,
      emissiveIntensity: 0.16,
      envMapIntensity: 0.9,
    });

    await Promise.all([
      placeCentralDais(scene, daisMat, accentMat),
      gate?.attachHeroModel?.(),
      clocks?.attachShellModel?.(structureMaterial(ROOM.silver, { metalness: 0.92, roughness: 0.2, envMapIntensity: 1.05 })),
    ]);

    scene.environmentIntensity = 0.42;
    renderer.toneMappingExposure = 1.08;
    return { ok: true };
  } catch (err) {
    console.warn('[nexus-intro] chamber visual upgrade failed; using procedural fallback.', err);
    if (!scene.environment) scene.environment = fallbackEnv(renderer);
    return { ok: false, error: err };
  }
}

async function placeCentralDais(scene, diskMat, rimMat) {
  const group = new THREE.Group();
  group.position.set(0, 0, -4.35);
  try {
    const model = await loadGltf('assets/models/central_dais.glb');
    let i = 0;
    model.traverse((o) => {
      if (!o.isMesh) return;
      const isRing = o.name === 'DaisRing';
      o.material = isRing ? rimMat.clone() : diskMat.clone();
      o.receiveShadow = true;
    });
    group.add(model);
  } catch {
    const disk = new THREE.Mesh(new THREE.CircleGeometry(2.85, 96), diskMat.clone());
    disk.rotation.x = -Math.PI / 2;
    disk.receiveShadow = true;
    group.add(disk);
  }
  scene.add(group);
}

export { loadGltf, loadTexture, fallbackEnv };