// Terreno de cada sede: gramado, calçada, rua, árvores, piscina da mansão, praça e estacionamento do prédio.
import * as THREE from 'three';
import { Lote, mistura } from './lote';
import type { Materiais } from './lote';
import type { PlantaDef } from './plantas';
import type { Piso, Pisos } from './texturas';

/** altura do chão do terreno (o piso da casa fica em y = 0, um degrau acima) */
export const GY = -0.15;

export interface Terreno { grupo: THREE.Group; agua: THREE.Texture | null; limites: { x0: number; x1: number; z0: number; z1: number } }
type Rect = { x0: number; z0: number; x1: number; z1: number };

export function criaTerreno(nivel: number, def: PlantaDef, pisos: Pisos, mats: Materiais, matPiso: (p: Piso, extra?: THREE.MeshStandardMaterialParameters) => THREE.Material, corTime: number, rnd: () => number): Terreno {
  const grupo = new THREE.Group();
  const L = new Lote();
  const ox = -def.w / 2, oz = -def.d / 2;
  const lw = def.lote.w, ld = def.lote.d;
  const lim = { x0: -lw / 2, x1: lw / 2, z0: oz - ((ld - def.d - 5.8) / 2 - def.lote.recuo), z1: 0 };
  lim.z1 = lim.z0 + ld;
  const rua = lim.z1 - 4, calcada = rua - 1.8;
  let agua: THREE.Texture | null = null;

  const plano = (r: Rect, p: Piso, y: number, extra?: THREE.MeshStandardMaterialParameters) => {
    const w = r.x1 - r.x0, d = r.z1 - r.z0;
    if (w <= 0.01 || d <= 0.01) return;
    const g = new THREE.PlaneGeometry(w, d);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (r.x0 + uv.getX(i) * w) / p.tam, (r.z0 + (1 - uv.getY(i)) * d) / p.tam);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, matPiso(p, extra));
    m.position.set(r.x0 + w / 2, y, r.z0 + d / 2);
    m.receiveShadow = true;
    grupo.add(m);
    return m;
  };
  const comFuro = (r: Rect, f: Rect | null, p: Piso, y: number) => {
    if (!f) { plano(r, p, y); return; }
    plano({ x0: r.x0, z0: r.z0, x1: r.x1, z1: f.z0 }, p, y);
    plano({ x0: r.x0, z0: f.z1, x1: r.x1, z1: r.z1 }, p, y);
    plano({ x0: r.x0, z0: f.z0, x1: f.x0, z1: f.z1 }, p, y);
    plano({ x0: f.x1, z0: f.z0, x1: r.x1, z1: f.z1 }, p, y);
  };

  // ---------- peças ----------
  const arvore = (x: number, z: number, e = 1) => {
    const h = 1.6 * e, v = [0x3f8f4a, 0x4a9a44, 0x357a3f][Math.floor(rnd() * 3)];
    L.cil(0.16 * e, h, x, GY, z, 0x6b4a2f, 'f', 0.11 * e, 8);
    L.esf(1.25 * e, x, GY + h + 0.8 * e, z, v, 'f', 1, 0.95, 1);
    L.esf(0.85 * e, x + 0.8 * e, GY + h + 0.4 * e, z + 0.3 * e, mistura(v, 0x000000, 0.12));
    L.esf(0.8 * e, x - 0.7 * e, GY + h + 0.55 * e, z - 0.4 * e, mistura(v, 0xffffff, 0.1));
    L.esf(0.7 * e, x + 0.1 * e, GY + h + 1.6 * e, z - 0.2 * e, mistura(v, 0xffffff, 0.16));
  };
  const palmeira = (x: number, z: number) => {
    const h = 4.6 + rnd() * 1.2;
    for (let i = 0; i < 6; i++) L.cil(0.16 - i * 0.012, h / 6 + 0.02, x + i * 0.06, GY + (h / 6) * i, z, i % 2 ? 0x8a6e4b : 0x7d6242, 'f', 0.15 - i * 0.012, 8);
    const tx = x + 0.36, ty = GY + h;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      L.cx(2.0, 0.05, 0.5, tx + Math.cos(a) * 0.9, ty - 0.22, tz(z, a, 0.9), 0x3f8f4a, 'f', -a, 0, -0.35);
      L.cx(1.0, 0.05, 0.36, tx + Math.cos(a) * 2.0, ty - 0.85, tz(z, a, 2.0), 0x357a3f, 'f', -a, 0, -0.9);
    }
    L.esf(0.2, tx, ty - 0.1, z, 0x6b4a2f);
  };
  const tz = (z: number, a: number, r: number) => z + Math.sin(a) * r;
  const arbusto = (x: number, z: number, r = 0.5) => { L.esf(r, x, GY + r * 0.7, z, 0x3a7f3f, 'f', 1, 0.8, 1); L.esf(r * 0.7, x + r * 0.6, GY + r * 0.5, z + r * 0.2, 0x4a9a44, 'f', 1, 0.8, 1); };
  const cerca = (x0: number, z0: number, x1: number, z1: number) => { L.cx(Math.abs(x1 - x0) + 0.7, 1.0, Math.abs(z1 - z0) + 0.7, (x0 + x1) / 2, GY, (z0 + z1) / 2, 0x2f6b34); L.cx(Math.abs(x1 - x0) + 0.5, 0.12, Math.abs(z1 - z0) + 0.5, (x0 + x1) / 2, GY + 1.0, (z0 + z1) / 2, 0x3a7f3f); };
  const carro = (x: number, z: number, ry: number, cor: number) => {
    L.empilha(x, GY, z, ry);
    L.cx(1.85, 0.5, 4.3, 0, 0.32, 0, cor, 'l'); L.cx(1.65, 0.5, 2.3, 0, 0.82, 0.15, 0x1c2630, 'l'); L.cx(1.67, 0.06, 2.1, 0, 1.3, 0.15, cor, 'l');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { L.rolo(0.34, 0.24, sx * 0.86, 0.34, sz * 1.35, 0x15161a, 'x', 'f', 14); L.rolo(0.18, 0.26, sx * 0.86, 0.34, sz * 1.35, 0xb9bec6, 'x', 'l', 10); }
    for (const sx of [-1, 1]) { L.cx(0.4, 0.14, 0.04, sx * 0.62, 0.58, -2.15, 0xfff6d8, 'e'); L.cx(0.4, 0.12, 0.04, sx * 0.62, 0.6, 2.15, 0xff2a2a, 'e'); }
    L.desempilha();
  };
  const espreguicadeira = (x: number, z: number, ry: number) => { L.empilha(x, GY, z, ry); L.cx(0.7, 0.08, 1.4, 0, 0.26, 0.25, 0xf5f5f0); L.cx(0.7, 0.08, 0.7, 0, 0.4, -0.7, 0xf5f5f0, 'f', 0, -0.5); for (const sx of [-1, 1]) for (const sz of [-0.6, 0.8]) L.cx(0.05, 0.26, 0.05, sx * 0.3, 0, sz, 0xb9bec6); L.cx(0.6, 0.03, 0.9, 0, 0.34, 0.4, corTime); L.desempilha(); };
  const guardaSol = (x: number, z: number, cor: number) => { L.cil(0.03, 2.4, x, GY, z, 0xdfe3e8, 'l'); L.cil(1.5, 0.45, x, GY + 2.2, z, cor, 'f', 0.05, 10); L.cil(0.25, 0.06, x, GY, z, 0x8d939b); };
  const poste = (x: number, z: number) => { L.cil(0.04, 0.8, x, GY, z, 0x23262c); L.esf(0.11, x, GY + 0.88, z, 0xfff0c8, 'e'); };
  const bandeira = (x: number, z: number) => { L.cil(0.05, 6.5, x, GY, z, 0xdfe3e8, 'l', 0.04); L.cx(1.7, 1.05, 0.03, x + 0.9, GY + 5.3, z, corTime); L.cx(1.7, 0.2, 0.035, x + 0.9, GY + 5.7, z, 0xffffff); L.esf(0.09, x, GY + 6.55, z, 0xf2c037, 'l'); };
  const canteiro = (x: number, z: number, w: number, d: number) => { L.cx(w, 0.22, d, x, GY, z, 0x6a4a34); const C = [0xe8524f, 0xf2c037, 0xec4899, 0xffffff, 0x7c5cff]; for (let i = 0; i < Math.round(w * d * 5); i++) { const px = x + (rnd() - 0.5) * (w - 0.3), pz = z + (rnd() - 0.5) * (d - 0.2); L.esf(0.13, px, GY + 0.3, pz, 0x3a7f3f); L.esf(0.07, px, GY + 0.42, pz, C[Math.floor(rnd() * C.length)]); } };

  // ---------- base: moldura de terra, rua e calçada ----------
  const cz = (lim.z0 + lim.z1) / 2;
  for (const s of [-1, 1]) { L.cx(0.5, 1.5, ld, s * (lw / 2 - 0.25), GY - 1.5, cz, 0x6b4f3a); L.cx(lw, 1.5, 0.5, 0, GY - 1.5, s > 0 ? lim.z1 - 0.25 : lim.z0 + 0.25, s > 0 ? 0x4a4c52 : 0x6b4f3a); }
  L.cx(lw, 0.1, ld, 0, GY - 1.55, cz, 0x4a3828);
  plano({ x0: lim.x0, z0: rua, x1: lim.x1, z1: lim.z1 }, pisos.asfalto, GY - 0.06);
  plano({ x0: lim.x0, z0: calcada, x1: lim.x1, z1: rua + 0.02 }, pisos.pedra, GY + 0.004);
  L.cx(lw, 0.1, 0.16, 0, GY - 0.07, rua + 0.02, 0xb9bec6);                         // meio-fio
  for (let x = lim.x0 + 1.5; x < lim.x1 - 2; x += 4.5) L.cx(2.2, 0.01, 0.14, x + 1.1, GY - 0.055, rua + 2.0, 0xf2e6a8);   // faixa da rua

  const entradas = def.andares[0].entradas ?? [];
  const ex = entradas.length ? ox + entradas[0].i + (nivel === 3 ? 1 : 0.5) : 0;
  const ez = entradas.length ? oz + entradas[0].pos : def.d / 2;
  const casa: Rect = { x0: ox - 2.2, z0: oz - 2.2, x1: -ox + 2.2, z1: -oz + 2.2 };
  const evita: Rect[] = [casa, { x0: ex - 2, z0: ez, x1: ex + 2, z1: lim.z1 }, { x0: lim.x0, z0: calcada - 0.8, x1: lim.x1, z1: lim.z1 }];
  const quintal: Rect = { x0: lim.x0, z0: lim.z0, x1: lim.x1, z1: calcada };
  let furo: Rect | null = null;

  if (nivel === 2) {
    // piscina no pátio do U
    furo = { x0: ox + 9.2, z0: oz + 12.2, x1: ox + 17.2, z1: oz + 16.4 };
    const pat: Rect = { x0: ox + 8, z0: oz + 11, x1: ox + 22, z1: oz + 19.5 };
    evita.push({ x0: pat.x0 - 1, z0: pat.z0, x1: pat.x1 + 1, z1: pat.z1 + 1 });
    comFuro(quintal, furo, pisos.grama, GY);
    comFuro(pat, furo, pisos.pedra, GY + 0.012);
    const fw = furo.x1 - furo.x0, fd = furo.z1 - furo.z0, fx = (furo.x0 + furo.x1) / 2, fz = (furo.z0 + furo.z1) / 2;
    L.cx(fw, 0.05, fd, fx, GY - 1.25, fz, 0x8fd8f0, 'l');
    for (const s of [-1, 1]) { L.cx(fw + 0.3, 1.3, 0.15, fx, GY - 1.25, fz + s * (fd / 2 + 0.075), 0x7fcbe6, 'l'); L.cx(0.15, 1.3, fd, fx + s * (fw / 2 + 0.075), GY - 1.25, fz, 0x7fcbe6, 'l'); }
    for (const s of [-1, 1]) { L.cx(fw + 0.9, 0.07, 0.45, fx, GY + 0.01, fz + s * (fd / 2 + 0.2), 0xeee9df); L.cx(0.45, 0.07, fd, fx + s * (fw / 2 + 0.2), GY + 0.01, fz, 0xeee9df); }
    const m = plano(furo, pisos.agua, GY - 0.14, { transparent: true, opacity: 0.82, roughness: 0.06, metalness: 0.1, emissive: new THREE.Color(0x0b4f73), emissiveIntensity: 0.35 });
    if (m) { m.receiveShadow = false; agua = pisos.agua.mapa; }
    for (const s of [-1, 1]) { L.cil(0.025, 0.9, furo.x1 - 0.5, GY - 0.5, furo.z0 + 0.2 + (s + 1) * 0.25, 0xdfe3e8, 'l'); }   // escada da piscina
    for (let i = 0; i < 4; i++) espreguicadeira(furo.x0 + 1.0 + i * 1.9, furo.z1 + 1.5, Math.PI);
    guardaSol(furo.x0 + 1.95, furo.z1 + 1.7, corTime); guardaSol(furo.x0 + 5.75, furo.z1 + 1.7, 0xf5f5f0);
    L.esf(0.28, fx - 1.5, GY - 0.02, fz + 0.4, 0xff5a8a, 'l'); L.esf(0.5, fx + 2.0, GY - 0.12, fz - 0.6, 0xffe14a, 'l', 1, 0.3, 1);   // bola e boia
    for (const [px, pz] of [[pat.x0 - 3, pat.z1 + 1], [pat.x1 + 3, pat.z1 + 1], [lim.x0 + 4, calcada - 5], [lim.x1 - 4, calcada - 5], [lim.x0 + 3.5, oz + 4], [lim.x1 - 3.5, oz + 4]]) palmeira(px, pz);
    for (let i = 0; i < 5; i++) poste(pat.x1 + 0.4, pat.z0 + 1 + i * 1.9);
    // garagem aberta à direita
    plano({ x0: lim.x1 - 9.5, z0: calcada - 7, x1: lim.x1 - 2.5, z1: calcada }, pisos.pedra, GY + 0.01);
    evita.push({ x0: lim.x1 - 10.5, z0: calcada - 8, x1: lim.x1, z1: calcada });
    carro(lim.x1 - 7.6, calcada - 3.6, 0, 0xd8433c); carro(lim.x1 - 4.6, calcada - 3.6, 0, 0xf0f2f5);
  } else if (nivel === 3) {
    // praça de pedra, canteiros e estacionamento
    plano(quintal, pisos.praca, GY);
    const est: Rect = { x0: -ox + 3.5, z0: oz - 1, x1: lim.x1 - 1, z1: calcada - 1 };
    plano(est, pisos.asfalto, GY + 0.01);
    evita.push({ x0: est.x0 - 1, z0: est.z0 - 1, x1: est.x1 + 1, z1: est.z1 + 1 });
    const cores = [0x2f7fe0, 0xf0f2f5, 0x23262c, 0xd8433c, 0x8d939b];
    for (let i = 0; i < 5; i++) { const z = est.z0 + 2.2 + i * 3.1; if (z > est.z1 - 1.5) break; L.cx(est.x1 - est.x0 - 1, 0.012, 0.12, (est.x0 + est.x1) / 2, GY + 0.012, z - 1.55, 0xf5f5f0); if (i !== 2) carro(est.x0 + 3.0, z, Math.PI / 2, cores[i]); }
    // ônibus do time
    const bz = est.z0 + 4;
    L.empilha(est.x1 - 2.6, GY, bz + 3, 0);
    L.cx(2.5, 2.7, 10, 0, 0.45, 0, corTime, 'l'); L.cx(2.52, 0.9, 9.2, 0, 1.75, 0, 0x1c2630, 'l'); L.cx(2.52, 0.3, 10.02, 0, 0.9, 0, 0xffffff);
    for (const sx of [-1, 1]) for (const sz of [-3.4, 3.2]) L.rolo(0.5, 0.3, sx * 1.15, 0.5, sz, 0x15161a, 'x', 'f', 14);
    L.desempilha();
    for (const s of [-1, 1]) { canteiro(ex + s * 4.2, -oz + 2.4, 2.6, 1.2); bandeira(ex + s * 7.2, -oz + 3.6); }
    for (let i = 0; i < 6; i++) poste(ex - 6 + i * 2.4, calcada - 0.5);
    L.cx(4.2, 0.02, calcada - ez - 0.4, ex, GY + 0.004, (ez + calcada) / 2, mistura(corTime, 0x30333a, 0.55));   // passarela na cor do time
  } else {
    plano(quintal, pisos.grama, GY);
    if (nivel === 1) {
      // quintal com deck, churrasqueira e mesa
      const dk: Rect = { x0: lim.x0 + 2, z0: oz + 1, x1: ox - 1.2, z1: oz + 8 };
      plano(dk, pisos.deck, GY + 0.05); L.cx(dk.x1 - dk.x0, 0.05, dk.z1 - dk.z0, (dk.x0 + dk.x1) / 2, GY, (dk.z0 + dk.z1) / 2, 0x6e4a2e);
      evita.push({ x0: dk.x0 - 1, z0: dk.z0 - 1, x1: dk.x1 + 1, z1: dk.z1 + 1 });
      const bx = dk.x0 + 1, bz = dk.z0 + 1.2;
      L.cx(1.2, 0.9, 0.6, bx, GY + 0.05, bz, 0x8a4a3a); L.cx(1.0, 0.9, 0.5, bx, GY + 0.95, bz, 0x9c5a48); L.cx(0.5, 1.2, 0.4, bx, GY + 1.85, bz, 0x8a4a3a); L.cx(0.8, 0.02, 0.4, bx, GY + 1.0, bz + 0.1, 0xff7a2a, 'e');
      const mx = (dk.x0 + dk.x1) / 2 + 0.5, mz = dk.z0 + 4.4;
      L.cx(2.0, 0.06, 1.0, mx, GY + 0.78, mz, 0xc9a678); for (const sx of [-0.85, 0.85]) L.cx(0.08, 0.75, 0.8, mx + sx, GY + 0.05, mz, 0x5a4030);
      for (const sz of [-0.8, 0.8]) L.cx(1.9, 0.06, 0.35, mx, GY + 0.48, mz + sz, 0xc9a678);
      guardaSol(mx, mz, corTime);
      carro(-ox + 5.2, calcada - 4.2, 0, 0x2f7fe0);
      plano({ x0: -ox + 3.4, z0: calcada - 7.5, x1: -ox + 7, z1: calcada }, pisos.pedra, GY + 0.01);
      evita.push({ x0: -ox + 2.4, z0: calcada - 8.5, x1: -ox + 8, z1: calcada });
    }
    // caixa de correio, lixeiras e canteiros na frente
    L.cx(0.08, 1.0, 0.08, ex + 1.6, GY, calcada - 0.5, 0x5a4030); L.cx(0.3, 0.24, 0.45, ex + 1.6, GY + 1.0, calcada - 0.5, corTime, 'l');
    L.cx(0.55, 0.9, 0.6, ex - 2.6, GY, calcada - 0.6, 0x2f8f57); L.cx(0.55, 0.9, 0.6, ex - 3.3, GY, calcada - 0.6, 0x3a6fb0);
    canteiro(ex - 2.6, -oz + 0.6, 2.4, 0.7); canteiro(ex + 2.6, -oz + 0.6, 2.4, 0.7);
  }
  // caminho da porta até a calçada
  if (nivel !== 3) plano({ x0: ex - 0.9, z0: ez, x1: ex + 0.9, z1: calcada }, pisos.pedra, GY + 0.014);
  L.cx(nivel === 3 ? 3.4 : 1.8, 0.14, 0.9, ex, GY, ez + 0.45, 0xcfd3d8);    // degrau da entrada
  if (nivel !== 3) for (let z = ez + 2; z < calcada - 1; z += 3) { poste(ex - 1.15, z); poste(ex + 1.15, z); }

  // cerca viva nos fundos e nas laterais
  if (nivel !== 3) {
    cerca(lim.x0 + 0.8, lim.z0 + 0.8, lim.x1 - 0.8, lim.z0 + 0.8);
    cerca(lim.x0 + 0.8, lim.z0 + 0.8, lim.x0 + 0.8, calcada - 1.2);
    cerca(lim.x1 - 0.8, lim.z0 + 0.8, lim.x1 - 0.8, calcada - 1.2);
    bandeira(ex + 3.4, calcada - 1.2);
  } else for (const s of [-1, 1]) L.cx(0.3, 0.6, calcada - lim.z0, s * (lw / 2 - 0.5), GY, (lim.z0 + calcada) / 2, 0x8d939b);

  // árvores e arbustos onde houver espaço
  const dentro = (x: number, z: number, m: number) => evita.some(r => x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m) || (furo ? x > furo.x0 - 2 && x < furo.x1 + 2 && z > furo.z0 - 2 && z < furo.z1 + 2 : false);
  const nArv = [7, 10, 9, 7][nivel];
  const postas: [number, number][] = [];
  for (let t = 0, n = 0; t < 400 && n < nArv; t++) {
    const x = lim.x0 + 2.5 + rnd() * (lw - 5), z = lim.z0 + 2.5 + rnd() * (calcada - lim.z0 - 4);
    if (dentro(x, z, 1.6) || postas.some(p => Math.hypot(p[0] - x, p[1] - z) < 4.5)) continue;
    if (nivel === 3) { L.cx(1.5, 0.3, 1.5, x, GY, z, 0x8d939b); arvore(x, z, 0.85 + rnd() * 0.25); }
    else arvore(x, z, 0.8 + rnd() * 0.55);
    postas.push([x, z]); n++;
  }
  if (nivel !== 3) for (let t = 0, n = 0; t < 200 && n < 10 + nivel * 4; t++) {
    const x = lim.x0 + 2 + rnd() * (lw - 4), z = lim.z0 + 2 + rnd() * (calcada - lim.z0 - 3.5);
    if (dentro(x, z, 0.4) || postas.some(p => Math.hypot(p[0] - x, p[1] - z) < 2)) continue;
    arbusto(x, z, 0.35 + rnd() * 0.3); n++;
  }

  for (const m of L.malhas(mats)) grupo.add(m);
  return { grupo, agua, limites: lim };
}
