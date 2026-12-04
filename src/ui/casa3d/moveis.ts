// Móveis e equipamentos de cada cômodo, feitos de formas simples (sem modelos de terceiros).
// Convenção: dentro do cômodo, x vai de -W/2 a W/2, a parede do fundo fica em z = -D/2 e a porta em z = +D/2.
// Quem senta num móvel com giro 0 olha para -z (para o fundo).
import { Lote, hex, mistura } from './lote';
import { deitado, emPe, sentado } from './pessoas';
import type { CasaSpec, PessoaSpec } from './spec';

export interface Amb {
  b: Lote; W: number; D: number; nivel: number;
  portas: { x: number; z: number }[];
  /** true se o ponto está longe das portas (para não bloquear passagem) */
  livre(x: number, z: number, r?: number): boolean;
  spec: CasaSpec;
  /** próximo morador disponível (de um jogo específico, se pedido) */
  pega(jogo?: number): PessoaSpec | null;
  /** próximo morador que está dormindo */
  dorme(): PessoaSpec | null;
  rnd(): number;
  /** coloca alguém andando entre os pontos (coordenadas locais) */
  anda(pts: [number, number][]): void;
}

const MAD = 0x9a7350, MAD_ESC = 0x5a4030, MAD_CLARA = 0xc9a678, BRANCO = 0xeceff3, PRETO = 0x16181d, METAL = 0x9aa3ad, CINZA = 0x5b616c, CROMO = 0xc9d0d8;
const PI = Math.PI;

// ---------- peças básicas ----------
export function tapete(b: Lote, x: number, z: number, w: number, d: number, cor: number, ry = 0) {
  b.cx(w, 0.015, d, x, 0.012, z, cor, 'f', ry);
  b.cx(w - 0.25, 0.017, d - 0.25, x, 0.012, z, mistura(cor, 0xffffff, 0.18), 'f', ry);
}
export function planta(b: Lote, x: number, z: number, alt = 1.1, cor = 0x3f8f4a) {
  b.cil(0.2, 0.34, x, 0, z, 0xd9d4cc, 'f', 0.26, 12);
  b.cil(0.03, alt * 0.5, x, 0.3, z, 0x6b4a2f);
  b.esf(0.3, x, alt * 0.75, z, cor, 'f', 1, 1.15, 1);
  b.esf(0.22, x + 0.16, alt * 0.62, z + 0.1, mistura(cor, 0x000000, 0.15));
  b.esf(0.2, x - 0.14, alt * 0.9, z - 0.08, mistura(cor, 0xffffff, 0.12));
}
export function mesa(b: Lote, x: number, z: number, w: number, d: number, h: number, cor: number, ry = 0, pe = METAL) {
  b.empilha(x, 0, z, ry);
  b.cx(w, 0.045, d, 0, h - 0.045, 0, cor, 'l');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cx(0.05, h - 0.045, 0.05, sx * (w / 2 - 0.07), 0, sz * (d / 2 - 0.07), pe);
  b.desempilha();
}
export function cadeira(b: Lote, x: number, z: number, ry: number, cor = MAD_CLARA) {
  b.empilha(x, 0, z, ry);
  b.cx(0.42, 0.04, 0.42, 0, 0.44, 0, cor);
  b.cx(0.42, 0.45, 0.04, 0, 0.48, 0.2, cor);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cx(0.035, 0.44, 0.035, sx * 0.18, 0, sz * 0.18, PRETO);
  b.desempilha();
}
export function banqueta(b: Lote, x: number, z: number, cor = PRETO) {
  b.cil(0.17, 0.05, x, 0.68, z, cor, 'l', 0.17, 14);
  b.cil(0.025, 0.68, x, 0, z, CROMO, 'l');
  b.cil(0.18, 0.02, x, 0, z, CROMO, 'l', 0.18, 14);
}
export function sofa(b: Lote, x: number, z: number, ry: number, len: number, cor: number) {
  b.empilha(x, 0, z, ry);
  const esc = mistura(cor, 0x000000, 0.22), cla = mistura(cor, 0xffffff, 0.1);
  b.cx(len, 0.3, 0.85, 0, 0.06, 0, esc);
  b.cx(len, 0.55, 0.22, 0, 0.3, 0.33, cor);
  b.cx(0.2, 0.32, 0.85, -len / 2 + 0.1, 0.3, 0, cor);
  b.cx(0.2, 0.32, 0.85, len / 2 - 0.1, 0.3, 0, cor);
  const n = Math.max(1, Math.round((len - 0.4) / 0.75)), cw = (len - 0.42) / n;
  for (let i = 0; i < n; i++) {
    const cxm = -len / 2 + 0.21 + cw * (i + 0.5);
    b.cx(cw - 0.03, 0.13, 0.6, cxm, 0.36, -0.1, cla);
    b.cx(cw - 0.05, 0.36, 0.14, cxm, 0.47, 0.17, cla, 'f', 0, -0.15);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cx(0.06, 0.06, 0.06, sx * (len / 2 - 0.08), 0, sz * 0.36, PRETO);
  b.desempilha();
}
export function poltrona(b: Lote, x: number, z: number, ry: number, cor: number) { sofa(b, x, z, ry, 1.0, cor); }
/** TV com a tela virada para +z */
export function tv(b: Lote, x: number, y: number, z: number, ry: number, w: number, tela: number, pe = false) {
  const h = w * 0.56;
  b.empilha(x, y, z, ry);
  b.cx(w, h, 0.05, 0, 0, 0, PRETO, 'l');
  b.cx(w - 0.05, h - 0.05, 0.01, 0, 0.025, 0.026, tela, 'e');
  b.cx(w * 0.5, h * 0.3, 0.012, -w * 0.15, h * 0.5, 0.027, mistura(tela, 0xffffff, 0.45), 'e');
  b.cx(w * 0.2, h * 0.12, 0.012, w * 0.3, h * 0.2, 0.027, mistura(tela, 0xffffff, 0.7), 'e');
  if (pe) { b.cx(0.08, y, 0.08, 0, -y, 0, PRETO); b.cx(w * 0.6, 0.04, 0.5, 0, -y, 0, PRETO); }
  b.desempilha();
}
export function rack(b: Lote, x: number, z: number, ry: number, w: number, cor = MAD_ESC) {
  b.empilha(x, 0, z, ry);
  b.cx(w, 0.45, 0.4, 0, 0.05, 0, cor);
  b.cx(w + 0.04, 0.03, 0.44, 0, 0.5, 0, mistura(cor, 0xffffff, 0.12), 'l');
  for (let i = 1; i < 3; i++) b.cx(0.012, 0.4, 0.01, -w / 2 + (w * i) / 3, 0.07, 0.205, PRETO);
  b.desempilha();
}
export function estante(b: Lote, x: number, z: number, ry: number, w: number, h: number, rnd: () => number, cor = MAD) {
  b.empilha(x, 0, z, ry);
  b.cx(w, h, 0.04, 0, 0, -0.14, mistura(cor, 0x000000, 0.2));
  b.cx(0.04, h, 0.32, -w / 2 + 0.02, 0, 0, cor); b.cx(0.04, h, 0.32, w / 2 - 0.02, 0, 0, cor);
  const n = Math.floor(h / 0.38);
  const LIV = [0xc0392b, 0x2e86c1, 0xf1c40f, 0x27ae60, 0x8e44ad, 0xecf0f1, 0xe67e22];
  for (let i = 0; i <= n; i++) {
    const y = (h - 0.04) * (i / n);
    b.cx(w - 0.06, 0.035, 0.3, 0, y, 0, cor);
    if (i < n) { let px = -w / 2 + 0.1; while (px < w / 2 - 0.15 && rnd() > 0.12) { const lw = 0.04 + rnd() * 0.05; b.cx(lw, 0.2 + rnd() * 0.1, 0.2, px, y + 0.035, 0, LIV[Math.floor(rnd() * LIV.length)]); px += lw + 0.006; } }
  }
  b.desempilha();
}
export function luminaria(b: Lote, x: number, z: number) {
  b.cil(0.16, 0.03, x, 0, z, PRETO, 'l', 0.16, 14);
  b.cil(0.018, 1.5, x, 0, z, PRETO, 'l');
  b.cil(0.2, 0.26, x, 1.45, z, 0xfff0c8, 'e', 0.13, 14);
}
export function caixaPapelao(b: Lote, x: number, y: number, z: number, t: number, ry = 0) {
  b.cx(t, t * 0.8, t, x, y, z, 0xb98d5c, 'f', ry);
  b.cx(t * 0.18, 0.006, t + 0.004, x, y + t * 0.8, z, 0xd9c7a3, 'f', ry);
}

// ---------- setup gamer (acompanha o kit de periféricos: 0 Básico, 1 Gamer, 2 Pro, 3 Elite) ----------
export function cadeiraGamer(b: Lote, x: number, z: number, ry: number, kit: number, corTime: number) {
  b.empilha(x, 0, z, ry);
  if (kit === 0) {
    b.cil(0.26, 0.03, 0, 0.02, 0, 0x30333a, 'f', 0.26, 5);
    b.cil(0.025, 0.4, 0, 0.04, 0, METAL, 'l');
    b.cx(0.44, 0.07, 0.44, 0, 0.43, 0, 0x4b4f58);
    b.cx(0.04, 0.3, 0.04, 0, 0.5, 0.22, 0x30333a);
    b.cx(0.42, 0.34, 0.06, 0, 0.68, 0.23, 0x4b4f58);
  } else {
    const base = kit === 3 ? mistura(corTime, 0x000000, 0.25) : PRETO;
    b.cil(0.3, 0.03, 0, 0.03, 0, PRETO, 'l', 0.3, 5);
    for (let i = 0; i < 5; i++) b.esf(0.035, Math.sin(i * 1.2566) * 0.28, 0.035, Math.cos(i * 1.2566) * 0.28, 0x0c0d10);
    b.cil(0.03, 0.34, 0, 0.06, 0, CROMO, 'l');
    b.cx(0.5, 0.1, 0.5, 0, 0.4, 0, base);
    b.cx(0.07, 0.06, 0.5, -0.25, 0.44, 0, corTime); b.cx(0.07, 0.06, 0.5, 0.25, 0.44, 0, corTime);
    // encosto alto com faixas na cor do time
    b.cx(0.46, 0.82, 0.09, 0, 0.5, 0.25, base, 'f', 0, -0.1);
    b.cx(0.07, 0.8, 0.1, -0.22, 0.5, 0.255, corTime, 'f', 0, -0.1);
    b.cx(0.07, 0.8, 0.1, 0.22, 0.5, 0.255, corTime, 'f', 0, -0.1);
    b.cx(0.24, 0.12, 0.06, 0, 1.12, 0.24, kit >= 2 ? corTime : 0x2a2d35, 'f', 0, -0.1);
    if (kit >= 2) for (const s of [-1, 1]) { b.cx(0.04, 0.2, 0.04, s * 0.29, 0.48, 0.02, PRETO); b.cx(0.07, 0.03, 0.3, s * 0.29, 0.68, 0, 0x22252b); }
    if (kit === 3) b.cx(0.2, 0.2, 0.012, 0, 0.82, 0.315, 0xffffff, 'e', 0, -0.1);
  }
  b.desempilha();
}

function monitor(b: Lote, x: number, z: number, ry: number, h: number, larg: number, alt: number, tela: number, borda = PRETO) {
  b.empilha(x, h, z, ry);
  b.cx(0.24, 0.015, 0.17, 0, 0, 0, borda, 'l');
  b.cx(0.04, 0.16, 0.03, 0, 0.01, -0.02, borda, 'l');
  b.cx(larg, alt, 0.03, 0, 0.12, 0, borda, 'l');
  b.cx(larg - 0.03, alt - 0.03, 0.006, 0, 0.135, 0.016, tela, 'e');
  // "jogo" na tela: barra de vida, minimapa e brilho no centro
  b.cx(larg * 0.42, 0.018, 0.007, 0, 0.14 + alt * 0.06, 0.017, 0x9dff8a, 'e');
  b.cx(alt * 0.24, alt * 0.24, 0.007, larg / 2 - alt * 0.2, 0.12 + alt * 0.66, 0.017, mistura(tela, 0xffffff, 0.55), 'e');
  b.cx(larg * 0.3, alt * 0.22, 0.007, -larg * 0.08, 0.12 + alt * 0.38, 0.017, mistura(tela, 0xffffff, 0.3), 'e');
  b.desempilha();
}

/** uma estação de jogo completa. O jogador senta em +z e olha para -z. */
export function setup(b: Lote, x: number, z: number, ry: number, kit: number, corJogo: number, corTime: number, p: PessoaSpec | null) {
  b.empilha(x, 0, z, ry);
  const w = kit >= 2 ? 1.42 : 1.28, d = 0.66, h = 0.74;
  const tampo = [0xb89468, 0x1b1e25, 0x14161b, 0x0f1115][kit];
  const tela = mistura(corJogo, 0x1b3a7a, 0.45);
  b.cx(w, 0.04, d, 0, h - 0.04, 0, tampo, kit ? 'l' : 'f');
  if (kit === 0) for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cx(0.04, h - 0.04, 0.04, sx * (w / 2 - 0.06), 0, sz * (d / 2 - 0.06), METAL, 'l');
  else {
    for (const sx of [-1, 1]) { b.cx(0.05, h - 0.04, d - 0.1, sx * (w / 2 - 0.06), 0, 0, PRETO); b.cx(0.07, 0.03, d, sx * (w / 2 - 0.06), 0, 0, PRETO); }
    b.cx(w - 0.14, 0.22, 0.02, 0, 0.42, -d / 2 + 0.08, 0x202329);
  }
  if (kit >= 2) b.cx(w - 0.08, 0.018, 0.018, 0, h - 0.058, d / 2 - 0.012, corJogo, 'e');
  if (kit === 3) {
    b.cx(0.018, 0.018, d - 0.04, -w / 2 + 0.01, h - 0.058, 0, corJogo, 'e'); b.cx(0.018, 0.018, d - 0.04, w / 2 - 0.01, h - 0.058, 0, corJogo, 'e');
    b.cx(w + 0.5, 0.012, 0.05, 0, 0.004, -d / 2 - 0.02, corJogo, 'e');
    b.cx(1.5, 0.012, 1.25, 0, 0.004, 0.62, mistura(corTime, 0x000000, 0.55));   // tapete de cadeira
  }
  // monitores
  if (kit === 0) monitor(b, 0, -0.14, 0, h, 0.46, 0.3, tela, 0x3a3d44);
  else if (kit === 1) monitor(b, 0, -0.14, 0, h, 0.6, 0.36, tela);
  else if (kit === 2) { monitor(b, -0.14, -0.15, 0, h, 0.66, 0.39, tela); monitor(b, 0.48, -0.08, -0.5, h, 0.3, 0.46, mistura(tela, 0x101522, 0.5)); }
  else { monitor(b, 0, -0.17, 0, h, 0.62, 0.38, tela); monitor(b, -0.58, -0.07, 0.42, h, 0.56, 0.36, tela); monitor(b, 0.58, -0.07, -0.42, h, 0.56, 0.36, mistura(tela, 0x101522, 0.4)); }
  // teclado, mouse, mousepad
  if (kit >= 1) b.cx(kit >= 2 ? 0.86 : 0.3, 0.006, 0.36, kit >= 2 ? -0.02 : 0.3, h, 0.13, 0x0b0c0f);
  b.cx(0.4, 0.022, 0.13, -0.1, h + 0.006, 0.13, kit ? 0x1a1c22 : 0xd9d9d6);
  if (kit >= 1) b.cx(0.37, 0.006, 0.1, -0.1, h + 0.028, 0.13, kit >= 2 ? mistura(corJogo, 0xffffff, 0.3) : corJogo, 'e');
  b.cx(0.06, 0.03, 0.1, 0.3, h + 0.006, 0.14, kit ? 0x1a1c22 : 0xd9d9d6);
  if (kit >= 2) b.cx(0.02, 0.008, 0.05, 0.3, h + 0.036, 0.15, corJogo, 'e');
  // gabinete
  const gx = w / 2 + 0.2;
  if (kit === 0) b.cx(0.19, 0.4, 0.42, w / 2 - 0.22, 0, -0.05, 0x2b2e35);
  else {
    const cg = kit === 3 ? 0xf0f2f5 : 0x14161a;
    b.cx(0.22, 0.48, 0.46, gx, 0.02, -0.05, cg, 'l');
    if (kit === 1) b.cx(0.02, 0.4, 0.012, gx, 0.06, 0.182, corJogo, 'e');
    else {
      b.cx(0.006, 0.4, 0.38, gx - 0.112, 0.06, -0.05, mistura(corJogo, 0x000000, 0.35), 'e');
      const fans = kit === 3 ? [corJogo, 0xff4fd8, 0x4fe3ff] : [corJogo, corJogo];
      fans.forEach((c, i) => b.cx(0.008, 0.1, 0.1, gx - 0.116, 0.1 + i * 0.13, 0.02, c, 'e'));
      fans.forEach((c, i) => b.cx(0.1, 0.1, 0.008, gx, 0.1 + i * 0.13, 0.182, c, 'e'));
    }
  }
  // extras
  b.cil(0.033, 0.12, -w / 2 + 0.14, h, -0.12, [0xd8433c, 0x2fbf71, 0x2f7fe0, 0xf2c037][Math.abs(Math.round(x * 3 + z)) % 4], 'l');
  if (kit >= 2) { b.cil(0.06, 0.012, w / 2 - 0.12, h, 0.2, PRETO, 'l'); b.cil(0.012, 0.24, w / 2 - 0.12, h, 0.2, CROMO, 'l'); b.cx(0.14, 0.02, 0.03, w / 2 - 0.12, h + 0.24, 0.2, CROMO, 'l'); }
  if (kit === 3) { b.cil(0.012, 0.42, -w / 2 + 0.1, h, 0.1, PRETO, 'l'); b.cx(0.3, 0.02, 0.02, -w / 2 + 0.24, h + 0.42, 0.1, PRETO, 'l', 0.3); b.cil(0.03, 0.1, -w / 2 + 0.38, h + 0.33, 0.14, 0x30333a, 'l'); }
  cadeiraGamer(b, 0, 0.64, 0, kit, corTime);
  if (p) sentado(b, 0, 0.6, 0, p, 0.5, kit >= 1);
  b.desempilha();
}

// ---------- cama (beliche) ----------
/** beliche de 1,0 x 2,0 m com a cabeceira em -z */
export function beliche(b: Lote, x: number, z: number, ry: number, manta: number, baixo: PessoaSpec | null, cima: PessoaSpec | null) {
  b.empilha(x, 0, z, ry);
  const P = 0x3b3f48;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cx(0.07, 1.78, 0.07, sx * 0.465, 0, sz * 0.965, P);
  for (const [i, y] of [0.26, 1.2].entries()) {
    b.cx(0.94, 0.08, 1.94, 0, y, 0, MAD);
    b.cx(0.88, 0.15, 1.88, 0, y + 0.08, 0, 0xf4f4f0);
    b.cx(0.9, 0.05, 1.2, 0, y + 0.23, 0.33, i ? mistura(manta, 0xffffff, 0.25) : manta);
    b.cx(0.5, 0.09, 0.3, 0, y + 0.23, -0.74, 0xffffff);
    b.cx(0.94, 0.34, 0.04, 0, y + 0.04, -0.985, MAD);                         // cabeceira
    b.cx(0.94, 0.22, 0.04, 0, y + 0.04, 0.985, MAD);
  }
  b.cx(0.03, 0.2, 1.3, 0.47, 1.43, -0.3, P); b.cx(0.03, 0.2, 1.94, -0.47, 1.43, 0, P);   // grade de cima
  // escada
  for (const sz of [0.55, 0.85]) b.cx(0.035, 1.5, 0.035, 0.51, 0, sz, METAL, 'l');
  for (let i = 0; i < 4; i++) b.cx(0.035, 0.03, 0.3, 0.51, 0.3 + i * 0.3, 0.7, METAL, 'l');
  if (baixo) deitado(b, 0, 0.5, -0.72, 0, baixo);
  if (cima) deitado(b, 0, 1.44, -0.72, 0, cima);
  b.desempilha();
}

// ---------- obra ----------
export function fita(b: Lote, x1: number, z1: number, x2: number, z2: number, y: number) {
  const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz), n = Math.max(2, Math.round(len / 0.22)), ry = -Math.atan2(dz, dx);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    b.cx(len / n + 0.002, 0.09, 0.012, x1 + dx * t, y, z1 + dz * t, i % 2 ? 0x17181b : 0xf2c037, 'f', ry);
  }
}
export function poste(b: Lote, x: number, z: number) {
  b.cil(0.16, 0.05, x, 0, z, 0x2a2c31, 'f', 0.16, 12);
  b.cil(0.03, 1.0, x, 0.05, z, 0xf2c037);
  b.cil(0.045, 0.05, x, 1.0, z, 0x17181b);
}
export function cone(b: Lote, x: number, z: number) {
  b.cx(0.34, 0.03, 0.34, x, 0, z, 0xe8601c);
  b.cil(0.13, 0.45, x, 0.03, z, 0xf06a1e, 'f', 0.025, 12);
  b.cil(0.095, 0.1, x, 0.18, z, 0xffffff, 'f', 0.072, 12);
}
export function andaime(b: Lote, x: number, z: number, ry: number, w: number, niveis = 2) {
  b.empilha(x, 0, z, ry);
  const T = 0x8f979f, d = 0.8, H = 1.05 * niveis + 0.9;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cil(0.028, H, sx * w / 2, 0, sz * d / 2, T, 'l', 0.028, 6);
  for (let n = 1; n <= niveis; n++) {
    const y = n * 1.05;
    for (const sz of [-1, 1]) b.cx(w, 0.035, 0.035, 0, y - 0.06, sz * d / 2, T, 'l');
    for (const sx of [-1, 1]) b.cx(0.035, 0.035, d, sx * w / 2, y - 0.06, 0, T, 'l');
    for (let k = 0; k < 3; k++) b.cx(w + 0.1, 0.04, 0.24, 0, y, (k - 1) * 0.26, 0xc79a5e);
    // travas em X
    b.cx(Math.hypot(w, 1.0), 0.025, 0.025, 0, y - 0.55, -d / 2, T, 'l', 0, 0, Math.atan2(1.0, w));
    b.cx(Math.hypot(w, 1.0), 0.025, 0.025, 0, y - 0.55, d / 2, T, 'l', 0, 0, -Math.atan2(1.0, w));
  }
  b.cx(w, 0.03, 0.03, 0, H - 0.05, -d / 2, 0xf2c037); b.cx(w, 0.03, 0.03, 0, H - 0.05, d / 2, 0xf2c037);
  b.cil(0.11, 0.2, w * 0.25, niveis * 1.05 + 0.04, 0, 0xd8d8d8, 'l', 0.13);   // balde de tinta
  b.desempilha();
}
function barreiraPorta(a: Amb) {
  const { b, D } = a;
  for (const p of a.portas.slice(0, 1)) {
    const z = D / 2 - 0.55, x1 = p.x - 0.85, x2 = p.x + 0.85;
    poste(b, x1, z); poste(b, x2, z);
    fita(b, x1, z, x2, z, 0.9); fita(b, x1, z, x2, z, 0.5);
  }
}
/** cômodo ainda sendo construído (nível 0 em obra) */
export function obraNova(a: Amb) {
  const { b, W, D } = a;
  barreiraPorta(a);
  andaime(b, -W / 2 + Math.min(W - 0.6, 2.4) / 2 + 0.3, -D / 2 + 0.6, 0, Math.min(W - 0.6, 2.4), 2);
  // pilha de tijolos
  const tx = W / 2 - 0.8, tz = -D / 2 + 0.8;
  b.cx(1.0, 0.1, 0.8, tx, 0, tz, 0xb98d5c);
  for (let l = 0; l < 4; l++) for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) if (l < 3 || (i + j) % 2) b.cx(0.21, 0.09, 0.3, tx - 0.36 + i * 0.24, 0.1 + l * 0.1, tz - 0.17 + j * 0.34, (i + j + l) % 3 ? 0xb5553a : 0xa64a32);
  // sacos de cimento
  for (let i = 0; i < 3; i++) b.cx(0.6, 0.16, 0.4, W / 2 - 0.6, i * 0.16, 0.2 + (i % 2) * 0.05, i % 2 ? 0xbfc2c4 : 0xcfd2d4, 'f', 0.1 * i);
  // carrinho de mão
  b.empilha(-W / 4, 0, 0.5, 0.6);
  b.cx(0.6, 0.25, 0.8, 0, 0.3, 0, 0x2f8f57); b.cx(0.5, 0.06, 0.7, 0, 0.5, 0, 0x8d9296);
  b.rolo(0.17, 0.08, 0, 0.17, -0.55, 0x1b1c1f, 'x', 'f', 12);
  b.cx(0.04, 0.04, 0.7, -0.26, 0.4, 0.7, MAD); b.cx(0.04, 0.04, 0.7, 0.26, 0.4, 0.7, MAD);
  b.desempilha();
  // escada
  b.cx(0.05, 2.0, 0.05, W / 2 - 0.25, 0, -D / 2 + 1.9, 0xf2c037, 'f', 0, 0.25); b.cx(0.05, 2.0, 0.05, W / 2 - 0.25, 0, -D / 2 + 2.35, 0xf2c037, 'f', 0, 0.25);
  cone(b, 0.3, D / 2 - 1.3); cone(b, -W / 2 + 0.5, D / 2 - 0.9);
  // fita em X no meio
  fita(b, -W / 2 + 0.2, D / 2 - 1.7, W / 2 - 0.2, D / 2 - 1.7, 0.7);
}
/** cômodo já pronto sendo melhorado: móveis atuais + andaime e bloqueio */
export function obraReforma(a: Amb) {
  const { b, W, D } = a;
  barreiraPorta(a);
  andaime(b, W / 2 - 0.55, D / 2 - 1.9, PI / 2, 1.6, 2);
  cone(b, -W / 2 + 0.45, D / 2 - 0.5); cone(b, W / 2 - 1.3, D / 2 - 0.6);
  for (let i = 0; i < 2; i++) b.cx(0.6, 0.16, 0.4, -W / 2 + 0.5, i * 0.16, D / 2 - 1.2, 0xcfd2d4, 'f', 0.2 * i);
}

// ---------- cômodos ----------
function treino(a: Amb) {
  const { b, W, D, spec, nivel } = a;
  const corTime = hex(spec.corOrg);
  const porLinha = Math.max(2, Math.floor((W - 0.9) / 1.75));
  const linhas = D >= 4.6 ? 2 : 1;
  const lista: number[] = [];
  spec.jogos.forEach((j, i) => { for (let k = 0; k < j.titulares; k++) lista.push(i); });
  for (let k = 0; k < (nivel - 1) * 2 && spec.jogos.length; k++) lista.push(k % spec.jogos.length);   // estações extras para reservas
  if (!lista.length) lista.push(0, 0);
  const n = Math.min(porLinha * linhas, lista.length);
  const passo = Math.min(1.95, (W - 0.7) / porLinha);
  const zb = -D / 2 + 0.5;
  const maxOc = Math.max(1, Math.ceil(spec.pessoas.length * 0.55));
  let oc = 0;
  for (let i = 0; i < n; i++) {
    const lin = Math.floor(i / porLinha), col = i % porLinha, nl = Math.min(porLinha, n - lin * porLinha);
    const j = spec.jogos[lista[i]];
    const x = (col - (nl - 1) / 2) * passo - (j && j.kit ? 0.12 : 0);
    const joga = oc < maxOc && a.rnd() < 0.88 ? a.pega(lista[i]) : null;   // nem todo mundo está no PC ao mesmo tempo
    if (joga) oc++;
    setup(b, x, zb + lin * 2.25, 0, j?.kit ?? 0, hex(j?.cor), corTime, joga);
  }
  const kitMax = Math.max(0, ...spec.jogos.map(j => j.kit));
  // faixa de LED no rodapé do fundo (kit Pro/Elite) e tapete do time
  if (kitMax >= 2) b.cx(W - 0.4, 0.03, 0.03, 0, 0.02, -D / 2 + 0.1, corTime, 'e');
  if (linhas === 2 && n > porLinha) tapete(b, 0, zb + 1.5, Math.min(W - 1.2, 3), 0.5, mistura(corTime, 0x101010, 0.35));
  // nível 2: TV tática e quadro; nível 3: rack de servidores e lousa de vidro
  const zl = D / 2 - 1.3;
  if (nivel >= 2 && a.livre(-W / 2, zl, 1.3)) tv(b, -W / 2 + 0.14, 0.75, zl, PI / 2, 1.5, 0x1d4f9c, false);
  else if (nivel >= 2 && a.livre(W / 2, zl, 1.3)) tv(b, W / 2 - 0.14, 0.75, zl, -PI / 2, 1.5, 0x1d4f9c, false);
  if (nivel >= 3) {
    const rx = W / 2 - 0.45, rz = D / 2 - 0.5;
    if (a.livre(rx, D / 2, 1.1)) {
      b.cx(0.7, 1.9, 0.7, rx, 0, rz, 0x15171c, 'l');
      for (let i = 0; i < 7; i++) { b.cx(0.6, 0.02, 0.01, rx, 0.25 + i * 0.22, rz - 0.355, i % 2 ? 0x35e07a : 0x3d8bff, 'e'); b.cx(0.01, 0.02, 0.6, rx - 0.355, 0.25 + i * 0.22, rz, i % 3 ? 0x35e07a : 0xffb020, 'e'); }
    }
    const qx = -W / 2 + 0.5, qz = D / 2 - 0.35;
    if (a.livre(qx + 0.4, D / 2, 1.3)) { b.cx(1.5, 1.0, 0.03, qx + 0.5, 0.75, qz, 0xf5f7fa, 'l'); b.cx(1.56, 0.04, 0.05, qx + 0.5, 0.72, qz, CROMO); for (const sx of [-0.6, 0.6]) b.cx(0.04, 0.75, 0.4, qx + 0.5 + sx, 0, qz, CROMO); b.cx(0.5, 0.012, 0.012, qx + 0.3, 1.3, qz - 0.02, 0xd8433c, 'f', 0, 0, 0.5); b.cx(0.4, 0.012, 0.012, qx + 0.8, 1.2, qz - 0.02, 0x2f7fe0, 'f', 0, 0, -0.4); }
  }
}

function academia(a: Amb) {
  const { b, W, D, nivel } = a;
  const zb = -D / 2 + 0.12;
  // suporte de halteres no fundo, à esquerda
  const hx = -W / 2 + 1.1;
  b.cx(1.7, 0.04, 0.42, hx, 0.35, zb + 0.3, 0x30333a); b.cx(1.7, 0.04, 0.42, hx, 0.72, zb + 0.3, 0x30333a);
  for (const sx of [-0.8, 0.8]) b.cx(0.05, 0.85, 0.42, hx + sx, 0, zb + 0.3, 0x30333a);
  for (let i = 0; i < 6; i++) for (const y of [0.39, 0.76]) {
    const r = 0.055 + (i % 3) * 0.018;
    b.rolo(0.018, 0.3, hx - 0.65 + i * 0.26, y + r, zb + 0.3, CROMO, 'z', 'l', 6);
    b.rolo(r, 0.07, hx - 0.65 + i * 0.26, y + r, zb + 0.18, 0x1b1c20, 'z', 'f', 10);
    b.rolo(r, 0.07, hx - 0.65 + i * 0.26, y + r, zb + 0.42, 0x1b1c20, 'z', 'f', 10);
  }
  // supino com barra
  const sx0 = -W / 2 + 1.15, sz0 = zb + 2.1;
  b.cx(0.34, 0.1, 1.3, sx0, 0.4, sz0, 0x23262c); b.cx(0.3, 0.4, 0.08, sx0, 0, sz0 - 0.5, 0x8d939b, 'l'); b.cx(0.3, 0.4, 0.08, sx0, 0, sz0 + 0.5, 0x8d939b, 'l');
  for (const s of [-1, 1]) b.cx(0.06, 1.05, 0.06, sx0 + s * 0.55, 0, sz0 - 0.5, 0x8d939b, 'l');
  b.rolo(0.018, 1.9, sx0, 1.03, sz0 - 0.5, CROMO, 'x', 'l', 6);
  for (const s of [-1, 1]) { b.rolo(0.2, 0.05, sx0 + s * 0.78, 1.03, sz0 - 0.5, 0x1b1c20, 'x', 'f', 14); b.rolo(0.16, 0.04, sx0 + s * 0.84, 1.03, sz0 - 0.5, 0xd8433c, 'x', 'f', 14); }
  // tapete de yoga e bola
  tapete(b, W / 2 - 0.7, D / 2 - 1.7, 0.7, 1.8, 0x7c5cff);
  b.esf(0.3, W / 2 - 0.55, 0.3, D / 2 - 0.5 - (a.livre(W / 2 - 0.55, D / 2, 1) ? 0 : 2.2), 0x35c47c, 'l');
  let corredor: PessoaSpec | null = null;
  if (nivel >= 2) {
    // esteira virada para o fundo
    const ex = W / 2 - 0.65, ez = zb + 1.1;
    b.cx(0.78, 0.16, 1.75, ex, 0, ez, 0x1d1f24); b.cx(0.6, 0.012, 1.4, ex, 0.16, ez + 0.1, 0x3a3d44, 'l');
    for (const s of [-1, 1]) { b.cx(0.05, 1.15, 0.05, ex + s * 0.36, 0, ez - 0.7, 0x8d939b, 'l', 0, -0.15); b.cx(0.04, 0.04, 0.6, ex + s * 0.36, 1.0, ez - 0.35, 0x8d939b, 'l'); }
    b.cx(0.72, 0.28, 0.06, ex, 1.08, ez - 0.78, 0x15171c, 'l', 0, 0.4); b.cx(0.4, 0.16, 0.01, ex, 1.14, ez - 0.74, 0x35e07a, 'e', 0, 0.4);
    corredor = a.pega();
    if (corredor) emPe(b, ex, ez + 0.1, 0, corredor, 0.17, 'frente');
    // bicicleta
    if (W >= 4.6) {
      const bx = W / 2 - 1.85, bz = zb + 0.95;
      b.cx(0.5, 0.06, 1.1, bx, 0, bz, 0x1d1f24); b.rolo(0.24, 0.07, bx, 0.34, bz - 0.3, 0xd8433c, 'x', 'l', 14);
      b.cx(0.07, 0.85, 0.07, bx, 0.1, bz + 0.15, 0x30333a, 'f', 0, -0.2); b.cx(0.24, 0.07, 0.3, bx, 0.92, bz + 0.25, 0x15171c);
      b.cx(0.07, 0.95, 0.07, bx, 0.1, bz - 0.35, 0x30333a, 'f', 0, 0.12); b.cx(0.5, 0.04, 0.05, bx, 1.07, bz - 0.47, 0x15171c); b.cx(0.2, 0.13, 0.02, bx, 1.1, bz - 0.5, 0x3d8bff, 'e');
    }
  }
  if (nivel >= 3) {
    // gaiola de agachamento
    const gx = Math.min(W / 2 - 2.6, 0.9), gz = D / 2 - 2.0;
    for (const sx of [-0.65, 0.65]) for (const sz of [-0.6, 0.6]) b.cx(0.08, 2.15, 0.08, gx + sx, 0, gz + sz, 0xd8433c);
    for (const sx of [-0.65, 0.65]) b.cx(0.08, 0.08, 1.28, gx + sx, 2.1, gz, 0xd8433c);
    for (const sz of [-0.6, 0.6]) b.cx(1.38, 0.08, 0.08, gx, 2.1, gz + sz, 0xd8433c);
    b.rolo(0.02, 2.1, gx, 1.35, gz - 0.52, CROMO, 'x', 'l', 6);
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) b.rolo(0.22 - k * 0.03, 0.05, gx + s * (0.82 + k * 0.06), 1.35, gz - 0.52, k ? 0x2f7fe0 : 0x1b1c20, 'x', 'f', 14);
    b.cx(1.3, 0.03, 1.5, gx, 0, gz, 0x23262c);
    // espelho no fundo e kettlebells
    b.cx(Math.max(1.2, W - 4.2), 1.5, 0.03, 0.9, 0.3, zb + 0.02, 0xbfe6f2, 'l');
    for (let i = 0; i < 3; i++) { b.esf(0.11 + i * 0.015, 0.2 + i * 0.36, 0.11, zb + 0.4, [0xf2c037, 0x2f7fe0, 0xd8433c][i], 'l'); b.cx(0.13, 0.1, 0.03, 0.2 + i * 0.36, 0.19, zb + 0.4, 0x1b1c20); }
    // saco de pancada
    const px = -W / 2 + 0.7, pz = D / 2 - 0.75;
    if (a.livre(px, D / 2, 1.2)) { b.cx(0.08, 2.2, 0.08, px - 0.35, 0, pz, 0x30333a); b.cx(0.6, 0.07, 0.07, px - 0.1, 2.15, pz, 0x30333a); b.cil(0.19, 1.05, px + 0.12, 0.85, pz, 0xa8322c, 'f', 0.19, 12); b.cx(0.7, 0.05, 0.7, px - 0.2, 0, pz, 0x30333a); }
  }
  if (!corredor) { const p = a.pega(); if (p) emPe(b, -W / 2 + 1.1, -D / 2 + 1.1, 0, p, 0, 'frente'); }
}

function cozinha(a: Amb) {
  const { b, W, D, nivel } = a;
  const zb = -D / 2 + 0.12, x0 = -W / 2 + 0.12, x1 = W / 2 - 0.12;
  const geladeiras = nivel >= 3 ? 2 : 1;
  const bx1 = x1 - geladeiras * 0.82, len = bx1 - x0, cxm = (x0 + bx1) / 2;
  // bancada
  b.cx(len, 0.86, 0.6, cxm, 0, zb + 0.3, nivel >= 2 ? 0x2f3540 : 0xf1f1ee);
  b.cx(len + 0.02, 0.045, 0.64, cxm, 0.86, zb + 0.32, nivel >= 2 ? 0xe9e6df : 0x444a54, 'l');
  for (let px = x0 + 0.6; px < bx1 - 0.2; px += 0.6) b.cx(0.012, 0.74, 0.01, px, 0.08, zb + 0.602, nivel >= 2 ? 0x15171c : 0xbfc2c4);
  for (let px = x0 + 0.3; px < bx1 - 0.1; px += 0.6) b.cx(0.14, 0.02, 0.02, px, 0.74, zb + 0.61, CROMO, 'l');
  b.cx(len, 0.5, 0.02, cxm, 0.905, zb + 0.01, nivel >= 2 ? 0x8fb6c9 : 0xe6ebee, 'l');  // azulejo do frontão
  // pia
  const px = x0 + Math.min(1.0, len * 0.25);
  b.cx(0.55, 0.012, 0.4, px, 0.906, zb + 0.32, 0xb8bfc6, 'l'); b.cx(0.45, 0.012, 0.3, px, 0.908, zb + 0.32, 0x868d95, 'l');
  b.cil(0.018, 0.22, px, 0.9, zb + 0.1, CROMO, 'l'); b.cx(0.03, 0.03, 0.16, px, 1.11, zb + 0.17, CROMO, 'l');
  // fogão
  const fx = x0 + Math.min(len - 0.5, Math.max(2.0, len * 0.6));
  b.cx(0.6, 0.02, 0.56, fx, 0.905, zb + 0.32, 0x15171c, 'l');
  for (const sx of [-0.14, 0.14]) for (const sz of [-0.13, 0.13]) b.cil(0.075, 0.012, fx + sx, 0.925, zb + 0.32 + sz, 0x3a3d44, 'f', 0.075, 12);
  b.cx(0.56, 0.5, 0.012, fx, 0.2, zb + 0.605, 0x15171c, 'l'); b.cx(0.5, 0.025, 0.03, fx, 0.74, zb + 0.62, CROMO, 'l');
  b.cil(0.11, 0.13, fx - 0.14, 0.937, zb + 0.19, 0xc0392b, 'l', 0.11, 12); b.cx(0.2, 0.02, 0.03, fx - 0.3, 1.03, zb + 0.19, 0x15171c);
  if (nivel >= 2) { b.cx(0.5, 0.28, 0.36, fx + 0.75 < bx1 - 0.3 ? fx + 0.75 : px + 0.7, 0.905, zb + 0.24, 0x23262c, 'l'); }
  if (nivel >= 3) { const mx = (px + fx) / 2; b.cx(0.26, 0.36, 0.3, mx, 0.905, zb + 0.22, 0xb5332c, 'l'); b.cx(0.14, 0.1, 0.1, mx, 0.95, zb + 0.4, 0x15171c); b.cil(0.035, 0.07, mx, 0.905, zb + 0.44, 0xffffff); }
  // geladeira(s)
  for (let g = 0; g < geladeiras; g++) {
    const gx = x1 - 0.41 - g * 0.82;
    b.cx(0.78, 1.85, 0.72, gx, 0, zb + 0.36, nivel >= 2 ? 0x2b2e35 : 0xcfd5db, 'l');
    b.cx(0.76, 0.012, 0.01, gx, 1.15, zb + 0.722, 0x15171c);
    b.cx(0.03, 0.5, 0.03, gx - 0.3, 1.25, zb + 0.74, CROMO, 'l'); b.cx(0.03, 0.6, 0.03, gx - 0.3, 0.4, zb + 0.74, CROMO, 'l');
  }
  const chef = a.pega();
  if (chef) emPe(b, fx, zb + 1.08, 0, chef, 0, 'frente');
  // ilha (nível 2+, se couber)
  let zMesa = Math.min(D / 2 - 1.9, 0.5);
  if (nivel >= 2 && D >= 5.6) {
    const iz = zb + 2.0, iw = Math.min(2.2, W - 2.4);
    b.cx(iw, 0.88, 0.75, 0, 0, iz, 0x2f3540); b.cx(iw + 0.16, 0.05, 0.9, 0, 0.88, iz, 0xe9e6df, 'l');
    for (let i = 0; i < Math.floor(iw / 0.65); i++) banqueta(b, -iw / 2 + 0.33 + i * 0.65, iz + 0.7, nivel >= 3 ? 0xb5332c : PRETO);
    b.cil(0.16, 0.07, 0.2, 0.93, iz, 0xf5f0e6, 'l', 0.1, 12); b.esf(0.05, 0.16, 1.0, iz, 0xf2c037); b.esf(0.05, 0.25, 1.0, iz + 0.03, 0xd8433c); b.esf(0.05, 0.2, 1.0, iz - 0.05, 0x7ac74f);
    zMesa = Math.min(D / 2 - 1.75, iz + 2.3);
  }
  // mesa de refeições
  const mw = nivel >= 2 ? Math.min(2.0, W - 1.6) : Math.min(1.3, W - 1.6), nc = mw > 1.6 ? 3 : 2;
  mesa(b, 0, zMesa, mw, 0.85, 0.75, MAD_CLARA, 0, MAD_ESC);
  for (let i = 0; i < nc; i++) { const cxp = -mw / 2 + (mw / nc) * (i + 0.5); cadeira(b, cxp, zMesa + 0.62, 0); cadeira(b, cxp, zMesa - 0.62, PI); }
  b.cil(0.1, 0.012, -0.2, 0.75, zMesa + 0.2, 0xffffff, 'l', 0.1, 12); b.cil(0.1, 0.012, 0.25, 0.75, zMesa - 0.2, 0xffffff, 'l', 0.1, 12); b.cil(0.035, 0.11, 0.05, 0.75, zMesa, 0x8fd3f4, 'l');
  const com = a.pega();
  if (com) sentado(b, -mw / 2 + (mw / nc) * 0.5, zMesa + 0.6, 0, com, 0.47, false, 'mesa');
}

function consultorio(a: Amb) {
  const { b, W, D, nivel } = a;
  const zb = -D / 2 + 0.12;
  tapete(b, 0, 0.35, Math.min(2.8, W - 1), 2.0, 0x8d7bc4);
  poltrona(b, -0.85, 0.35, -PI / 2, 0x6d5bb0); poltrona(b, 0.85, 0.35, PI / 2, 0x4f5d75);
  b.cil(0.25, 0.03, 0, 0.42, 0.35, MAD_CLARA, 'l', 0.25, 14); b.cil(0.03, 0.42, 0, 0, 0.35, MAD_ESC);
  b.cx(0.14, 0.09, 0.1, 0, 0.45, 0.35, 0xffffff);   // caixa de lenços
  const p = a.pega();
  if (p) sentado(b, -0.8, 0.35, -PI / 2, p, 0.5, false, 'colo');
  // mesa do psicólogo no fundo
  const mx = -W / 2 + 1.0;
  mesa(b, mx, zb + 0.45, 1.4, 0.65, 0.74, MAD, 0, MAD_ESC);
  b.cx(0.34, 0.015, 0.24, mx, 0.74, zb + 0.5, 0x8d939b, 'l'); b.cx(0.34, 0.22, 0.012, mx, 0.755, zb + 0.37, 0x8d939b, 'l', 0, -0.2); b.cx(0.3, 0.18, 0.005, mx, 0.775, zb + 0.385, 0x9fd0ff, 'e', 0, -0.2);
  cadeiraGamer(b, mx, zb + 1.15, 0, 0, 0);
  estante(b, W / 2 - 0.7, zb + 0.18, 0, 1.1, nivel >= 2 ? 1.9 : 1.2, a.rnd);
  if (nivel >= 2) {
    // divã na lateral e plantas
    const dx = W / 2 - 0.6, dz = D / 2 - 1.9;
    if (a.livre(dx, D / 2, 1.0) || D > 4.5) {
      b.cx(0.75, 0.32, 1.85, dx, 0.08, dz, 0x7a4b3a); b.cx(0.75, 0.3, 0.5, dx, 0.36, dz - 0.72, 0x7a4b3a, 'f', 0, 0.5); b.cx(0.5, 0.1, 0.3, dx, 0.52, dz - 0.6, 0xf2ede4);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cx(0.05, 0.08, 0.05, dx + sx * 0.3, 0, dz + sz * 0.8, PRETO);
    }
    planta(b, -W / 2 + 0.4, D / 2 - 0.45 - (a.livre(-W / 2 + 0.4, D / 2, 0.9) ? 0 : 1.2), 1.3);
    luminaria(b, -W / 2 + 0.4, zb + 1.3);
  }
  if (nivel >= 3) {
    // maca de massagem e aquário
    const mxx = -W / 2 + 0.6, mz = Math.min(D / 2 - 1.4, 1.4);
    if (W >= 4.6) { b.cx(0.7, 0.1, 1.9, mxx, 0.62, mz, 0x2f7f86); b.esf(0.14, mxx, 0.76, mz - 0.75, 0xffffff, 'f', 1, 0.5, 1); for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cx(0.05, 0.62, 0.05, mxx + sx * 0.28, 0, mz + sz * 0.8, MAD_CLARA); }
    b.cx(0.9, 0.5, 0.35, 0.2, 0.74, zb + 0.22, 0x4fc3f7, 'v'); b.cx(0.94, 0.74, 0.39, 0.2, 0, zb + 0.22, MAD_ESC); b.cx(0.86, 0.02, 0.3, 0.2, 1.22, zb + 0.22, 0x9fe8ff, 'e');
    b.esf(0.04, 0.05, 0.95, zb + 0.22, 0xff8c1a, 'e', 1.6, 1, 0.6); b.esf(0.035, 0.4, 1.05, zb + 0.25, 0xffe14a, 'e', 1.6, 1, 0.6);
  }
}

function analise(a: Amb) {
  const { b, W, D, nivel } = a;
  const zb = -D / 2 + 0.12;
  const len = Math.min(W - 1.8, 3.6), n = Math.max(2, Math.floor(len / 0.75)), mz = 0.45;
  tapete(b, 0, mz, len + 1.2, 2.6, 0x2b3a55);
  mesa(b, 0, mz, len, 1.05, 0.75, nivel >= 2 ? 0x1b1e25 : MAD_CLARA, 0, PRETO);
  const sent: PessoaSpec[] = []; for (let i = 0; i < Math.min(2, nivel); i++) { const p = a.pega(); if (p) sent.push(p); }
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + (len / n) * (i + 0.5);
    cadeiraGamer(b, x, mz + 0.85, 0, 0, 0); cadeiraGamer(b, x, mz - 0.85, PI, 0, 0);
    if (nivel >= 2) { b.cx(0.3, 0.014, 0.2, x, 0.75, mz + 0.28, 0x8d939b, 'l'); b.cx(0.3, 0.2, 0.012, x, 0.76, mz + 0.16, 0x8d939b, 'l', 0, 0.2); b.cx(0.27, 0.17, 0.004, x, 0.775, mz + 0.17, 0x7fd4ff, 'e', 0, 0.2); }
    else b.cx(0.21, 0.01, 0.29, x, 0.75, mz + 0.25, 0xffffff, 'f', 0.2 * (i % 2 ? 1 : -1));
    const p = sent[i === 0 ? 0 : i === n - 1 ? 1 : 9];
    if (p) sentado(b, x, mz + 0.82, 0, p, 0.5, false, 'mesa');
  }
  if (nivel === 1) {
    // quadro branco com tática
    b.cx(1.9, 1.1, 0.04, 0, 0.8, zb + 0.06, 0xf5f7fa, 'l'); b.cx(1.96, 0.04, 0.06, 0, 0.78, zb + 0.07, CROMO);
    for (const sx of [-0.8, 0.8]) b.cx(0.04, 0.8, 0.4, sx, 0, zb + 0.1, CROMO);
    b.cil(0.16, 0.006, -0.4, 1.3, zb + 0.085, 0xd8433c); b.cx(0.5, 0.012, 0.006, 0.3, 1.4, zb + 0.085, 0x2f7fe0, 'f', 0, 0, 0.4); b.cx(0.4, 0.012, 0.006, 0.4, 1.1, zb + 0.085, 0x23262c, 'f', 0, 0, -0.3);
  } else if (nivel === 2) {
    tv(b, 0, 0.8, zb + 0.12, 0, 2.2, 0x143a6e, true);
  } else {
    for (let i = -1; i <= 1; i++) tv(b, i * 1.55, 0.7, zb + 0.12 + Math.abs(i) * 0.12, -i * 0.22, 1.5, i ? 0x1c5a4a : 0x143a6e, true);
    const rx = W / 2 - 0.5;
    b.cx(0.7, 1.9, 0.7, rx, 0, zb + 0.4, 0x15171c, 'l');
    for (let i = 0; i < 7; i++) b.cx(0.6, 0.02, 0.01, rx, 0.25 + i * 0.22, zb + 0.755, i % 2 ? 0x35e07a : 0x14b8c4, 'e');
    b.cx(0.3, 0.12, 0.28, 0, 0.75, mz, 0xf0f2f5, 'l'); b.cil(0.04, 0.03, 0, 0.8, mz - 0.15, 0x9fd0ff, 'e');
  }
  if (a.livre(-W / 2 + 0.4, D / 2, 0.9)) planta(b, -W / 2 + 0.4, D / 2 - 0.4, 1.2);
}

function estudio(a: Amb) {
  const { b, W, D, nivel, spec } = a;
  const zb = -D / 2 + 0.12, rosa = 0xec4899;
  // mesa de live à esquerda
  const sx = -W / 2 + 1.05, sz = zb + 0.4;
  const p = a.pega();
  setup(b, sx, sz, 0, Math.max(1, Math.min(3, nivel)), rosa, hex(spec.corOrg), p);
  // câmera no tripé, virada para o streamer, e ring light
  const cxm = sx + 1.15, cz = sz + 0.35;
  for (let i = 0; i < 3; i++) b.cx(0.025, 1.25, 0.025, cxm + Math.sin(i * 2.09) * 0.16, 0, cz + Math.cos(i * 2.09) * 0.16, PRETO, 'f', 0, Math.cos(i * 2.09) * 0.13, -Math.sin(i * 2.09) * 0.13);
  b.cx(0.2, 0.14, 0.14, cxm, 1.25, cz, 0x1b1c20, 'l', 0.6); b.rolo(0.05, 0.14, cxm - 0.12, 1.32, cz + 0.02, 0x0c0d10, 'x', 'l', 10); b.cx(0.02, 0.02, 0.02, cxm + 0.05, 1.4, cz, 0xff2a2a, 'e');
  const lx = sx - 0.75 < -W / 2 + 0.25 ? sx + 0.4 : sx - 0.75, lz = sz - 0.22;
  b.cil(0.014, 1.35, lx, 0.75, lz, PRETO); b.rolo(0.2, 0.03, lx, 1.72, lz, 0xfff4dc, 'z', 'e', 16); b.rolo(0.14, 0.034, lx, 1.72, lz, 0x1b1c20, 'z', 'f', 16);
  if (nivel >= 2) {
    // fundo verde (chroma) e softboxes
    const gx = W / 2 - 1.5, gw = Math.min(2.4, W - 3.2);
    if (gw > 1.2) {
      b.cx(gw, 2.2, 0.03, gx, 0.02, zb + 0.08, 0x35c659); b.cx(gw, 0.012, 1.3, gx, 0.012, zb + 0.72, 0x35c659);
      for (const s of [-1, 1]) b.cil(0.025, 2.3, gx + s * (gw / 2 + 0.04), 0, zb + 0.08, PRETO);
      for (const s of [-1, 1]) { const qx = gx + s * (gw / 2 - 0.1), qz = zb + 2.0; b.cil(0.018, 1.6, qx, 0, qz, PRETO); b.cx(0.5, 0.5, 0.25, qx, 1.5, qz, 0x1b1c20, 'f', s * 0.5); b.cx(0.44, 0.44, 0.01, qx - s * 0.06, 1.53, qz - 0.12, 0xfff1d0, 'e', s * 0.5); }
      banqueta(b, gx, zb + 1.0, rosa);
    }
  }
  if (nivel >= 3) {
    // cantinho de podcast + letreiro neon
    const px = Math.min(W / 2 - 1.5, 1.2), pz = D / 2 - 1.55;
    tapete(b, px, pz, 2.6, 1.9, 0x3b2a55);
    poltrona(b, px - 0.8, pz, -PI / 2, 0xec4899); poltrona(b, px + 0.8, pz, PI / 2, 0x7c5cff);
    b.cil(0.3, 0.03, px, 0.5, pz, 0x15171c, 'l', 0.3, 14); b.cil(0.03, 0.5, px, 0, pz, CROMO, 'l');
    for (const s of [-1, 1]) { b.cil(0.012, 0.3, px + s * 0.12, 0.53, pz, PRETO); b.cil(0.035, 0.11, px + s * 0.16, 0.8, pz, 0x30333a, 'l'); }
    const q = a.pega(); if (q) sentado(b, px - 0.75, pz, -PI / 2, q, 0.5, true, 'colo');
    const nz = -0.2, nx = W / 2 - 0.13;
    if (a.livre(W / 2, nz, 0.8)) { b.cx(0.02, 0.06, 1.1, nx, 1.35, nz, rosa, 'e'); b.cx(0.02, 0.06, 0.8, nx, 1.1, nz, 0x3be8ff, 'e'); b.cx(0.02, 0.3, 0.06, nx, 1.1, nz - 0.5, 0x3be8ff, 'e'); b.cx(0.04, 0.2, 0.5, nx, 1.65, nz, 0xff2a2a, 'e'); }
  }
}

function lazer(a: Amb) {
  const { b, W, D, nivel } = a;
  const zb = -D / 2 + 0.12;
  const largo = W >= 5.2;
  const tx = largo ? -W / 4 : Math.max(-W / 2 + 1.2, -0.5);
  // TV, rack e console no fundo; sofá de frente
  rack(b, tx, zb + 0.22, 0, 1.8);
  tv(b, tx, 0.62, zb + 0.2, 0, 1.6, 0x7a2bd6, false);
  b.cx(0.34, 0.07, 0.26, tx + 0.5, 0.53, zb + 0.25, 0xf0f2f5, 'l'); b.cx(0.02, 0.01, 0.01, tx + 0.5, 0.56, zb + 0.385, 0x3be8ff, 'e');
  tapete(b, tx, zb + 1.5, 2.3, 1.5, 0xb5443f);
  const sz = Math.min(zb + 2.5, D / 2 - 1.25);
  sofa(b, tx, sz, 0, 2.0, 0x3a4660);
  mesa(b, tx, zb + 1.45, 0.9, 0.5, 0.36, MAD_ESC, 0, PRETO);
  b.cx(0.15, 0.04, 0.1, tx - 0.2, 0.36, zb + 1.45, 0x15171c); b.cx(0.15, 0.04, 0.1, tx + 0.2, 0.36, zb + 1.5, 0xf0f2f5);
  const p = a.pega();
  if (p) sentado(b, tx - 0.4, sz - 0.08, 0, p, 0.47, false, 'colo');
  if (nivel >= 2) {
    if (largo) {
      // mesa de sinuca
      const sx = W / 4 + 0.1, szz = Math.min(0.1, D / 2 - 2.6);
      b.empilha(sx, 0, szz, 0);
      b.cx(1.45, 0.14, 2.55, 0, 0.68, 0, 0x4a2f20); b.cx(1.25, 0.02, 2.35, 0, 0.82, 0, 0x1e8f55);
      for (const s of [-1, 1]) { b.cx(0.1, 0.06, 2.55, s * 0.675, 0.82, 0, 0x5a3a26); b.cx(1.45, 0.06, 0.1, 0, 0.82, s * 1.225, 0x5a3a26); }
      for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) b.cx(0.14, 0.68, 0.14, s1 * 0.58, 0, s2 * 1.1, 0x3a2418);
      for (const s1 of [-1, 1]) for (const s2 of [-1, 0, 1]) b.cil(0.05, 0.005, s1 * 0.6, 0.84, s2 * 1.14, 0x0c0d10);
      const BOLAS = [0xf2c037, 0x2f7fe0, 0xd8433c, 0x7c3aed, 0xf08c2e, 0x1e8f55, 0x7a2b2b, 0x111111, 0xf2c037, 0xd8433c];
      let k = 0; for (let r = 0; r < 4; r++) for (let c = 0; c <= r; c++) b.esf(0.03, (c - r / 2) * 0.065, 0.87, -0.5 - r * 0.056, BOLAS[k++ % BOLAS.length], 'l');
      b.esf(0.03, 0.05, 0.87, 0.6, 0xffffff, 'l'); b.cx(0.02, 0.02, 1.3, 0.3, 0.86, 0.3, 0xc9a678, 'f', 0.5);
      b.desempilha();
      const q = a.pega(); if (q) emPe(b, sx + 1.05, szz + 0.5, PI / 2, q, 0, 'frente');
    } else {
      // pebolim
      const sx = W / 2 - 0.65, szz = 0.4;
      if (a.livre(sx, szz + 1, 0.2)) {
        b.cx(0.75, 0.2, 1.4, sx, 0.7, szz, 0x8a5a36); b.cx(0.62, 0.01, 1.28, sx, 0.84, szz, 0x1e8f55);
        for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) b.cx(0.08, 0.7, 0.08, sx + s1 * 0.3, 0, szz + s2 * 0.6, 0x5a3a26);
        for (let i = 0; i < 4; i++) { b.rolo(0.012, 1.1, sx, 0.93, szz - 0.5 + i * 0.33, CROMO, 'x', 'l', 6); for (let k = -1; k <= 1; k++) b.cx(0.04, 0.09, 0.03, sx + k * 0.18, 0.86, szz - 0.5 + i * 0.33, i % 2 ? 0xd8433c : 0x2f7fe0); }
      }
    }
  }
  if (nivel >= 3) {
    // fliperamas e pufes
    for (let i = 0; i < 2; i++) {
      const ax = W / 2 - 0.5 - i * 0.85, az = zb + 0.4;
      const c = i ? 0x7c3aed : 0xd8433c;
      b.cx(0.72, 1.75, 0.7, ax, 0, az, c); b.cx(0.74, 0.25, 0.72, ax, 1.55, az + 0.02, 0x15171c);
      b.cx(0.6, 0.45, 0.02, ax, 1.05, az + 0.33, i ? 0x3be8ff : 0xffd23b, 'e', 0, -0.2); b.cx(0.7, 0.08, 0.3, ax, 0.88, az + 0.45, 0x15171c);
      b.cil(0.015, 0.09, ax - 0.15, 0.96, az + 0.45, 0xffffff); b.esf(0.03, ax - 0.15, 1.06, az + 0.45, 0xff2a2a, 'l'); b.cil(0.025, 0.015, ax + 0.1, 0.96, az + 0.45, 0x35e07a, 'e'); b.cil(0.025, 0.015, ax + 0.2, 0.96, az + 0.45, 0xffd23b, 'e');
      b.cx(0.6, 0.14, 0.01, ax, 1.6, az + 0.385, 0xffffff, 'e');
    }
    const ux = largo ? -W / 2 + 0.6 : -W / 2 + 0.55, uz = D / 2 - 0.7;
    if (a.livre(ux, D / 2, 1.0)) { b.esf(0.42, ux, 0.26, uz, 0xf0b13a, 'f', 1, 0.65, 1); b.esf(0.4, ux + 0.85, 0.25, uz + 0.05, 0x14b8c4, 'f', 1, 0.65, 1); }
    // alvo de dardos numa haste
    b.cx(0.05, 1.7, 0.05, -W / 2 + 0.16, 0, 0.3, MAD_ESC); b.rolo(0.24, 0.04, -W / 2 + 0.2, 1.5, 0.3, 0x15171c, 'x', 'f', 16); b.rolo(0.17, 0.045, -W / 2 + 0.2, 1.5, 0.3, 0xd8433c, 'x', 'f', 16); b.rolo(0.09, 0.05, -W / 2 + 0.2, 1.5, 0.3, 0xf5f0e6, 'x', 'f', 16); b.rolo(0.03, 0.055, -W / 2 + 0.2, 1.5, 0.3, 0x1e8f55, 'x', 'f', 10);
  }
}

function quarto(a: Amb, camas: number) {
  const { b, W, D, spec } = a;
  const zb = -D / 2 + 0.12, nBel = Math.ceil(camas / 2);
  const corTime = hex(spec.corOrg);
  const MANTAS = [corTime, 0x3d5a80, 0x6b7a8f, mistura(corTime, 0x1a1d24, 0.5)];
  const porLinha = Math.max(1, Math.floor((W - 0.3) / 1.45));
  const lugares: [number, number, number][] = [];
  for (let i = 0; i < porLinha; i++) lugares.push([-W / 2 + 0.2 + (W - 0.4) * ((i + 0.5) / porLinha), zb + 1.02, 0]);
  if (D >= 6.4) for (let i = 0; i < porLinha; i++) { const x = -W / 2 + 0.2 + (W - 0.4) * ((i + 0.5) / porLinha); if (a.livre(x, D / 2, 1.2)) lugares.push([x, D / 2 - 1.14, PI]); }
  lugares.slice(0, nBel).forEach(([x, z, ry], i) => beliche(b, x, z, ry, MANTAS[i % MANTAS.length], a.dorme(), a.dorme()));
  tapete(b, 0, Math.min(D / 2 - 1.3, zb + 2.9), Math.min(W - 1.2, 2.2), 1.2, 0x55617a);
  // guarda-roupa e cômoda na parede da porta, onde não atrapalha
  for (const s of [-1, 1]) {
    const gx = s * (W / 2 - 0.75);
    if (lugares.slice(0, nBel).some(l => l[2] === PI && Math.abs(l[0] - gx) < 1.3)) continue;
    if (a.livre(gx, D / 2, 1.3)) {
      if (s < 0) { b.cx(1.2, 1.9, 0.5, gx, 0, D / 2 - 0.37, 0xe9e4da); b.cx(0.012, 1.8, 0.01, gx, 0.05, D / 2 - 0.625, 0x8d939b); for (const k of [-0.08, 0.08]) b.cx(0.02, 0.2, 0.02, gx + k, 0.9, D / 2 - 0.64, CROMO, 'l'); }
      else { b.cx(1.0, 0.75, 0.42, gx, 0, D / 2 - 0.33, MAD); for (let k = 0; k < 3; k++) b.cx(0.9, 0.012, 0.01, gx, 0.2 + k * 0.22, D / 2 - 0.545, MAD_ESC); b.cil(0.1, 0.25, gx - 0.25, 0.75, D / 2 - 0.33, 0xfff0c8, 'e', 0.07, 10); b.cx(0.3, 0.03, 0.22, gx + 0.15, 0.75, D / 2 - 0.33, 0x2f7fe0); }
    }
  }
  // mochila no chão
  b.cx(0.3, 0.42, 0.2, W / 2 - 0.3, 0, zb + 2.4, 0x2b4fa8, 'f', 0.3);
}

function sala(a: Amb, tipo: 'casa' | 'recepcao' | 'lounge') {
  const { b, W, D, spec } = a;
  const corTime = hex(spec.corOrg);
  if (tipo === 'recepcao') {
    // balcão com o escudo do time, sofás de espera e plantas
    b.cx(2.6, 1.05, 0.6, 0, 0, -D / 2 + 1.6, 0x23262d, 'l'); b.cx(2.7, 0.05, 0.7, 0, 1.05, -D / 2 + 1.6, 0xe9e6df, 'l');
    b.cx(2.4, 0.06, 0.02, 0, 0.12, -D / 2 + 1.905, corTime, 'e'); b.cx(0.5, 0.5, 0.02, 0, 0.4, -D / 2 + 1.905, corTime, 'e');
    monitor(b, -0.7, -D / 2 + 1.55, PI, 1.1, 0.5, 0.3, 0x1d4f9c);
    b.cx(1.6, 2.2, 0.12, 0, 0, -D / 2 + 0.5, mistura(corTime, 0x101216, 0.6)); b.cx(1.0, 0.5, 0.02, 0, 1.3, -D / 2 + 0.57, corTime, 'e');
    tapete(b, 0, 0.9, 3.0, 2.2, mistura(corTime, 0x202020, 0.5));
    sofa(b, -W / 2 + 0.6, 0.8, -PI / 2, 2.0, 0x3a4660); sofa(b, W / 2 - 0.6, 0.8, PI / 2, 2.0, 0x3a4660);
    const p = a.pega(); if (p) sentado(b, -W / 2 + 0.68, 0.5, -PI / 2, p, 0.47, false, 'colo');
    planta(b, -W / 2 + 0.45, D / 2 - 0.45, 1.5); planta(b, W / 2 - 0.45, D / 2 - 0.45, 1.5);
    // vitrine de troféus
    b.cx(1.2, 1.5, 0.4, W / 2 - 0.8, 0, -D / 2 + 0.4, 0x15171c); b.cx(1.1, 1.0, 0.36, W / 2 - 0.8, 0.45, -D / 2 + 0.42, 0xbfe6f2, 'v');
    for (let i = 0; i < 3; i++) { b.cil(0.05, 0.05, W / 2 - 1.15 + i * 0.35, 0.5, -D / 2 + 0.42, 0x23262c); b.cil(0.07, 0.2, W / 2 - 1.15 + i * 0.35, 0.55, -D / 2 + 0.42, 0xf2c037, 'l', 0.11, 10); }
    return;
  }
  if (tipo === 'lounge') {
    // sofás, mesa de pingue-pongue e máquinas de bebida na parede da frente
    tapete(b, -W / 4, -0.2, 3.2, 2.6, 0x34415a);
    sofa(b, -W / 4, 0.75, 0, 2.2, 0x4a5a7a); sofa(b, -W / 4 - 1.7, -0.5, -PI / 2, 1.8, 0x4a5a7a);
    mesa(b, -W / 4, -0.5, 1.0, 0.6, 0.36, MAD_ESC, 0, PRETO);
    tv(b, -W / 4, 0.75, -1.9, 0, 1.5, 0x7a2bd6, true);
    const p = a.pega(); if (p) sentado(b, -W / 4 + 0.4, 0.68, 0, p, 0.47, false, 'colo');
    const mx = W / 4 - 0.4, mz = -0.3;
    b.cx(2.74, 0.04, 1.52, mx, 0.74, mz, 0x1f6f8f, 'l'); b.cx(2.74, 0.006, 0.02, mx, 0.78, mz, 0xffffff); b.cx(0.02, 0.15, 1.6, mx, 0.78, mz, 0xf0f2f5);
    for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) b.cx(0.06, 0.74, 0.06, mx + s1 * 1.1, 0, mz + s2 * 0.6, PRETO);
    b.esf(0.02, mx + 0.5, 0.8, mz + 0.2, 0xff8c1a, 'e');
    for (let i = 0; i < 2; i++) { const vx = W / 2 - 0.6 - i * 1.0, vz = D / 2 - 0.5; b.cx(0.9, 1.85, 0.7, vx, 0, vz, i ? 0xd8433c : 0x2f7fe0, 'l'); b.cx(0.6, 1.2, 0.02, vx - 0.08, 0.5, vz - 0.36, 0xdff3ff, 'e'); b.cx(0.14, 0.3, 0.02, vx + 0.34, 0.9, vz - 0.36, 0x15171c); }
    planta(b, -W / 2 + 0.45, D / 2 - 0.45, 1.5);
    const q = a.pega(); if (q) emPe(b, mx - 1.75, mz, -PI / 2, q, 0, 'frente');
    return;
  }
  // sala de casa: TV numa parede lateral livre, sofá de frente, tapete, mesa de centro
  let lado = 0, zt = 0;
  const recuo = Math.min(2.5, W - 1.6);
  // 1ª tentativa: TV e sofá longe de qualquer porta; 2ª: só a TV
  busca: for (const exigeSofa of [true, false]) for (const s of [-1, 1]) for (const z of [0, 0.6, -0.6, 1.0, -1.0, 1.3, -1.3]) {
    if (Math.abs(z) > D / 2 - 0.9) continue;
    if (!a.livre(s * W / 2, z, 1.25)) continue;
    if (exigeSofa && !a.livre(s * (W / 2 - 0.3 - recuo), z, 1.5)) continue;
    lado = s; zt = z; break busca;
  }
  const grande = W >= 8;
  if (lado) {
    const wx = lado * (W / 2 - 0.3), ry = lado < 0 ? PI / 2 : -PI / 2;
    rack(b, wx, zt, ry, 1.5); tv(b, wx, 0.62, zt, ry, 1.3, 0x2a6fd6, false);
    const sxx = wx - lado * recuo;
    tapete(b, (wx + sxx) / 2, zt, Math.abs(wx - sxx) - 0.3, 1.7, 0xb08968, 0);
    sofa(b, sxx, zt, lado < 0 ? PI / 2 : -PI / 2, Math.min(2.0, D - 1.9), 0x56627a);
    mesa(b, (wx + sxx) / 2, zt, 0.5, 0.9, 0.36, MAD_ESC, 0, PRETO);
    const p = a.pega(); if (p) sentado(b, sxx - lado * 0.08, zt + 0.3, lado < 0 ? PI / 2 : -PI / 2, p, 0.47, false, 'colo');
  }
  if (grande) {
    // mesa de jantar do outro lado
    const mx = -lado * W / 4 || W / 4, mz = -0.35;
    mesa(b, mx, mz, 2.2, 0.95, 0.75, MAD, 0, MAD_ESC);
    for (let i = 0; i < 3; i++) { cadeira(b, mx - 0.7 + i * 0.7, mz + 0.68, 0, 0xe9e4da); cadeira(b, mx - 0.7 + i * 0.7, mz - 0.68, PI, 0xe9e4da); }
    b.cil(0.12, 0.2, mx, 0.75, mz, 0xf5f0e6, 'l', 0.08, 12); b.esf(0.13, mx, 1.02, mz, 0xd94f8a);
  }
  for (const [px, pz] of [[-W / 2 + 0.4, D / 2 - 0.4], [W / 2 - 0.4, D / 2 - 0.4]] as [number, number][]) if (a.livre(px, pz, 1.0) && a.livre(px, D / 2, 1.0)) planta(b, px, pz, 1.3);
}

function corredor(a: Amb) {
  const { b, W, D } = a;
  const longo = Math.max(W, D), aoX = W >= D;
  // passadeira
  if (aoX) tapete(b, 0, 0, W - 1.0, Math.min(0.7, D - 0.3), 0x7b5a45); else tapete(b, 0, 0, Math.min(0.7, W - 0.3), D - 1.0, 0x7b5a45);
  const n = longo >= 20 ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const m = longo / 2 - 1.2, de = n === 2 ? (i ? 0.5 : -m) : -m, ate = n === 2 ? (i ? m : -0.5) : m;
    a.anda(aoX ? [[de, 0], [ate, 0]] : [[0, de], [0, ate]]);
  }
}

function banho(a: Amb) {
  const { b, W, D } = a;
  const zb = -D / 2 + 0.12;
  const vaso = (x: number, z: number, ry: number) => { b.empilha(x, 0, z, ry); b.cx(0.38, 0.4, 0.5, 0, 0, 0.05, 0xffffff, 'l'); b.cx(0.42, 0.4, 0.18, 0, 0.4, -0.2, 0xffffff, 'l'); b.cx(0.36, 0.03, 0.44, 0, 0.4, 0.08, 0xe8eaec, 'l'); b.desempilha(); };
  const pia = (x: number, z: number, ry: number) => { b.empilha(x, 0, z, ry); b.cx(0.8, 0.8, 0.45, 0, 0, 0, 0x4a5568); b.cx(0.84, 0.05, 0.49, 0, 0.8, 0, 0xffffff, 'l'); b.cx(0.4, 0.012, 0.28, 0, 0.852, 0.02, 0xcfd8de, 'l'); b.cil(0.016, 0.16, 0, 0.85, -0.16, CROMO, 'l'); b.cx(0.7, 0.7, 0.02, 0, 1.05, -0.215, 0xbfe6f2, 'l'); b.desempilha(); };
  const box = (x: number, z: number, w: number, d: number) => { b.cx(w, 0.06, d, x, 0, z, 0xe8eaec, 'l'); b.cx(w, 1.9, 0.02, x, 0.06, z + d / 2, 0xbfe6f2, 'v'); b.cx(0.02, 1.9, d, x - w / 2, 0.06, z, 0xbfe6f2, 'v'); b.cx(0.02, 1.9, d, x + w / 2, 0.06, z, 0xbfe6f2, 'v'); b.cil(0.014, 2.0, x, 0, z - d / 2 + 0.06, CROMO, 'l'); b.cil(0.09, 0.02, x, 2.0, z - d / 2 + 0.14, CROMO, 'l', 0.09, 10); };
  if (W >= D) {
    const px = a.portas[0]?.x ?? 0, s = px > 0 ? -1 : 1;   // box do lado oposto à porta
    const bd = Math.min(D - 0.3, 1.3);
    box(s * (W / 2 - 0.62), zb + bd / 2, 1.0, bd);
    vaso(s * (W / 2 - 1.65), zb + 0.32, 0); pia(-s * (W / 2 - 0.65), zb + 0.25, 0);
  } else {
    box(0, zb + 0.55, W - 0.3, 1.0);
    const esq = (a.portas[0]?.x ?? 0) >= 0 ? -1 : 1;
    pia(esq * (W / 2 - 0.36), -D / 2 + 2.0, esq < 0 ? PI / 2 : -PI / 2);
    if (D >= 5) pia(esq * (W / 2 - 0.36), -D / 2 + 2.95, esq < 0 ? PI / 2 : -PI / 2);
    vaso(esq * (W / 2 - 0.42), -D / 2 + (D >= 5 ? 4.0 : 3.0), esq < 0 ? PI / 2 : -PI / 2);
  }
  tapete(b, 0, D / 2 - 0.7, 0.8, 0.5, 0x4fa3c7);
}

function nucleo(a: Amb) {
  const { b, W, D } = a;
  const zb = -D / 2 + 0.12;
  // elevador no fundo
  b.cx(1.5, 2.4, 0.5, -W / 2 + 0.95, 0, zb + 0.25, 0x3a3f48); b.cx(0.55, 2.05, 0.02, -W / 2 + 0.67, 0, zb + 0.51, CROMO, 'l'); b.cx(0.55, 2.05, 0.02, -W / 2 + 1.23, 0, zb + 0.51, 0xb4bcc5, 'l');
  b.cx(0.06, 0.12, 0.02, -W / 2 + 1.62, 1.1, zb + 0.51, 0x35e07a, 'e'); b.cx(0.5, 0.12, 0.02, -W / 2 + 0.95, 2.15, zb + 0.51, 0xffb020, 'e');
  // escada subindo junto à parede direita
  const n = 9, x = W / 2 - 0.7;
  for (let i = 0; i < n; i++) b.cx(1.1, 0.17 * (i + 1), 0.3, x, 0, D / 2 - 1.2 - i * 0.3, i % 2 ? 0xb9bec6 : 0xaeb3bb);
  b.cx(0.04, 0.9, 0.04, x - 0.55, 0.17, D / 2 - 1.2, CROMO, 'l'); b.cx(0.04, 0.04, n * 0.34, x - 0.55, 1.75, D / 2 - 1.2 - n * 0.15, CROMO, 'l', 0, Math.atan2(0.17, 0.3));
  if (a.livre(-W / 2 + 0.4, D / 2, 0.9)) planta(b, -W / 2 + 0.4, D / 2 - 0.45, 1.2);
}

function vaga(a: Amb) {
  const { b, W, D } = a;
  const x = -W / 2 + 0.6, z = -D / 2 + 0.6;
  caixaPapelao(b, x, 0, z, 0.6, 0.1); caixaPapelao(b, x + 0.7, 0, z + 0.05, 0.5, -0.2); caixaPapelao(b, x + 0.05, 0.48, z, 0.45, 0.3); caixaPapelao(b, x + 0.1, 0, z + 0.75, 0.42, 0.5);
  b.cx(0.03, 1.4, 0.03, W / 2 - 0.2, 0, -D / 2 + 0.4, MAD_CLARA, 'f', 0, 0.12); b.cx(0.3, 0.06, 0.12, W / 2 - 0.2, 0, -D / 2 + 0.5, 0xd8433c);
  // marcação no chão
  const m = 0.5;
  for (const s of [-1, 1]) { fitaChao(b, -W / 2 + m, s * (D / 2 - m), W / 2 - m, s * (D / 2 - m)); fitaChao(b, s * (W / 2 - m), -D / 2 + m, s * (W / 2 - m), D / 2 - m); }
}
function fitaChao(b: Lote, x1: number, z1: number, x2: number, z2: number) {
  const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz), n = Math.round(len / 0.5);
  for (let i = 0; i < n; i += 2) { const t = (i + 0.5) / n; b.cx(len / n, 0.006, 0.06, x1 + dx * t, 0.012, z1 + dz * t, 0xd9dde3, 'f', -Math.atan2(dz, dx)); }
}

export type TipoAmb = 'treino' | 'academia' | 'cozinha' | 'consultorio' | 'analise' | 'estudio' | 'lazer' | 'quarto' | 'sala' | 'recepcao' | 'lounge' | 'corredor' | 'banho' | 'nucleo' | 'vaga';
export function mobilia(tipo: TipoAmb, a: Amb, camas = 0) {
  switch (tipo) {
    case 'treino': return treino(a);
    case 'academia': return academia(a);
    case 'cozinha': return cozinha(a);
    case 'consultorio': return consultorio(a);
    case 'analise': return analise(a);
    case 'estudio': return estudio(a);
    case 'lazer': return lazer(a);
    case 'quarto': return quarto(a, camas);
    case 'sala': return sala(a, 'casa');
    case 'recepcao': return sala(a, 'recepcao');
    case 'lounge': return sala(a, 'lounge');
    case 'corredor': return corredor(a);
    case 'banho': return banho(a);
    case 'nucleo': return nucleo(a);
    case 'vaga': return vaga(a);
  }
}
