// Bonecos estilizados dos jogadores: sentados, em pé, deitados (fixos) e andando (animados).
import * as THREE from 'three';
import { Lote, hex, mistura } from './lote';
import type { PessoaSpec } from './spec';

const PELES = [0xf2c9a4, 0xe0ac7e, 0xc68a5c, 0x9c6a43, 0x6f4a2f, 0xf7d7bd];
const CABELOS = [0x1c1612, 0x3a2414, 0x6b4423, 0xd9b36a, 0x111111, 0x8a2f1d, 0x2b4fa8, 0xd94f8a];
const CALCAS = [0x23262e, 0x2d3447, 0x3b3f4a, 0x1b1d22];
const TENIS = [0xf2f2f2, 0x22252b, 0xd8433c, 0x2f7fe0];

export interface Visual { camisa: number; detalhe: number; pele: number; cabelo: number; calca: number; tenis: number; corte: number }
export function visual(p: PessoaSpec): Visual {
  const s = p.semente;
  const camisa = hex(p.cor);
  return {
    camisa, detalhe: mistura(camisa, 0xffffff, 0.75),
    pele: PELES[s % PELES.length], cabelo: CABELOS[(s >>> 3) % CABELOS.length],
    calca: CALCAS[(s >>> 7) % CALCAS.length], tenis: TENIS[(s >>> 9) % TENIS.length], corte: (s >>> 11) % 4,
  };
}

function cabeca(b: Lote, v: Visual, y: number, z = 0, fone = false) {
  b.cil(0.055, 0.1, 0, y - 0.2, z, v.pele);
  b.esf(0.155, 0, y, z, v.pele, 'f', 1, 1.08, 1);
  // cabelo: 4 cortes
  if (v.corte === 0) b.esf(0.165, 0, y + 0.045, z + 0.02, v.cabelo, 'f', 1, 0.85, 1);
  else if (v.corte === 1) { b.esf(0.168, 0, y + 0.04, z + 0.025, v.cabelo, 'f', 1, 0.9, 1); b.cx(0.3, 0.2, 0.1, 0, y - 0.2, z + 0.1, v.cabelo); }
  else if (v.corte === 2) { b.esf(0.16, 0, y + 0.06, z + 0.01, v.cabelo, 'f', 1, 0.7, 1); b.cx(0.34, 0.035, 0.3, 0, y + 0.06, z - 0.06, v.camisa); b.cx(0.3, 0.02, 0.14, 0, y + 0.06, z - 0.22, v.camisa); }
  else { b.esf(0.17, 0, y + 0.05, z + 0.02, v.cabelo, 'f', 1, 0.8, 1); b.esf(0.07, 0, y + 0.2, z + 0.03, v.cabelo); }
  // rosto: olhos
  b.cx(0.03, 0.035, 0.02, -0.055, y, z - 0.148, 0x1a1a1a);
  b.cx(0.03, 0.035, 0.02, 0.055, y, z - 0.148, 0x1a1a1a);
  if (fone) {
    b.cx(0.36, 0.03, 0.05, 0, y + 0.165, z, 0x15171c, 'l');
    b.cx(0.05, 0.13, 0.12, -0.17, y - 0.06, z, 0x15171c, 'l');
    b.cx(0.05, 0.13, 0.12, 0.17, y - 0.06, z, 0x15171c, 'l');
    b.cx(0.012, 0.012, 0.13, -0.17, y - 0.07, z - 0.1, 0x15171c);
  }
}

function tronco(b: Lote, v: Visual, y: number, z = 0, h = 0.52) {
  b.cx(0.4, h, 0.22, 0, y, z, v.camisa);
  b.cx(0.3, 0.1, 0.24, 0, y + h - 0.02, z, v.camisa);        // ombros
  b.cx(0.14, 0.03, 0.225, 0, y + h + 0.06, z, v.detalhe);     // gola
  b.cx(0.405, 0.05, 0.225, 0, y + 0.1, z, v.detalhe);         // faixa do uniforme
}

/** sentado olhando para -z. ySeat = altura do assento. maos: 'mesa' (teclado), 'colo' */
export function sentado(b: Lote, x: number, z: number, ry: number, p: PessoaSpec, ySeat = 0.48, fone = false, maos: 'mesa' | 'colo' = 'mesa') {
  const v = visual(p);
  b.empilha(x, 0, z, ry);
  for (const s of [-1, 1]) {
    b.cx(0.15, 0.14, 0.46, s * 0.1, ySeat, -0.2, v.calca);                 // coxa
    b.cx(0.13, ySeat - 0.06, 0.13, s * 0.1, 0.06, -0.4, v.calca);          // canela
    b.cx(0.14, 0.07, 0.26, s * 0.1, 0, -0.45, v.tenis);                    // tênis
    if (maos === 'mesa') {
      b.cx(0.11, 0.12, 0.3, s * 0.25, ySeat + 0.34, -0.1, v.camisa, 'f', 0, -0.5);   // braço
      b.cx(0.09, 0.09, 0.3, s * 0.22, ySeat + 0.24, -0.36, v.pele, 'f', s * 0.25, 0.1); // antebraço
    } else {
      b.cx(0.11, 0.34, 0.12, s * 0.26, ySeat + 0.16, 0, v.camisa);
      b.cx(0.09, 0.09, 0.26, s * 0.22, ySeat + 0.13, -0.16, v.pele, 'f', s * 0.5);
    }
  }
  tronco(b, v, ySeat + 0.02, 0.02);
  cabeca(b, v, ySeat + 0.8, 0, fone);
  b.pessoas.push({ pos: b.ponto(0, ySeat + 0.7, 0), p });
  b.desempilha();
}

/** em pé, olhando para -z */
export function emPe(b: Lote, x: number, z: number, ry: number, p: PessoaSpec, y = 0, bracos: 'baixo' | 'frente' = 'baixo') {
  const v = visual(p);
  b.empilha(x, y, z, ry);
  for (const s of [-1, 1]) {
    b.cx(0.15, 0.74, 0.16, s * 0.1, 0.06, 0, v.calca);
    b.cx(0.14, 0.07, 0.27, s * 0.1, 0, -0.04, v.tenis);
    if (bracos === 'baixo') { b.cx(0.11, 0.3, 0.12, s * 0.26, 1.02, 0, v.camisa); b.cx(0.09, 0.28, 0.1, s * 0.26, 0.76, 0, v.pele); }
    else { b.cx(0.11, 0.12, 0.3, s * 0.26, 1.16, -0.12, v.camisa, 'f', 0, 0.35); b.cx(0.09, 0.09, 0.3, s * 0.24, 1.08, -0.38, v.pele); }
  }
  tronco(b, v, 0.8);
  cabeca(b, v, 1.58);
  b.pessoas.push({ pos: b.ponto(0, 1.35, 0), p });
  b.desempilha();
}

/** deitado numa cama: cabeça em -z, corpo ao longo de +z, coberto */
export function deitado(b: Lote, x: number, y: number, z: number, ry: number, p: PessoaSpec) {
  const v = visual(p);
  b.empilha(x, y, z, ry);
  b.esf(0.15, 0, 0.12, 0, v.pele);
  b.esf(0.16, 0, 0.14, -0.04, v.cabelo, 'f', 1, 0.8, 1);
  b.esf(0.3, 0, 0.06, 0.75, mistura(v.camisa, 0xffffff, 0.25), 'f', 1.05, 0.55, 2.3);
  b.pessoas.push({ pos: b.ponto(0, 0.15, 0.3), p });
  b.desempilha();
}

// ---------- andando (animado) ----------
export interface Andante { grupo: THREE.Group; p: PessoaSpec; passo(t: number, dt: number): void }

export function criaAndante(p: PessoaSpec, pts: [number, number][], mats: { f: THREE.Material; l: THREE.Material }, fase: number): Andante {
  const v = visual(p);
  const grupo = new THREE.Group();
  const corpo = new Lote();
  tronco(corpo, v, 0.8);
  cabeca(corpo, v, 1.58);
  for (const m of corpo.malhas({ f: mats.f, l: mats.l, e: mats.f, v: mats.f, j: mats.f })) grupo.add(m);
  const membro = (cores: [number, number, number][], x: number, y: number) => {
    const g = new THREE.Group(); g.position.set(x, y, 0);
    const l = new Lote();
    for (const [cor, y0, h] of cores) l.cx(cor === v.tenis ? 0.14 : 0.13, h, cor === v.tenis ? 0.27 : 0.14, 0, y0, cor === v.tenis ? -0.04 : 0, cor);
    for (const m of l.malhas({ f: mats.f, l: mats.l, e: mats.f, v: mats.f, j: mats.f })) g.add(m);
    grupo.add(g);
    return g;
  };
  const pernaE = membro([[v.calca, -0.74, 0.74], [v.tenis, -0.8, 0.07]], -0.1, 0.8);
  const pernaD = membro([[v.calca, -0.74, 0.74], [v.tenis, -0.8, 0.07]], 0.1, 0.8);
  const bracoE = membro([[v.camisa, -0.3, 0.3], [v.pele, -0.56, 0.27]], -0.26, 1.32);
  const bracoD = membro([[v.camisa, -0.3, 0.3], [v.pele, -0.56, 0.27]], 0.26, 1.32);

  // percurso de ida e volta entre os pontos
  const caminho = pts.length > 1 ? [...pts, ...pts.slice(1, -1).reverse()] : pts;
  let seg = Math.floor(fase * caminho.length) % caminho.length, u = (fase * 7) % 1, pausa = 0;
  const VEL = 0.85;
  const passo = (t: number, dt: number) => {
    const a = caminho[seg], c = caminho[(seg + 1) % caminho.length];
    const dx = c[0] - a[0], dz = c[1] - a[1], len = Math.hypot(dx, dz) || 1;
    let balanco = 0;
    if (pausa > 0) pausa -= dt;
    else {
      u += (VEL * dt) / len;
      balanco = Math.sin(t * 7 + fase * 20) * 0.55;
      if (u >= 1) { u = 0; seg = (seg + 1) % caminho.length; pausa = 0.6 + ((seg * 37 + p.semente) % 5) * 0.5; }
    }
    grupo.position.set(a[0] + dx * Math.min(u, 1), Math.abs(balanco) * 0.03, a[1] + dz * Math.min(u, 1));
    const alvo = Math.atan2(-dx, -dz);   // o boneco olha para -z
    let d = alvo - grupo.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
    grupo.rotation.y += d * Math.min(1, dt * 8);
    pernaE.rotation.x = balanco; pernaD.rotation.x = -balanco;
    bracoE.rotation.x = -balanco * 0.7; bracoD.rotation.x = balanco * 0.7;
  };
  grupo.traverse(o => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  passo(0, 0);
  return { grupo, p, passo };
}
