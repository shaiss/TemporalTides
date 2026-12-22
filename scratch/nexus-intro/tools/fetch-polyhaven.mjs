#!/usr/bin/env node
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets');

const ASSETS = [
  {
    id: 'studio_small_09',
    type: 'hdri',
    out: 'hdri/studio_small_09_1k.hdr',
    pick: (j) => j.hdri?.['1k']?.hdr?.url,
  },
  {
    id: 'concrete_floor_worn_001',
    outDir: 'pbr/floor',
    maps: [
      ['floor_diff.jpg', (j) => j.Diffuse?.['1k']?.jpg?.url],
      ['floor_nor.jpg', (j) => j.nor_gl?.['1k']?.jpg?.url],
      ['floor_rough.jpg', (j) => j.Rough?.['1k']?.jpg?.url],
    ],
  },
  {
    id: 'concrete_wall_007',
    outDir: 'pbr/wall',
    maps: [
      ['wall_diff.jpg', (j) => j.Diffuse?.['1k']?.jpg?.url],
      ['wall_nor.jpg', (j) => j.nor_gl?.['1k']?.jpg?.url],
      ['wall_rough.jpg', (j) => j.Rough?.['1k']?.jpg?.url],
    ],
  },
  {
    id: 'marble_01',
    outDir: 'pbr/dais',
    maps: [
      ['dais_diff.jpg', (j) => j.Diffuse?.['1k']?.jpg?.url],
      ['dais_nor.jpg', (j) => j.nor_gl?.['1k']?.jpg?.url],
      ['dais_rough.jpg', (j) => j.Rough?.['1k']?.jpg?.url],
    ],
  },
];

async function dl(url, dest) {
  mkdirSync(dirname(dest), { recursive: true });
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} → ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(dest, buf);
  return buf.length;
}

let total = 0;
for (const spec of ASSETS) {
  const meta = await fetch(`https://api.polyhaven.com/files/${spec.id}`).then((r) => r.json());
  if (spec.type === 'hdri') {
    const url = spec.pick(meta);
    const n = await dl(url, join(root, spec.out));
    console.log(spec.out, n);
    total += n;
  } else {
    for (const [name, pick] of spec.maps) {
      const url = pick(meta);
      if (!url) throw new Error(`missing map ${name} for ${spec.id}`);
      const dest = join(root, spec.outDir, name);
      const n = await dl(url, dest);
      console.log(join(spec.outDir, name), n);
      total += n;
    }
  }
}
console.log('total_bytes', total);