// Cena 3D da sede: monta a casa a partir da planta, cuida de luz, câmera, clique e limpeza de memória.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Lote, hex, mistura } from './lote';
import type { Materiais } from './lote';
import { mobilia, obraNova, obraReforma } from './moveis';
import type { Amb, TipoAmb } from './moveis';
import { criaAndante } from './pessoas';
import type { Andante } from './pessoas';
import { PLANTAS, calculaAndar, distribui, giroDoLado } from './plantas';
import type { Comodo, Lado, Parede } from './plantas';
import type { CasaSpec, ComodoSpec, PessoaSpec } from './spec';
import { GY, criaTerreno } from './terreno';
import { criaPisos, criaPlaca } from './texturas';
import type { Piso, Pisos } from './texturas';

const ALT = 3.0;          // altura de um andar
const HB = 1.1;           // altura da parede "cortada" (casa de boneca)
const HT = 2.7;           // pé-direito
const T = 0.16;           // espessura da parede
const ORDEM = ['treino', 'academia', 'cozinha', 'consultorio', 'analise', 'estudio', 'lazer'] as const;
const LADOS: Lado[] = ['N', 'S', 'L', 'O'];
const COR_EXT = [0xe9dcc6, 0xf1e9d6, 0xf6f3ec, 0x8794a6];
const COR_TELHADO = [0xa8503a, 0x8f4433, 0x4a5563, 0x3a4250];

export interface InfoComodo { x0: number; x1: number; z0: number; z1: number; titulo: string; sub: string; rotulo: boolean; obra: boolean; cor: string }
export interface Cena3D {
  andares: string[];
  andarAtual(): number;
  /** i = número de andares → mostra a fachada com telhado */
  andar(i: number): void;
  noite(b: boolean): void;
  rotulos(b: boolean): void;
  atualiza(spec: CasaSpec): void;
  destroi(): void;
}

interface AndarObj { grupo: THREE.Group; interior: THREE.Group; laje: THREE.Group; altos: Record<Lado, THREE.Group>; infos: InfoComodo[]; pessoas: Lote['pessoas']; andantes: Andante[]; luzes: { x: number; z: number; cor: number }[] }
interface Casa { grupo: THREE.Group; andares: AndarObj[]; telhado: THREE.Group; agua: THREE.Texture | null; raio: number; w: number; d: number; nivel: number }

function mulberry(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function criaCena(host: HTMLElement, spec0: CasaSpec, aoFalhar: () => void): Cena3D {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const canvas = renderer.domElement;
  canvas.className = 'c3-canvas';
  host.appendChild(canvas);
  const elRot = document.createElement('div'); elRot.className = 'c3-rotulos'; host.appendChild(elRot);
  const elDica = document.createElement('div'); elDica.className = 'c3-dica'; host.appendChild(elDica);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 600);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.09;
  controls.minPolarAngle = 0.12; controls.maxPolarAngle = 1.38;
  controls.screenSpacePanning = false;
  controls.zoomToCursor = true;
  controls.rotateSpeed = 0.7;

  // ---------- luz ----------
  const hemi = new THREE.HemisphereLight(0xdcecff, 0x8a7a66, 1.0);
  const sol = new THREE.DirectionalLight(0xfff1dc, 3.0);
  sol.castShadow = true;
  sol.shadow.mapSize.set(4096, 4096);
  sol.shadow.bias = -0.0003; sol.shadow.normalBias = 0.035; sol.shadow.radius = 4;
  const contra = new THREE.DirectionalLight(0xbfd4ff, 0.55);   // luz de preenchimento, sem sombra
  scene.add(hemi, sol, sol.target, contra);
  const pontos: THREE.PointLight[] = [];
  for (let i = 0; i < 6; i++) { const p = new THREE.PointLight(0xffe2b8, 0, 13, 1.6); pontos.push(p); scene.add(p); }

  // ---------- materiais compartilhados ----------
  const mats: Materiais = {
    f: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 }),
    l: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.18 }),
    e: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    v: new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.1, depthWrite: false }),
    j: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.45, emissive: 0xffd9a0, emissiveIntensity: 0 }),
  };
  const pisos: Pisos = criaPisos();
  const matsPiso = new Map<string, THREE.Material>();
  const extras: THREE.Material[] = [];
  const matPiso = (p: Piso, extra?: THREE.MeshStandardMaterialParameters): THREE.Material => {
    if (extra) { const m = new THREE.MeshStandardMaterial({ map: p.mapa, roughness: p.rug, ...extra }); extras.push(m); return m; }
    const k = p.mapa.uuid;
    let m = matsPiso.get(k);
    if (!m) { m = new THREE.MeshStandardMaterial({ map: p.mapa, roughness: p.rug }); matsPiso.set(k, m); }
    return m;
  };
  const matTelhado = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, side: THREE.DoubleSide });
  const matDestaque = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false });
  const matSombra = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18, depthWrite: false });
  const destaque = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), matDestaque);
  destaque.visible = false; destaque.renderOrder = 3;
  scene.add(destaque);
  let texPlaca: THREE.Texture | null = null;

  // ---------- montagem da casa ----------
  function monta(spec: CasaSpec): Casa {
    const def = PLANTAS[spec.nivel];
    const ox = -def.w / 2, oz = -def.d / 2;
    const grupo = new THREE.Group();
    const corOrg = hex(spec.corOrg);
    const corExt = COR_EXT[spec.nivel];
    const slots = distribui<ComodoSpec>(spec.comodos, spec.vagas, ORDEM);
    const predio = spec.nivel === 3;

    // moradores: uma parte dorme, o resto é distribuído pelos cômodos
    const fila: PessoaSpec[] = [...spec.pessoas];
    const nDorm = fila.length >= 4 ? Math.min(spec.camas, Math.max(1, Math.round(fila.length * 0.25))) : 0;
    const dormindo = fila.splice(fila.length - nDorm, nDorm);
    const pega = (jogo?: number): PessoaSpec | null => {
      const i = jogo == null ? 0 : fila.findIndex(p => p.jogo === jogo);
      return i < 0 || !fila.length ? null : fila.splice(i, 1)[0];
    };
    const dorme = (): PessoaSpec | null => dormindo.shift() ?? fila.shift() ?? null;
    let nAndantes = 0;

    // 1) estrutura de cada andar
    const andares: AndarObj[] = [];
    type Tarefa = { prio: number; andar: number; c: Comodo; tipo: TipoAmb; nivel: number; camas: number; obra: 'nova' | 'reforma' | null };
    const tarefas: Tarefa[] = [];
    const lotesInt: Lote[] = [];

    def.andares.forEach((A, ia) => {
      const calc = calculaAndar(def, ia);
      const g = new THREE.Group(); g.position.y = ia * ALT;
      const interior = new THREE.Group(), laje = new THREE.Group();
      const altos = { N: new THREE.Group(), S: new THREE.Group(), L: new THREE.Group(), O: new THREE.Group() } as Record<Lado, THREE.Group>;
      for (const l of LADOS) { altos[l].position.y = HB; g.add(altos[l]); }
      g.add(interior, laje);
      const LExt = new Lote(), LInt = new Lote(), LLaje = new Lote();
      const LAlto = { N: new Lote(), S: new Lote(), L: new Lote(), O: new Lote() } as Record<Lado, Lote>;
      const infos: InfoComodo[] = [];
      const luzes: AndarObj['luzes'] = [];

      // cor da parede vista de dentro de cada cômodo
      const corParede = (i: number): number => {
        if (i < 0) return corExt;
        const r = calc.comodos[i].ret;
        if (r.t === 'slot') { const c = slots[r.slot!]; return c ? mistura(0xf3f0ea, hex(c.cor), c.nivel === 0 ? 0 : 0.2) : 0xd9d9d6; }
        return r.t === 'quarto' ? 0xece3d4 : r.t === 'banho' ? 0xd6eaf1 : r.t === 'nucleo' ? 0xc9cdd3 : predio ? 0xe6e9ee : 0xf2ede3;
      };

      // pisos e informações de cada cômodo
      for (const c of calc.comodos) {
        const r = c.ret;
        let tipo: TipoAmb, titulo: string, sub = '', rotulo = true, cor = '#94a3b8', nivel = 1, obra: Tarefa['obra'] = null, chao: Piso;
        if (r.t === 'slot') {
          const s = slots[r.slot!];
          if (!s) { tipo = 'vaga'; titulo = 'Vaga livre'; sub = 'Espaço para construir um cômodo novo'; chao = pisos.concreto; cor = '#64748b'; }
          else {
            tipo = s.id; titulo = s.nome; cor = s.cor; nivel = s.nivel;
            if (s.obra && s.nivel === 0) { obra = 'nova'; sub = `Em construção · pronta em ${s.ate}`; chao = pisos.concreto; }
            else { if (s.obra) obra = 'reforma'; sub = `Nível ${s.nivel} de 3` + (s.obra ? ` · em obra até ${s.ate}` : ''); chao = pisos[s.id]; }
          }
        } else if (r.t === 'quarto') { tipo = 'quarto'; titulo = 'Quarto'; sub = `${r.camas} camas (beliches)`; chao = pisos.quarto; }
        else if (r.t === 'sala') {
          tipo = predio ? (ia === 0 ? 'recepcao' : 'lounge') : 'sala';
          titulo = predio ? (ia === 0 ? 'Recepção' : 'Convivência') : 'Sala de estar'; sub = `${spec.pessoas.length} moradores · ${spec.camas} camas na sede`;
          chao = predio ? pisos.porcelanato : pisos.sala;
        } else if (r.t === 'corredor') { tipo = 'corredor'; titulo = 'Corredor'; rotulo = false; chao = predio ? pisos.porcelanato : pisos.sala; }
        else if (r.t === 'banho') { tipo = 'banho'; titulo = 'Banheiro'; rotulo = false; chao = pisos.banho; }
        else { tipo = 'nucleo'; titulo = 'Elevador e escadas'; rotulo = false; chao = pisos.concreto; }

        const geo = new THREE.PlaneGeometry(r.w, r.d);
        const uv = geo.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, (r.x + uv.getX(i) * r.w) / chao.tam, (r.z + (1 - uv.getY(i)) * r.d) / chao.tam);
        geo.rotateX(-Math.PI / 2);
        const m = new THREE.Mesh(geo, matPiso(chao)); m.position.set(c.cx, 0.004, c.cz); m.receiveShadow = true;
        interior.add(m);
        LExt.cx(r.w, 0.3, r.d, c.cx, -0.3, c.cz, ia === 0 ? 0xb9b4aa : 0xcfd3d8);        // laje do piso / fundação
        LLaje.cx(r.w + 0.04, 0.3, r.d + 0.04, c.cx, HT, c.cz, 0xd3d6da);
        infos.push({ x0: c.cx - r.w / 2, x1: c.cx + r.w / 2, z0: c.cz - r.d / 2, z1: c.cz + r.d / 2, titulo, sub, rotulo, obra: !!obra, cor });
        const prio = tipo === 'treino' ? 0 : r.t === 'slot' ? 1 : r.t === 'sala' ? 2 : r.t === 'corredor' ? 3 : r.t === 'quarto' ? 5 : 4;
        tarefas.push({ prio, andar: ia, c, tipo, nivel, camas: r.camas ?? 0, obra });
        if (r.t !== 'corredor' && r.t !== 'banho' && r.t !== 'nucleo') luzes.push({ x: c.cx, z: c.cz, cor: tipo === 'treino' || tipo === 'analise' || tipo === 'estudio' ? 0xcfe0ff : 0xffe0b0 });
      }

      // paredes
      const fatia = (L: Lote, p: Parede, mid: number, len: number, y: number, h: number, cA: number, cB: number, esp = T) => {
        if (p.eixo === 'x') { L.cx(len, h, esp / 2, ox + mid, y, oz + p.pos - esp / 4, cA); L.cx(len, h, esp / 2, ox + mid, y, oz + p.pos + esp / 4, cB); }
        else { L.cx(esp / 2, h, len, ox + p.pos - esp / 4, y, oz + mid, cA); L.cx(esp / 2, h, len, ox + p.pos + esp / 4, y, oz + mid, cB); }
      };
      const peca = (L: Lote, p: Parede, mid: number, len: number, y: number, h: number, esp: number, cor: number, canal: 'f' | 'l' | 'j' = 'f') => {
        if (p.eixo === 'x') L.cx(len, h, esp, ox + mid, y, oz + p.pos, cor, canal); else L.cx(esp, h, len, ox + p.pos, y, oz + mid, cor, canal);
      };
      for (const p of calc.paredes) {
        const ext = p.a < 0 || p.b < 0;
        const lado: Lado | null = !ext ? null : p.eixo === 'x' ? (p.a < 0 ? 'N' : 'S') : (p.a < 0 ? 'O' : 'L');
        const portas = [...p.portas].sort((x, y) => x - y);
        const trechos: [number, number][] = [];
        let ini = p.de;
        for (const i of portas) { if (i > ini) trechos.push([ini, i]); ini = i + 1; }
        if (ini < p.ate) trechos.push([ini, p.ate]);
        const cA = corParede(p.a), cB = corParede(p.b);
        const L = ext ? LExt : LInt;
        for (const [s, e] of trechos) {
          const s2 = s === p.de ? s - T / 2 : s, e2 = e === p.ate ? e + T / 2 : e;
          const len = e2 - s2, mid = (s2 + e2) / 2;
          fatia(L, p, mid, len, 0, HB, cA, cB);
          peca(L, p, mid, len, HB, 0.025, T + 0.02, 0x2d313a);             // "corte" escuro no topo
          if (ext && ia === 0) peca(LExt, p, mid, len, -0.3, 0.3, T + 0.06, 0x9c978e);   // rodapé de pedra da fundação
          if (lado) {
            const LA = LAlto[lado];
            fatia(LA, p, mid, len, 0, HT - HB, cA, cB);
            // janelas
            const util = e - s;
            if (util >= 2) {
              const n = Math.max(1, Math.floor(util / 2.6));
              for (let k = 0; k < n; k++) {
                const jm = s + (util * (k + 0.5)) / n, jw = Math.min(1.4, util / n - 0.9);
                peca(LA, p, jm, jw, 0.12, 1.1, T + 0.05, 0x9fd0e6, 'j');
                peca(LA, p, jm, jw + 0.12, 0.06, 0.06, T + 0.09, 0xf5f5f2); peca(LA, p, jm, jw + 0.12, 1.22, 0.06, T + 0.09, 0xf5f5f2);
                peca(LA, p, jm - jw / 2 - 0.03, 0.06, 0.06, 1.22, T + 0.09, 0xf5f5f2); peca(LA, p, jm + jw / 2 + 0.03, 0.06, 0.06, 1.22, T + 0.09, 0xf5f5f2);
                peca(LA, p, jm, 0.04, 0.12, 1.1, T + 0.07, 0xf5f5f2);
              }
            }
          }
        }
        for (const i of portas) {
          const mid = i + 0.5;
          if (lado) fatia(LAlto[lado], p, mid, 1, 2.1 - HB, HT - 2.1, cA, cB);
          peca(L, p, mid, 1, 0, 0.012, T + 0.04, 0x6b5138);                  // soleira
          // batentes e folha da porta aberta
          peca(L, p, i + 0.03, 0.06, 0, 2.1, T + 0.04, ext ? 0x3a2f28 : 0xf2efe8); peca(L, p, i + 0.97, 0.06, 0, 2.1, T + 0.04, ext ? 0x3a2f28 : 0xf2efe8);
          peca(L, p, mid, 1, 2.04, 0.06, T + 0.04, ext ? 0x3a2f28 : 0xf2efe8);
          const dentro = p.a < 0 ? 1 : p.b < 0 ? -1 : 1;                      // para que lado a folha abre
          const corFolha = ext ? mistura(corOrg, 0x2a2420, 0.55) : 0xb08a5e;
          const ang = 1.35;
          if (p.eixo === 'x') { const hx = ox + i + 0.07, hz = oz + p.pos + dentro * 0.05; L.cx(0.86, 2.0, 0.045, hx + Math.cos(ang) * 0.43, 0.02, hz + dentro * Math.sin(ang) * 0.43, corFolha, 'f', -dentro * ang); L.esf(0.035, hx + Math.cos(ang) * 0.78 + 0.05, 1.0, hz + dentro * Math.sin(ang) * 0.78, 0xc9d0d8, 'l'); }
          else { const hz = oz + i + 0.07, hx = ox + p.pos + dentro * 0.05; L.cx(0.045, 2.0, 0.86, hx + dentro * Math.sin(ang) * 0.43, 0.02, hz + Math.cos(ang) * 0.43, corFolha, 'f', dentro * ang); L.esf(0.035, hx + dentro * Math.sin(ang) * 0.78, 1.0, hz + Math.cos(ang) * 0.78 + 0.05, 0xc9d0d8, 'l'); }
        }
      }
      // faixa na cor do time na fachada do prédio
      if (predio) for (const p of calc.paredes) { if (p.a >= 0 && p.b >= 0) continue; const lado: Lado = p.eixo === 'x' ? (p.a < 0 ? 'N' : 'S') : (p.a < 0 ? 'O' : 'L'); peca(LAlto[lado], p, (p.de + p.ate) / 2, p.ate - p.de + T, HT - HB - 0.02, 0.32, T + 0.1, ia % 2 ? corOrg : 0x2a2f3a); }

      for (const m of LExt.malhas(mats)) g.add(m);
      for (const m of LLaje.malhas(mats)) laje.add(m);
      for (const l of LADOS) for (const m of LAlto[l].malhas(mats)) { m.castShadow = false; altos[l].add(m); }
      lotesInt.push(LInt);
      andares.push({ grupo: g, interior, laje, altos, infos, pessoas: [], andantes: [], luzes });
      grupo.add(g);
    });

    // 2) móveis e moradores, na ordem: treino, outros cômodos, sala, corredores, quartos
    tarefas.sort((a, b) => a.prio - b.prio || a.andar - b.andar || a.c.idx - b.c.idx);
    for (const t of tarefas) {
      const { c } = t, b = lotesInt[t.andar], A = andares[t.andar];
      const giro = giroDoLado(c.lado), cos = Math.cos(giro), sin = Math.sin(giro);
      const ns = c.lado === 'N' || c.lado === 'S';
      const W = ns ? c.ret.w : c.ret.d, D = ns ? c.ret.d : c.ret.w;
      const principal = c.portas.find(p => !p.externa) ?? c.portas[0];
      const ordenadas = principal ? [principal, ...c.portas.filter(p => p !== principal)] : [];
      const portas = ordenadas.map(p => { const dx = p.x - c.cx, dz = p.z - c.cz; return { x: dx * cos - dz * sin, z: dx * sin + dz * cos }; });
      const rnd = mulberry(1000 + t.andar * 97 + c.idx * 13 + spec.nivel);
      b.empilha(c.cx, 0, c.cz, giro);
      const amb: Amb = {
        b, W, D, nivel: t.nivel, portas, spec, pega, dorme, rnd,
        livre: (x, z, r = 0.9) => portas.every(p => Math.hypot(p.x - x, p.z - z) > r),
        anda: pts => {
          if (nAndantes >= 6) return;
          const p = pega(); if (!p) return;
          const mundo = pts.map(([x, z]) => { const q = b.ponto(x, 0, z); return [q[0], q[2]] as [number, number]; });
          const an = criaAndante(p, mundo, mats, rnd());
          const sombra = new THREE.Mesh(geoSombra, matSombra); sombra.rotation.x = -Math.PI / 2; sombra.position.y = 0.02; an.grupo.add(sombra);
          A.andantes.push(an); A.interior.add(an.grupo); nAndantes++;
        },
      };
      if (t.obra === 'nova') obraNova(amb);
      else { mobilia(t.tipo, amb, t.camas); if (t.obra === 'reforma') obraReforma(amb); }
      b.desempilha();
    }
    lotesInt.forEach((L, i) => { andares[i].pessoas = L.pessoas; for (const m of L.malhas(mats)) andares[i].interior.add(m); });

    // 3) terreno
    const terreno = criaTerreno(spec.nivel, def, pisos, mats, matPiso, corOrg, mulberry(77 + spec.nivel));
    grupo.add(terreno.grupo);

    // 4) telhado / cobertura (aparece no modo "Fachada")
    const telhado = new THREE.Group();
    telhado.position.y = def.andares.length * ALT;
    const LT = new Lote();
    if (def.telhado === 'aguas') {
      const pos: number[] = [];
      const tri = (a: number[], b: number[], c: number[]) => pos.push(...a, ...b, ...c);
      for (const bl of def.blocos ?? []) {
        const o = 0.5, x0 = ox + bl.x - o, x1 = ox + bl.x + bl.w + o, z0 = oz + bl.z - o, z1 = oz + bl.z + bl.d + o;
        const h = Math.min(bl.w, bl.d) * 0.26 + 0.4;
        if (bl.w >= bl.d) {
          const zm = (z0 + z1) / 2, A = [x0, 0, z0], B = [x1, 0, z0], C = [x1, 0, z1], D = [x0, 0, z1], R0 = [x0 + o * 0.6, h, zm], R1 = [x1 - o * 0.6, h, zm];
          tri(A, R0, R1); tri(A, R1, B); tri(D, R1, R0); tri(D, C, R1); tri(A, D, R0); tri(B, R1, C);
        } else {
          const xm = (x0 + x1) / 2, A = [x0, 0, z0], B = [x1, 0, z0], C = [x1, 0, z1], D = [x0, 0, z1], R0 = [xm, h, z0 + o * 0.6], R1 = [xm, h, z1 - o * 0.6];
          tri(A, R1, R0); tri(A, D, R1); tri(B, R0, R1); tri(B, R1, C); tri(A, R0, B); tri(D, C, R1);
        }
        LT.cx(bl.w + 2 * o, 0.12, bl.d + 2 * o, ox + bl.x + bl.w / 2, -0.08, oz + bl.z + bl.d / 2, 0xe9e4da);    // beiral
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, matTelhado); m.castShadow = true; m.receiveShadow = true;
      matTelhado.color.setHex(COR_TELHADO[spec.nivel]);
      telhado.add(m);
      LT.cx(0.7, 1.6, 0.7, ox + def.w * 0.25, 0.3, oz + def.d * 0.35, 0x8a5a48); LT.cx(0.85, 0.12, 0.85, ox + def.w * 0.25, 1.9, oz + def.d * 0.35, 0x5a4a44);   // chaminé
    } else {
      // cobertura plana do prédio: mureta, ar-condicionado, caixa d'água, heliponto e placa
      const w = def.w, d = def.d;
      for (const s of [-1, 1]) { LT.cx(w + 0.3, 0.7, 0.2, 0, 0, s * (d / 2), 0x6f7b8c); LT.cx(0.2, 0.7, d + 0.3, s * (w / 2), 0, 0, 0x6f7b8c); }
      LT.cx(w + 0.4, 0.5, 0.26, 0, 0.2, d / 2, corOrg);
      for (let i = 0; i < 4; i++) { LT.cx(1.6, 0.9, 1.1, -w / 2 + 2 + i * 2.2, 0, -d / 2 + 1.6, 0xb9bec6, 'l'); LT.cil(0.4, 0.06, -w / 2 + 2 + i * 2.2, 0.9, -d / 2 + 1.6, 0x30333a, 'f', 0.4, 12); }
      LT.cil(1.3, 2.2, w / 2 - 2.4, 0, -d / 2 + 2.4, 0xd9dde3, 'l', 1.3, 16); LT.cil(1.35, 0.12, w / 2 - 2.4, 2.2, -d / 2 + 2.4, 0x8d939b, 'f', 0.2, 16);
      LT.cil(3.4, 0.03, -1, 0, 1.4, 0x3a3f48, 'f', 3.4, 32); LT.cil(3.1, 0.035, -1, 0, 1.4, 0xf2c037, 'f', 3.1, 32); LT.cil(2.9, 0.04, -1, 0, 1.4, 0x3a3f48, 'f', 2.9, 32);
      LT.cx(0.4, 0.045, 2.6, -2, 0, 1.4, 0xffffff); LT.cx(0.4, 0.045, 2.6, 0, 0, 1.4, 0xffffff); LT.cx(1.8, 0.045, 0.4, -1, 0, 1.4, 0xffffff);
      LT.cx(3, 2.6, 3, w / 2 - 2.2, 0, d / 2 - 3.5, 0x7a8698);
      texPlaca?.dispose();
      texPlaca = criaPlaca(spec.sigla, spec.corOrg);
      const mp = new THREE.MeshBasicMaterial({ map: texPlaca, toneMapped: false }); extras.push(mp);
      const placa = new THREE.Mesh(new THREE.PlaneGeometry(7, 2.2), mp); placa.position.set(0, -1.5, d / 2 + 0.16);
      telhado.add(placa);
    }
    for (const m of LT.malhas(mats)) telhado.add(m);
    grupo.add(telhado);

    return { grupo, andares, telhado, agua: terreno.agua, raio: Math.hypot(def.w, def.d) / 2 + 1, w: def.w, d: def.d, nivel: spec.nivel };
  }
  const geoSombra = new THREE.CircleGeometry(0.32, 16);

  // ---------- estado ----------
  let casa: Casa;
  let andarAtual = 0, modoNoite = false, mostraRotulos = true;
  let alvoY = 0, distBase = 0;
  const rotulosEl: { el: HTMLElement; x: number; y: number; z: number }[] = [];
  const fachada = () => andarAtual >= casa.andares.length;

  function descarta(obj: THREE.Object3D) {
    obj.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && m.geometry !== geoSombra && m.geometry !== destaque.geometry) m.geometry.dispose(); });
    obj.removeFromParent();
  }

  function aplicaAndar() {
    const f = fachada();
    casa.andares.forEach((A, i) => {
      A.grupo.visible = f || i <= andarAtual;
      const aberto = !f && i === andarAtual;
      A.interior.visible = aberto;
      A.laje.visible = !aberto;
      if (!aberto) for (const l of LADOS) { A.altos[l].scale.y = 1; A.altos[l].visible = true; }
    });
    casa.telhado.visible = f;
    alvoY = f ? (casa.andares.length * ALT) / 2 : andarAtual * ALT + 0.4;
    // luzes internas: nos cômodos principais do andar aberto
    const A = casa.andares[Math.min(andarAtual, casa.andares.length - 1)];
    pontos.forEach((p, i) => {
      const l = A.luzes[i];
      if (!l || f) { p.visible = false; return; }
      p.visible = true; p.color.setHex(l.cor); p.position.set(l.x, Math.min(andarAtual, casa.andares.length - 1) * ALT + 2.3, l.z);
    });
    // rótulos
    elRot.textContent = ''; rotulosEl.length = 0;
    if (!f) for (const info of A.infos) {
      if (!info.rotulo) continue;
      const el = document.createElement('span');
      el.className = 'c3-rot' + (info.obra ? ' obra' : '');
      el.style.setProperty('--c', info.cor);
      el.textContent = info.obra ? `${info.titulo} · em obra` : info.titulo;
      elRot.appendChild(el);
      rotulosEl.push({ el, x: (info.x0 + info.x1) / 2, y: andarAtual * ALT + 1.9, z: (info.z0 + info.z1) / 2 });
    }
    destaque.visible = false; elDica.classList.remove('on');
    aplicaLuz();
    // na fachada de um prédio, afasta a câmera para caber a altura toda
    const min = f ? distBase * (1 + 0.14 * (casa.andares.length - 1)) : 0;
    const off = camera.position.clone().sub(controls.target), d = off.length();
    if (d < min) camera.position.copy(controls.target).add(off.multiplyScalar(min / d));
  }

  function aplicaLuz() {
    const n = modoNoite;
    hemi.intensity = n ? 0.34 : 1.0; hemi.color.setHex(n ? 0x6f86c4 : 0xdcecff); hemi.groundColor.setHex(n ? 0x1a1f2e : 0x8a7a66);
    sol.intensity = n ? 0.8 : 3.0; sol.color.setHex(n ? 0x9db4ff : 0xfff1dc);
    contra.intensity = n ? 0.12 : 0.55;
    for (const p of pontos) p.intensity = n ? 26 : 5;
    (mats.j as THREE.MeshStandardMaterial).emissiveIntensity = n ? 1.3 : 0;
    renderer.toneMappingExposure = n ? 1.15 : 1.05;
    host.classList.toggle('noite', n);
  }

  function enquadra() {
    const R = casa.raio;
    const aspecto = Math.max(0.4, host.clientWidth / Math.max(1, host.clientHeight));
    const fovV = (camera.fov * Math.PI) / 180, fovH = 2 * Math.atan(Math.tan(fovV / 2) * aspecto);
    const dist = (R / Math.sin(Math.min(fovV, fovH) / 2)) * 0.72;
    distBase = dist;
    const az = 0.62, pol = 0.92;
    controls.target.set(0, alvoY, casa.d * 0.05);
    camera.position.set(Math.sin(pol) * Math.sin(az) * dist, alvoY + Math.cos(pol) * dist, casa.d * 0.05 + Math.sin(pol) * Math.cos(az) * dist);
    controls.minDistance = Math.max(5, dist * 0.16); controls.maxDistance = dist * 1.7;
    // sombra do sol cobrindo o terreno
    const S = R + 16;
    sol.position.set(-S * 0.55, S * 1.05, S * 0.5); sol.target.position.set(0, 0, 0);
    contra.position.set(S, S * 0.6, -S * 0.4);
    const sc = sol.shadow.camera; sc.left = -S; sc.right = S; sc.top = S; sc.bottom = -S; sc.near = 1; sc.far = S * 4; sc.updateProjectionMatrix();
    controls.update();
  }

  let specAtual = spec0;
  function instala(spec: CasaSpec, manterCamera: boolean) {
    specAtual = spec;
    const antigo = casa as Casa | undefined;
    if (antigo) descarta(antigo.grupo);
    casa = monta(spec);
    scene.add(casa.grupo);
    const mesmo = !!antigo && antigo.nivel === casa.nivel;
    andarAtual = mesmo ? Math.min(andarAtual, casa.andares.length) : PLANTAS[spec.nivel].padrao;
    aplicaAndar();
    if (!(manterCamera && mesmo)) enquadra();
  }

  // ---------- interação ----------
  const raio = new THREE.Raycaster(), ndc = new THREE.Vector2(), plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  let arrastando = false, baixou: [number, number] | null = null;
  function aponta(ev: PointerEvent) {
    if (fachada() || arrastando) { destaque.visible = false; elDica.classList.remove('on'); return; }
    const r = canvas.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    raio.setFromCamera(ndc, camera);
    plano.constant = -(andarAtual * ALT);
    const A = casa.andares[andarAtual];
    const hx = ev.clientX - r.left, hy = ev.clientY - r.top;
    const quem = pessoaSob(A, hx, hy, r.width, r.height);
    if (quem) {
      destaque.visible = false;
      const G = specAtual.jogos[quem.jogo];
      const papel = quem.base ? 'Academy' : quem.titular ? 'Titular' : 'Reserva';
      mostraDica(quem.nick || 'Jogador', [G?.curto, papel].filter(Boolean).join(' · '), quem.cor, hx, hy, r.width);
      canvas.style.cursor = 'pointer';
      return;
    }
    const info = raio.ray.intersectPlane(plano, hit) ? A.infos.find(i => hit.x >= i.x0 && hit.x <= i.x1 && hit.z >= i.z0 && hit.z <= i.z1) : undefined;
    if (!info) { destaque.visible = false; elDica.classList.remove('on'); canvas.style.cursor = 'grab'; return; }
    destaque.visible = true;
    destaque.position.set((info.x0 + info.x1) / 2, andarAtual * ALT + 0.03, (info.z0 + info.z1) / 2);
    destaque.scale.set(info.x1 - info.x0 - 0.1, 1, info.z1 - info.z0 - 0.1);
    matDestaque.color.set(info.cor);
    mostraDica(info.titulo, info.sub, info.cor, hx, hy, r.width);
    canvas.style.cursor = 'pointer';
  }
  function mostraDica(titulo: string, sub: string, cor: string, hx: number, hy: number, w: number) {
    elDica.innerHTML = '';
    const b = document.createElement('b'); b.textContent = titulo; elDica.appendChild(b);
    if (sub) { const s = document.createElement('small'); s.textContent = sub; elDica.appendChild(s); }
    elDica.style.setProperty('--c', cor);
    elDica.style.transform = `translate(${Math.min(hx + 16, w - elDica.offsetWidth - 8)}px, ${Math.max(8, hy - 54)}px)`;
    elDica.classList.add('on');
  }
  /** boneco mais perto do mouse (na tela), até ~28 px da cabeça/tronco */
  const vp = new THREE.Vector3();
  function pessoaSob(A: AndarObj, hx: number, hy: number, w: number, h: number) {
    let melhor: CasaSpec['pessoas'][number] | null = null, dMin = 28;
    const testa = (p: CasaSpec['pessoas'][number]) => {
      vp.project(camera);
      if (vp.z > 1) return;
      const d = Math.hypot(((vp.x + 1) / 2) * w - hx, ((1 - vp.y) / 2) * h - hy);
      if (d < dMin) { dMin = d; melhor = p; }
    };
    for (const q of A.pessoas) { vp.set(q.pos[0], q.pos[1], q.pos[2]); A.grupo.localToWorld(vp); testa(q.p); }
    for (const an of A.andantes) { vp.set(0, 1.3, 0); an.grupo.localToWorld(vp); testa(an.p); }
    return melhor as CasaSpec['pessoas'][number] | null;
  }
  const aoMover = (ev: PointerEvent) => { if (baixou && Math.hypot(ev.clientX - baixou[0], ev.clientY - baixou[1]) > 5) arrastando = true; aponta(ev); };
  const aoBaixar = (ev: PointerEvent) => { baixou = [ev.clientX, ev.clientY]; arrastando = false; };
  const aoSoltar = (ev: PointerEvent) => { const era = arrastando; baixou = null; arrastando = false; if (!era) aponta(ev); };
  const aoSair = () => { destaque.visible = false; elDica.classList.remove('on'); baixou = null; arrastando = false; };
  canvas.addEventListener('pointermove', aoMover);
  canvas.addEventListener('pointerdown', aoBaixar);
  canvas.addEventListener('pointerup', aoSoltar);
  canvas.addEventListener('pointerleave', aoSair);
  const aoPerder = (e: Event) => { e.preventDefault(); aoFalhar(); };
  canvas.addEventListener('webglcontextlost', aoPerder);

  // mantém o alvo da câmera dentro do terreno
  controls.addEventListener('change', () => {
    const t = controls.target, mx = casa.w / 2 + 6, mz = casa.d / 2 + 8;
    const cx = Math.max(-mx, Math.min(mx, t.x)), cz = Math.max(-mz, Math.min(mz, t.z));
    if (cx !== t.x || cz !== t.z) { camera.position.x += cx - t.x; camera.position.z += cz - t.z; t.x = cx; t.z = cz; }
  });

  // ---------- tamanho e laço de desenho ----------
  const ajusta = () => {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(ajusta); ro.observe(host);
  let visivel = true;
  const io = new IntersectionObserver(es => { visivel = es[0]?.isIntersecting ?? true; }); io.observe(host);

  const relogio = new THREE.Timer();
  const v3 = new THREE.Vector3();
  let quadro = 0, vivo = true, t = 0;
  const laco = () => {
    if (!vivo) return;
    quadro = requestAnimationFrame(laco);
    relogio.update();
    const dt = Math.min(0.05, relogio.getDelta());
    if (!visivel || document.hidden) return;
    t += dt;
    // sobe/desce a câmera suavemente ao trocar de andar
    const dy = (alvoY - controls.target.y) * Math.min(1, dt * 6);
    if (Math.abs(dy) > 0.0005) { controls.target.y += dy; camera.position.y += dy; }
    controls.update();
    // paredes de fora: altas do lado de lá da câmera, cortadas do lado de cá
    if (!fachada()) {
      const A = casa.andares[andarAtual];
      const dx = camera.position.x - controls.target.x, dz = camera.position.z - controls.target.z, n = Math.hypot(dx, dz) || 1;
      const alto: Record<Lado, boolean> = { N: dz / n > 0.2, S: dz / n < -0.2, L: dx / n < -0.2, O: dx / n > 0.2 };
      for (const l of LADOS) {
        const g = A.altos[l], alvo = alto[l] ? 1 : 0;
        const s = g.scale.y + (alvo - g.scale.y) * Math.min(1, dt * 9);
        g.scale.y = Math.max(0.001, s); g.visible = s > 0.02;
      }
      for (const an of A.andantes) an.passo(t, dt);
    }
    if (casa.agua) { casa.agua.offset.x = t * 0.012; casa.agua.offset.y = Math.sin(t * 0.3) * 0.02; }
    renderer.render(scene, camera);
    // rótulos acompanham os cômodos
    if (mostraRotulos && rotulosEl.length) {
      const w = host.clientWidth, h = host.clientHeight;
      for (const r of rotulosEl) {
        v3.set(r.x, r.y, r.z).project(camera);
        const fora = v3.z > 1 || Math.abs(v3.x) > 1.05 || Math.abs(v3.y) > 1.05;
        r.el.style.display = fora ? 'none' : '';
        if (!fora) r.el.style.transform = `translate(-50%,-50%) translate(${((v3.x + 1) / 2) * w}px, ${((1 - v3.y) / 2) * h}px)`;
      }
    }
  };

  instala(spec0, false);
  ajusta();
  enquadra();
  quadro = requestAnimationFrame(laco);

  return {
    get andares() { return PLANTAS[casa.nivel].andares.map(a => a.nome); },
    andarAtual: () => andarAtual,
    andar(i) { andarAtual = Math.max(0, Math.min(casa.andares.length, i)); aplicaAndar(); },
    noite(b) { modoNoite = b; aplicaLuz(); },
    rotulos(b) { mostraRotulos = b; elRot.style.display = b ? '' : 'none'; },
    atualiza(spec) { instala(spec, true); },
    destroi() {
      vivo = false;
      cancelAnimationFrame(quadro);
      ro.disconnect(); io.disconnect();
      canvas.removeEventListener('pointermove', aoMover); canvas.removeEventListener('pointerdown', aoBaixar);
      canvas.removeEventListener('pointerup', aoSoltar); canvas.removeEventListener('pointerleave', aoSair);
      canvas.removeEventListener('webglcontextlost', aoPerder);
      controls.dispose();
      descarta(casa.grupo);
      destaque.geometry.dispose(); geoSombra.dispose();
      for (const m of Object.values(mats)) m.dispose();
      for (const m of matsPiso.values()) m.dispose();
      for (const m of extras) m.dispose();
      matTelhado.dispose(); matDestaque.dispose(); matSombra.dispose();
      for (const p of Object.values(pisos)) p.mapa.dispose();
      texPlaca?.dispose();
      sol.shadow.map?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove(); elRot.remove(); elDica.remove();
    },
  };
}
