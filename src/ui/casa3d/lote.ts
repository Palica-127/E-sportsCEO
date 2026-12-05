// Junta centenas de caixas/cilindros/esferas em poucas malhas (uma por tipo de material).
// É o que deixa a casa leve no celular: a cena inteira vira meia dúzia de "desenhos" na placa de vídeo.
import * as THREE from 'three';
import type { PessoaSpec } from './spec';

/** f = fosco, l = liso/brilhante, e = emissivo (telas e LEDs), v = vidro, j = janela (acende à noite) */
export type Canal = 'f' | 'l' | 'e' | 'v' | 'j';
const CANAIS: Canal[] = ['f', 'l', 'e', 'v', 'j'];

class Acum { pos: number[] = []; nor: number[] = []; cor: number[] = []; idx: number[] = []; n = 0; }

const GEO_CAIXA = new THREE.BoxGeometry(1, 1, 1);
const GEO_ESFERA = new THREE.SphereGeometry(1, 12, 8);
const GEO_CIL: Record<string, THREE.CylinderGeometry> = {};
const cilGeo = (seg: number, razao: number) => (GEO_CIL[seg + ':' + razao] ??= new THREE.CylinderGeometry(razao, 1, 1, seg));
const CORES: Record<number, THREE.Color> = {};
const corDe = (hex: number) => (CORES[hex] ??= new THREE.Color(hex));

const _m = new THREE.Matrix4(), _l = new THREE.Matrix4(), _n = new THREE.Matrix3();
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();

export type Materiais = Record<Canal, THREE.Material>;

export class Lote {
  private ac: Record<Canal, Acum> = { f: new Acum(), l: new Acum(), e: new Acum(), v: new Acum(), j: new Acum() };
  private pilha: THREE.Matrix4[] = [];
  m = new THREE.Matrix4();
  /** bonecos desenhados neste lote: ponto da cabeça + quem é (para a dica ao passar o mouse) */
  pessoas: { pos: [number, number, number]; p: PessoaSpec }[] = [];

  /** entra num sistema de coordenadas local (posição + giro em torno do eixo vertical) */
  empilha(x: number, y: number, z: number, ry = 0) {
    this.pilha.push(this.m.clone());
    this.m.multiply(_l.makeRotationY(ry).setPosition(x, y, z));
  }
  desempilha() { this.m = this.pilha.pop()!; }

  /** ponto local → ponto no sistema do lote */
  ponto(x: number, y: number, z: number): [number, number, number] {
    _v.set(x, y, z).applyMatrix4(this.m);
    return [_v.x, _v.y, _v.z];
  }

  geo(g: THREE.BufferGeometry, cor: number, canal: Canal, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0) {
    _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ'));
    _l.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
    _m.multiplyMatrices(this.m, _l);
    _n.getNormalMatrix(_m);
    const a = this.ac[canal], c = corDe(cor);
    const P = g.attributes.position, N = g.attributes.normal, I = g.index!;
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(_m); a.pos.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(N, i).applyMatrix3(_n).normalize(); a.nor.push(_v.x, _v.y, _v.z);
      a.cor.push(c.r, c.g, c.b);
    }
    for (let i = 0; i < I.count; i++) a.idx.push(I.getX(i) + a.n);
    a.n += P.count;
  }

  /** caixa: x,z = centro; y = base */
  cx(w: number, h: number, d: number, x: number, y: number, z: number, cor: number, canal: Canal = 'f', ry = 0, rx = 0, rz = 0) {
    this.geo(GEO_CAIXA, cor, canal, x, y + h / 2, z, w, h, d, rx, ry, rz);
  }
  /** cilindro em pé: y = base. r2 = raio do topo (cone se diferente) */
  cil(r: number, h: number, x: number, y: number, z: number, cor: number, canal: Canal = 'f', r2 = r, seg = 10) {
    this.geo(cilGeo(seg, Math.round((r2 / r) * 100) / 100), cor, canal, x, y + h / 2, z, r, h, r);
  }
  /** cilindro deitado (eixo ao longo de x se eixo='x', ou z) com centro em x,y,z */
  rolo(r: number, comp: number, x: number, y: number, z: number, cor: number, eixo: 'x' | 'z' = 'x', canal: Canal = 'f', seg = 10) {
    this.geo(cilGeo(seg, 1), cor, canal, x, y, z, r, comp, r, eixo === 'z' ? Math.PI / 2 : 0, 0, eixo === 'x' ? Math.PI / 2 : 0);
  }
  /** esfera (ou elipsoide) com centro em x,y,z */
  esf(r: number, x: number, y: number, z: number, cor: number, canal: Canal = 'f', sx = 1, sy = 1, sz = 1) {
    this.geo(GEO_ESFERA, cor, canal, x, y, z, r * sx, r * sy, r * sz);
  }

  /** transforma tudo que foi acumulado em malhas (uma por canal usado) */
  malhas(mats: Materiais, sombra = true): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    for (const c of CANAIS) {
      const a = this.ac[c];
      if (!a.n) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(a.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(a.nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(a.cor, 3));
      g.setIndex(a.idx);
      const mesh = new THREE.Mesh(g, mats[c]);
      const solido = c === 'f' || c === 'l';
      mesh.castShadow = sombra && solido;
      mesh.receiveShadow = solido;
      if (c === 'v') mesh.renderOrder = 2;
      out.push(mesh);
    }
    this.ac = { f: new Acum(), l: new Acum(), e: new Acum(), v: new Acum(), j: new Acum() };
    return out;
  }
}

/** mistura duas cores (0 = a, 1 = b) */
export function mistura(a: number, b: number, t: number): number {
  const ar = a >> 16 & 255, ag = a >> 8 & 255, ab = a & 255, br = b >> 16 & 255, bg = b >> 8 & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
}
export const hex = (s: string | undefined, padrao = 0x3d8bff): number => {
  if (!s) return padrao;
  let h = s.replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  return Number.isFinite(n) ? n : padrao;
};
