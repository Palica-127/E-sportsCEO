// Resumo do que a casa 3D precisa saber do jogo. Só lê o estado; não muda nada.
import { academyDe } from '../../engine/academy';
import { GAMES } from '../../engine/games';
import { COMODOS, ORDEM_COMODOS, QUARTOS, SEDES } from '../../engine/sede';
import { fmtData } from '../../engine/sim';
import { NOME_COMODO } from '../../engine/staff';
import type { ComodoId, State } from '../../engine/types';

export type TipoComodo = Exclude<ComodoId, 'quartos'>;
export interface ComodoSpec { id: TipoComodo; nome: string; nivel: number; obra: boolean; ate?: string; cor: string }
export interface JogoSpec { id: string; curto: string; cor: string; kit: number; titulares: number }
export interface PessoaSpec { cor: string; jogo: number; titular: boolean; semente: number; nick: string; base?: boolean }
export interface CasaSpec {
  nivel: number;
  nome: string;
  vagas: number;
  camas: number;
  comodos: ComodoSpec[];
  jogos: JogoSpec[];
  pessoas: PessoaSpec[];
  corOrg: string;
  sigla: string;
}

function semente(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function montaSpec(s: State): CasaSpec {
  const nivel = Math.max(0, Math.min(SEDES.length - 1, s.sede.nivel));
  const comodos: ComodoSpec[] = [];
  for (const id of ORDEM_COMODOS) {
    const c = s.sede.comodos[id];
    if (!c) continue;
    const obra = !!(c.obraAte && c.obraAte > s.dia);
    comodos.push({ id, nome: NOME_COMODO[id], nivel: c.nivel, obra, ate: obra ? fmtData(c.obraAte!, false) : undefined, cor: COMODOS[id].cor });
  }
  const jogos: JogoSpec[] = [];
  const pessoas: PessoaSpec[] = [];
  s.jogos.forEach((g, j) => {
    const G = GAMES[g];
    const t = s.teams[s.orgTeams[g]!];
    jogos.push({ id: g, curto: G.curto, cor: G.cor, kit: Math.max(0, Math.min(3, s.kits[g]?.nivel ?? 0)), titulares: Math.min(G.roles.length, t?.elenco.length ?? 0) });
    const poe = (ids: string[], cor: string, nTit: number, base = false) => ids.forEach((pid, i) => {
      const p = s.players[pid];
      pessoas.push({ cor, jogo: j, titular: i < nTit, semente: semente(pid), nick: p?.nick ?? '', ...(base ? { base } : {}) });
    });
    if (t) poe(t.elenco, t.cor || s.org.cor, G.roles.length);
    const a = academyDe(s, g);
    if (a) poe(a.elenco, a.cor || s.org.cor, 0, true);
  });
  return { nivel, nome: SEDES[nivel].nome, vagas: SEDES[nivel].vagas, camas: QUARTOS[nivel], comodos, jogos, pessoas, corOrg: s.org.cor, sigla: s.org.sigla };
}
