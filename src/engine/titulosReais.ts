// Títulos dos jogadores: história REAL (src/data/titulos_jogadores.json, gerado por tools/buscar_titulos.py)
// + o que o jogador ganhou na carreira do save (p.hist "🏆 Campeão do ..." e p.premios).
import TJ from '../data/titulos_jogadores.json';
import LOLX from '../data/lolx.json';
import { GameId } from './games';
import { histJogo, tipoDoKind } from './historiaReal';
import type { Player, State, Team } from './types';

export interface TituloJog { ano: number; tp: string; nome: string; time: string; save: boolean }
export interface PremioJog { ano: number; nome: string; save: boolean }

const norm = (x: string) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const DADOS = TJ as unknown as Record<string, Record<string, { n: string; t: [number, string, string, string][] }>>;

/** títulos reais de um nick (vazio para nicks fictícios) */
export function titulosReais(g: GameId, nick: string): TituloJog[] {
  const x = DADOS[g]?.[norm(nick)];
  return x ? x.t.map(([ano, tp, nome, time]) => ({ ano, tp, nome, time, save: false })) : [];
}

/** quantos títulos na carreira inteira: vida real + jogo */
export const nReais = (p: Player) => (p.real ? titulosReais(p.game, p.nick).length : 0);
export const totalTitulos = (p: Player) => (p.titulos ?? 0) + nReais(p);

/** títulos do jogador: reais + os do save (só jogadores reais têm os reais) */
export function titulosDoJogador(s: State, p: Player): TituloJog[] {
  const out = p.real ? titulosReais(p.game, p.nick) : [];
  for (const h of p.hist ?? []) {
    const m = /^🏆 Campeão do (.+) pela (.+)$/.exec(h.t);
    if (!m) continue;
    const ano = 2027 + Math.floor(h.d / 364); // o ano vem do dia do registro: em saves antigos o nome do split se repete todo ano
    const reg = s.hist.find(x => x.game === p.game && x.nome === m[1] && x.ano === ano) ?? s.hist.find(x => x.game === p.game && x.nome === m[1]);
    out.push({ ano, tp: reg ? tipoDoKind(p.game, reg.kind) : 'Liga', nome: m[1], time: m[2], save: true });
  }
  return out.sort((a, b) => a.ano - b.ano || a.nome.localeCompare(b.nome));
}

/** prêmios individuais: MVPs reais (BrasLOL no LoL; MVP de torneio na história real dos outros) + prêmios do save */
export function premiosDoJogador(p: Player): PremioJog[] {
  const out: PremioJog[] = [];
  if (p.real) {
    if (p.game === 'lol') {
      const hon = (LOLX as any).hon as Record<string, { mv?: [number, string][] }>;
      const k = Object.keys(hon).find(n => norm(n) === norm(p.nick));
      for (const [ano, nome] of (k ? hon[k].mv : undefined) ?? []) out.push({ ano, nome, save: false });
    } else {
      for (const t of histJogo(p.game)?.torneios ?? []) if (t.mvp?.[0] && norm(t.mvp[0]) === norm(p.nick)) out.push({ ano: t.a, nome: `MVP · ${t.n}`, save: false });
    }
  }
  for (const x of p.premios ?? []) out.push({ ano: x.ano, nome: x.t, save: true });
  return out.sort((a, b) => a.ano - b.ano);
}

/** ordem e rótulos das prateleiras do jogo (mesmo vocabulário da ficha do time) */
export function tiposDoJogo(g: GameId): { tp: string; nome: string }[] {
  const h = histJogo(g);
  const base = h ? Object.entries(h.tipos).map(([tp, nome]) => ({ tp, nome })) : [];
  const extra = g === 'lol' ? [{ tp: 'First Stand', nome: 'First Stand' }, { tp: 'EWC', nome: 'Esports World Cup' }, { tp: 'Torneio', nome: 'Outros torneios' }] : [];
  const lst = [...base, ...extra.filter(e => !base.some(b => b.tp === e.tp))];
  if (g === 'lol') { const i = lst.findIndex(x => x.tp === 'Liga'); if (i >= 0) lst.push(lst.splice(i, 1)[0]); lst.push(lst.splice(lst.findIndex(x => x.tp === 'Torneio'), 1)[0]); }
  return lst;
}
export const nomeTipo = (g: GameId, tp: string) => tiposDoJogo(g).find(x => x.tp === tp)?.nome ?? tp;
export const rotuloCurto = (g: GameId, tp: string) => {
  const n = nomeTipo(g, tp);
  return n.length > 16 ? tp : n;
};

/** imagem do troféu (public/trofeus) para um título */
export function trofeuDe(g: GameId, tp: string, nome = ''): string {
  if (tp === 'EWC') return '/trofeus/e.png';
  const h = histJogo(g);
  if (g === 'lol') {
    if (tp === 'Mundial') return '/trofeus/w.png';
    if (tp === 'MSI') return '/trofeus/m.png';
    if (tp === 'First Stand') return '/trofeus/f.png';
    if (tp === 'Liga') {
      const l = /CBLOL/.test(nome) ? 'CBLOL' : /LCK|Champions/.test(nome) ? 'LCK' : /LPL/.test(nome) ? 'LPL' : /LEC|EU LCS/.test(nome) ? 'LEC' : /\bLCS\b|NA LCS/.test(nome) ? 'LCS' : 'c';
      return `/trofeus/${l}.png`;
    }
    return '/trofeus/c.png';
  }
  if (h && tp === h.main) return `/trofeus/${g}-B.png`;
  const segundo = h ? Object.keys(h.tipos).find(x => x !== h.main && x !== 'EWC' && x !== 'Liga') : undefined;
  if (tp === segundo) return `/trofeus/${g}-A.png`;
  return `/trofeus/${g}-liga.png`;
}
export function trofeuPremio(nome: string): string {
  if (/Melhor do mundo|Mundial|Worlds/i.test(nome)) return '/trofeus/mvp-w.png';
  if (/MSI/.test(nome)) return '/trofeus/mvp-m.png';
  for (const l of ['CBLOL', 'LCK', 'LCS', 'LEC', 'LPL']) if (nome.includes(l)) return `/trofeus/mvp-${l}.png`;
  return '/trofeus/mvp-c.png';
}

/** soma dos títulos (reais + save) dos jogadores do elenco atual do time */
export function titulosDoElenco(s: State, t: Team) {
  const porTipo: Record<string, number> = {};
  const jogadores: { pid: string; nick: string; total: number; tit: TituloJog[] }[] = [];
  for (const id of t.elenco) {
    const p = s.players[id]; if (!p) continue;
    const tit = titulosDoJogador(s, p);
    if (!tit.length) continue;
    for (const x of tit) porTipo[x.tp] = (porTipo[x.tp] ?? 0) + 1;
    jogadores.push({ pid: p.id, nick: p.nick, total: tit.length, tit });
  }
  jogadores.sort((a, b) => b.total - a.total);
  return { porTipo, jogadores, total: jogadores.reduce((a, x) => a + x.total, 0) };
}

/** passagens reais por times (LoL: Leaguepedia via BrasLOL) — [time, ano de entrada, ano de saída (0 = atual), nome anterior] */
export function passagensReais(p: Player): { time: string; de: number; ate: number; antes?: string }[] {
  if (!p.real || p.game !== 'lol') return [];
  const rc = (LOLX as any).rcar as Record<string, [string, number, number, string?][]>;
  const k = Object.keys(rc).find(n => norm(n) === norm(p.nick));
  return (k ? rc[k] : []).map(([time, de, ate, antes]) => ({ time, de, ate, antes }));
}
