// Texturas de piso e terreno desenhadas na hora num <canvas> (nada é baixado).
import * as THREE from 'three';

function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const css = (c: number) => '#' + c.toString(16).padStart(6, '0');
function tom(c: number, f: number) { const r = Math.min(255, Math.max(0, Math.round((c >> 16 & 255) * f))), g = Math.min(255, Math.max(0, Math.round((c >> 8 & 255) * f))), b = Math.min(255, Math.max(0, Math.round((c & 255) * f))); return `rgb(${r},${g},${b})`; }

function tela(pinta: (g: CanvasRenderingContext2D, T: number, r: () => number) => void, T = 512, seed = 7): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = T;
  const g = c.getContext('2d')!;
  pinta(g, T, rng(seed));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function ruido(g: CanvasRenderingContext2D, T: number, r: () => number, n: number, claro: string, escuro: string, tam = 2) {
  for (let i = 0; i < n; i++) { g.fillStyle = r() > 0.5 ? claro : escuro; g.fillRect(r() * T, r() * T, tam * (0.5 + r()), tam * (0.5 + r())); }
}

const madeira = (cor: number, seed: number) => tela((g, T, r) => {
  const n = 8, h = T / n;
  for (let i = 0; i < n; i++) {
    let x = -r() * T * 0.5;
    while (x < T) {
      const w = T * (0.35 + r() * 0.3);
      g.fillStyle = tom(cor, 0.86 + r() * 0.26); g.fillRect(x, i * h, w, h);
      g.strokeStyle = 'rgba(0,0,0,.10)';
      for (let k = 0; k < 5; k++) { const y = i * h + r() * h; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + w * 0.3, y + r() * 4 - 2, x + w * 0.6, y + r() * 4 - 2, x + w, y); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x + w - 1.5, i * h, 1.5, h);
      x += w;
    }
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, i * h, T, 1.5);
  }
}, 512, seed);

const piso = (cor: number, rejunte: number, n: number, seed: number, xadrez = 0) => tela((g, T, r) => {
  const h = T / n;
  g.fillStyle = css(rejunte); g.fillRect(0, 0, T, T);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    g.fillStyle = tom(xadrez && (i + j) % 2 ? xadrez : cor, 0.95 + r() * 0.1);
    g.fillRect(i * h + 2, j * h + 2, h - 4, h - 4);
    const gr = g.createLinearGradient(i * h, j * h, i * h + h, j * h + h); gr.addColorStop(0, 'rgba(255,255,255,.10)'); gr.addColorStop(1, 'rgba(0,0,0,.06)');
    g.fillStyle = gr; g.fillRect(i * h + 2, j * h + 2, h - 4, h - 4);
  }
}, 512, seed);

const granulado = (cor: number, seed: number, forca = 0.1, pontos: number[] = []) => tela((g, T, r) => {
  g.fillStyle = css(cor); g.fillRect(0, 0, T, T);
  ruido(g, T, r, 9000, `rgba(255,255,255,${forca})`, `rgba(0,0,0,${forca * 1.3})`, 2.5);
  for (const p of pontos) { g.fillStyle = css(p); for (let i = 0; i < 260; i++) g.fillRect(r() * T, r() * T, 2.5, 2.5); }
}, 512, seed);

const grama = () => tela((g, T, r) => {
  g.fillStyle = '#4f8f3e'; g.fillRect(0, 0, T, T);
  for (let i = 0; i < 60; i++) { const x = r() * T, y = r() * T, R = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, r() > 0.5 ? 'rgba(120,180,70,.28)' : 'rgba(40,95,40,.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - R, y - R, R * 2, R * 2); }
  for (let i = 0; i < 14000; i++) { g.strokeStyle = r() > 0.5 ? 'rgba(150,205,95,.35)' : 'rgba(30,80,35,.35)'; const x = r() * T, y = r() * T; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 3 - 1.5, y - 2 - r() * 4); g.stroke(); }
}, 512, 3);

const pedra = (cor: number, seed: number) => tela((g, T, r) => {
  g.fillStyle = tom(cor, 0.7); g.fillRect(0, 0, T, T);
  const n = 4, h = T / n;
  for (let j = 0; j < n * 2; j++) for (let i = -1; i < n; i++) {
    const x = i * h + (j % 2 ? h / 2 : 0), y = j * h / 2;
    g.fillStyle = tom(cor, 0.9 + r() * 0.2); g.fillRect(x + 2, y + 2, h - 4, h / 2 - 4);
  }
  ruido(g, T, r, 4000, 'rgba(255,255,255,.06)', 'rgba(0,0,0,.08)', 2);
}, 512, seed);

const asfalto = () => tela((g, T, r) => {
  g.fillStyle = '#3a3d43'; g.fillRect(0, 0, T, T);
  ruido(g, T, r, 12000, 'rgba(255,255,255,.07)', 'rgba(0,0,0,.14)', 2);
}, 512, 11);

const agua = () => tela((g, T, r) => {
  g.fillStyle = '#3fb7e6'; g.fillRect(0, 0, T, T);
  g.lineWidth = 3;
  for (let i = 0; i < 46; i++) {
    g.strokeStyle = `rgba(255,255,255,${0.18 + r() * 0.3})`;
    const x = r() * T, y = r() * T, R = 24 + r() * 46;
    g.beginPath(); g.ellipse(x, y, R, R * (0.5 + r() * 0.4), r() * 3, 0, Math.PI * 2); g.stroke();
    for (const [dx, dy] of [[T, 0], [-T, 0], [0, T], [0, -T]]) { g.beginPath(); g.ellipse(x + dx, y + dy, R, R * 0.7, 0, 0, Math.PI * 2); g.stroke(); }
  }
}, 512, 21);

export interface Piso { mapa: THREE.Texture; tam: number; rug: number }
export type Pisos = Record<string, Piso>;

export function criaPisos(): Pisos {
  return {
    treino: { mapa: granulado(0x2b3242, 31, 0.07), tam: 2, rug: 0.95 },
    academia: { mapa: granulado(0x24272d, 32, 0.08, [0x4fc3f7, 0xf2c037, 0xe8524f]), tam: 2, rug: 0.9 },
    cozinha: { mapa: piso(0xeeeae0, 0xb9b3a6, 4, 33, 0x4a4f58), tam: 2, rug: 0.35 },
    consultorio: { mapa: madeira(0xd2b48a, 34), tam: 2.4, rug: 0.6 },
    analise: { mapa: granulado(0x3b4a63, 35, 0.07), tam: 2, rug: 0.95 },
    estudio: { mapa: madeira(0x5a3f2c, 36), tam: 2.4, rug: 0.5 },
    lazer: { mapa: madeira(0x9c6b3f, 37), tam: 2.4, rug: 0.55 },
    quarto: { mapa: madeira(0xc49a62, 38), tam: 2.4, rug: 0.6 },
    sala: { mapa: madeira(0xb58a5a, 39), tam: 2.4, rug: 0.5 },
    porcelanato: { mapa: piso(0xd9dce0, 0xaeb3ba, 2, 40), tam: 2, rug: 0.25 },
    banho: { mapa: piso(0xdff0f5, 0x9fb9c4, 8, 41, 0x8fc6dc), tam: 2, rug: 0.3 },
    concreto: { mapa: granulado(0x9a9c9f, 42, 0.09), tam: 3, rug: 0.95 },
    grama: { mapa: grama(), tam: 6, rug: 1 },
    pedra: { mapa: pedra(0xc9c2b4, 43), tam: 2, rug: 0.85 },
    praca: { mapa: pedra(0xa9adb3, 44), tam: 3, rug: 0.85 },
    deck: { mapa: madeira(0x8a5f3c, 45), tam: 2, rug: 0.7 },
    asfalto: { mapa: asfalto(), tam: 4, rug: 0.95 },
    agua: { mapa: agua(), tam: 5, rug: 0.08 },
  };
}

/** placa com a sigla do time (fachada do prédio) */
export function criaPlaca(sigla: string, cor: string): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160;
  const g = c.getContext('2d')!;
  g.fillStyle = '#12151b'; g.fillRect(0, 0, 512, 160);
  g.strokeStyle = cor; g.lineWidth = 8; g.strokeRect(6, 6, 500, 148);
  g.fillStyle = '#ffffff'; g.font = '800 96px Saira, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText((sigla || 'CT').toUpperCase().slice(0, 5), 256, 86);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
