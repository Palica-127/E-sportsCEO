// Plantas das 4 sedes (em metros, numa grade de 1 m) e o cálculo de paredes e portas.
// Não usa Three.js: é só geometria de planta baixa, fácil de testar.

export type Lado = 'N' | 'S' | 'L' | 'O';
export type TipoRet = 'slot' | 'quarto' | 'sala' | 'corredor' | 'banho' | 'nucleo';
/** retângulo de um cômodo: x cresce para leste, z cresce para sul (frente da casa) */
export interface Ret { t: TipoRet; x: number; z: number; w: number; d: number; slot?: number; camas?: number }
/** aresta de 1 m da grade: eixo 'x' = parede ao longo de x, na linha z=pos, entre x=i e x=i+1 */
export interface Aresta { eixo: 'x' | 'z'; pos: number; i: number }
export interface AndarDef { nome: string; rets: Ret[]; entradas?: Aresta[] }
export interface PlantaDef {
  w: number; d: number;
  andares: AndarDef[];
  /** andar aberto quando a tela abre */
  padrao: number;
  telhado: 'aguas' | 'plano';
  /** blocos do telhado de duas águas */
  blocos?: { x: number; z: number; w: number; d: number }[];
  /** terreno: largura, profundidade e quanto a casa fica deslocada para o fundo */
  lote: { w: number; d: number; recuo: number };
}

const R = (t: TipoRet, x: number, z: number, w: number, d: number, extra?: Partial<Ret>): Ret => ({ t, x, z, w, d, ...extra });
const slot = (n: number, x: number, z: number, w: number, d: number) => R('slot', x, z, w, d, { slot: n });
const quarto = (camas: number, x: number, z: number, w: number, d: number) => R('quarto', x, z, w, d, { camas });

const DORMITORIO = (nome: string): AndarDef => ({
  nome,
  rets: [
    quarto(6, 0, 0, 7, 6), R('banho', 7, 0, 2, 6), quarto(4, 9, 0, 6, 6), quarto(6, 15, 0, 7, 6),
    R('corredor', 0, 6, 22, 2),
    quarto(4, 0, 8, 6, 6), R('sala', 6, 8, 13, 6), R('nucleo', 19, 8, 3, 6),
  ],
});

export const PLANTAS: PlantaDef[] = [
  // 0 — Casa mediana: 15 x 10 m, 3 vagas, 8 camas
  {
    w: 15, d: 10, padrao: 0, telhado: 'aguas', blocos: [{ x: 0, z: 0, w: 15, d: 10 }], lote: { w: 30, d: 26, recuo: 2 },
    andares: [{
      nome: 'Térreo',
      rets: [
        slot(0, 0, 0, 7, 5), quarto(4, 7, 0, 4, 5), quarto(4, 11, 0, 4, 5),
        R('corredor', 4, 5, 11, 1),
        slot(1, 0, 5, 4, 5), R('sala', 4, 6, 5, 4), R('banho', 9, 6, 2, 4), slot(2, 11, 6, 4, 4),
      ],
      entradas: [{ eixo: 'x', pos: 10, i: 6 }],
    }],
  },
  // 1 — Casa grande: 24 x 12 m, 5 vagas, 14 camas
  {
    w: 24, d: 12, padrao: 0, telhado: 'aguas', blocos: [{ x: 0, z: 0, w: 24, d: 12 }], lote: { w: 42, d: 32, recuo: 3 },
    andares: [{
      nome: 'Térreo',
      rets: [
        slot(0, 0, 0, 7, 5), slot(1, 7, 0, 4, 5), quarto(4, 11, 0, 4, 5), quarto(4, 15, 0, 4, 5), quarto(6, 19, 0, 5, 5),
        R('corredor', 0, 5, 24, 1),
        slot(2, 0, 6, 5, 6), slot(3, 5, 6, 5, 6), R('sala', 10, 6, 6, 6), R('banho', 16, 6, 2, 4), slot(4, 18, 6, 6, 6),
      ],
      entradas: [{ eixo: 'x', pos: 12, i: 12 }],
    }],
  },
  // 2 — Mansão em U com piscina no pátio: 30 x 17 m, 7 vagas, 22 camas
  {
    w: 30, d: 17, padrao: 0, telhado: 'aguas', blocos: [{ x: 0, z: 0, w: 30, d: 7 }, { x: 0, z: 6, w: 8, d: 11 }, { x: 22, z: 6, w: 8, d: 11 }, { x: 8, z: 6, w: 14, d: 5 }], lote: { w: 56, d: 44, recuo: 4 },
    andares: [{
      nome: 'Térreo',
      rets: [
        slot(0, 0, 0, 9, 6), slot(1, 9, 0, 5, 6), slot(2, 14, 0, 5, 6), slot(3, 19, 0, 4, 6), R('banho', 23, 0, 2, 6), quarto(6, 25, 0, 5, 6),
        R('corredor', 0, 6, 30, 1),
        slot(4, 0, 7, 7, 5), slot(6, 0, 12, 7, 5), R('corredor', 7, 7, 1, 10),
        slot(5, 8, 7, 5, 4), R('sala', 13, 7, 9, 4),
        R('corredor', 22, 7, 1, 10), quarto(8, 23, 7, 7, 5), quarto(8, 23, 12, 7, 5),
      ],
      entradas: [{ eixo: 'x', pos: 11, i: 19 }, { eixo: 'x', pos: 11, i: 15 }, { eixo: 'x', pos: 17, i: 7 }, { eixo: 'x', pos: 17, i: 22 }],
    }],
  },
  // 3 — Prédio (CT): 22 x 14 m por andar, 4 andares, 8 vagas, 40 camas
  {
    w: 22, d: 14, padrao: 1, telhado: 'plano', lote: { w: 50, d: 40, recuo: 3 },
    andares: [
      {
        nome: 'Térreo',
        rets: [
          slot(1, 0, 0, 8, 6), slot(2, 8, 0, 7, 6), R('banho', 15, 0, 2, 6), slot(7, 17, 0, 5, 6),
          R('corredor', 0, 6, 22, 2),
          slot(6, 0, 8, 6, 6), R('sala', 6, 8, 8, 6), slot(3, 14, 8, 5, 6), R('nucleo', 19, 8, 3, 6),
        ],
        entradas: [{ eixo: 'x', pos: 14, i: 9 }, { eixo: 'x', pos: 14, i: 10 }],
      },
      {
        nome: '1º andar',
        rets: [
          slot(0, 0, 0, 13, 6), R('banho', 13, 0, 2, 6), slot(4, 15, 0, 7, 6),
          R('corredor', 0, 6, 22, 2),
          slot(5, 0, 8, 7, 6), R('sala', 7, 8, 12, 6), R('nucleo', 19, 8, 3, 6),
        ],
      },
      DORMITORIO('2º andar'),
      DORMITORIO('3º andar'),
    ],
  },
];

// ---------- cálculo ----------
export interface PortaLocal { x: number; z: number; lado: Lado; externa: boolean }
export interface Comodo {
  idx: number;
  ret: Ret;
  /** centro no mundo (a casa fica centrada na origem) */
  cx: number; cz: number;
  /** portas, em coordenadas do mundo */
  portas: PortaLocal[];
  /** lado da porta principal */
  lado: Lado;
}
/** trecho contínuo de parede; a = cômodo do lado norte/oeste, b = lado sul/leste (-1 = fora da casa) */
export interface Parede { eixo: 'x' | 'z'; pos: number; de: number; ate: number; a: number; b: number; portas: number[] }
export interface AndarCalc { comodos: Comodo[]; paredes: Parede[] }

const ehHall = (t: TipoRet) => t === 'sala' || t === 'corredor';

export function calculaAndar(def: PlantaDef, andar: number): AndarCalc {
  const A = def.andares[andar];
  const W = def.w, D = def.d;
  const ox = -W / 2, oz = -D / 2;
  // grade: qual cômodo ocupa cada célula, e a qual "grupo" pertence (sala e corredor formam um grupo só, sem parede entre eles)
  const cel = new Int16Array(W * D).fill(-1);
  A.rets.forEach((r, i) => { for (let z = r.z; z < r.z + r.d; z++) for (let x = r.x; x < r.x + r.w; x++) cel[z * W + x] = i; });
  const primeiroHall = A.rets.findIndex(r => ehHall(r.t));
  const gid = (i: number) => (i < 0 ? -1 : ehHall(A.rets[i].t) ? primeiroHall : i);
  const at = (x: number, z: number) => (x < 0 || z < 0 || x >= W || z >= D ? -1 : cel[z * W + x]);

  const paredes: Parede[] = [];
  // paredes ao longo de x (entre a célula de cima e a de baixo)
  for (let k = 0; k <= D; k++) {
    let cur: Parede | null = null;
    for (let i = 0; i < W; i++) {
      const a = at(i, k - 1), b = at(i, k);
      if (gid(a) === gid(b)) { cur = null; continue; }
      if (cur && gid(cur.a) === gid(a) && gid(cur.b) === gid(b)) cur.ate = i + 1;
      else { cur = { eixo: 'x', pos: k, de: i, ate: i + 1, a, b, portas: [] }; paredes.push(cur); }
    }
  }
  // paredes ao longo de z (entre a célula da esquerda e a da direita)
  for (let k = 0; k <= W; k++) {
    let cur: Parede | null = null;
    for (let j = 0; j < D; j++) {
      const a = at(k - 1, j), b = at(k, j);
      if (gid(a) === gid(b)) { cur = null; continue; }
      if (cur && gid(cur.a) === gid(a) && gid(cur.b) === gid(b)) cur.ate = j + 1;
      else { cur = { eixo: 'z', pos: k, de: j, ate: j + 1, a, b, portas: [] }; paredes.push(cur); }
    }
  }

  const comodos: Comodo[] = A.rets.map((ret, idx) => ({ idx, ret, cx: ox + ret.x + ret.w / 2, cz: oz + ret.z + ret.d / 2, portas: [], lado: 'S' as Lado }));

  const abre = (p: Parede, i: number) => {
    if (p.portas.includes(i)) return;
    p.portas.push(i);
    const externa = p.a < 0 || p.b < 0;
    // cômodos reais de cada lado nessa célula (o trecho pode cruzar sala + corredor)
    const ca = p.eixo === 'x' ? at(i, p.pos - 1) : at(p.pos - 1, i);
    const cb = p.eixo === 'x' ? at(i, p.pos) : at(p.pos, i);
    const wx = p.eixo === 'x' ? ox + i + 0.5 : ox + p.pos;
    const wz = p.eixo === 'x' ? oz + p.pos : oz + i + 0.5;
    if (ca >= 0) comodos[ca].portas.push({ x: wx, z: wz, lado: p.eixo === 'x' ? 'S' : 'L', externa });
    if (cb >= 0) comodos[cb].portas.push({ x: wx, z: wz, lado: p.eixo === 'x' ? 'N' : 'O', externa });
  };

  // porta automática: cada cômodo abre para a sala/corredor no maior trecho de parede em comum
  A.rets.forEach((r, i) => {
    if (ehHall(r.t)) return;
    const cand = (alvo: (g: number) => boolean) => paredes
      .filter(p => (gid(p.a) === i && alvo(gid(p.b))) || (gid(p.b) === i && alvo(gid(p.a))))
      .sort((p, q) => (q.ate - q.de) - (p.ate - p.de))[0];
    const p = cand(g => g === primeiroHall && g >= 0) ?? cand(g => g >= 0);
    if (p) abre(p, p.de + Math.floor((p.ate - p.de) / 2));
  });
  // portas de entrada (definidas à mão na planta)
  for (const e of A.entradas ?? []) {
    const p = paredes.find(q => q.eixo === e.eixo && q.pos === e.pos && e.i >= q.de && e.i < q.ate);
    if (p) abre(p, e.i);
  }
  for (const c of comodos) {
    const interna = c.portas.find(p => !p.externa) ?? c.portas[0];
    if (interna) c.lado = interna.lado;
    if (ehHall(c.ret.t)) c.lado = 'S';
  }
  return { comodos, paredes };
}

/** giro (em torno do eixo vertical) que leva o "+z local" para o lado da porta */
export const giroDoLado = (l: Lado) => (l === 'S' ? 0 : l === 'N' ? Math.PI : l === 'L' ? Math.PI / 2 : -Math.PI / 2);

/** em qual vaga da planta cada cômodo construído fica. Nas sedes com 7+ vagas cada tipo tem lugar fixo. */
export function distribui<T extends { id: string }>(comodos: T[], vagas: number, ordem: readonly string[]): (T | null)[] {
  const out: (T | null)[] = Array.from({ length: vagas }, () => null);
  if (vagas >= ordem.length) for (const c of comodos) out[ordem.indexOf(c.id)] = c;
  else comodos.slice(0, vagas).forEach((c, i) => { out[i] = c; });
  return out;
}
