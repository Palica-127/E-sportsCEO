// Leitura e conferência de um save (do navegador ou de um arquivo). Sem tela e sem localStorage.
import { decompressFromUTF16 } from 'lz-string';
import type { State } from './engine/types';
import { jogarDia, passo, temJogoOrgHoje } from './engine/sim';
import { siglasUnicas } from './engine/world';
import type { HallEntry, Player } from './engine/types';

export type Leitura = { ok: State } | { erro: 'antigo' | 'danificado' };

const obj = (x: any) => !!x && typeof x === 'object' && !Array.isArray(x);
/** campos novos ou que faltam ganham o valor vazio, para o save antigo continuar abrindo */
function completa(s: any) {
  for (const k of ['inbox', 'patro', 'fin', 'hist', 'staffPool', 'alvos', 'negs', 'redes']) if (!Array.isArray(s[k])) s[k] = [];
  for (const k of ['peneira', 'staff', 'conhecido', 'kits', 'rosto', 'ranks', 'matches', 'torneios']) if (!obj(s[k])) s[k] = {};
  if (!obj(s.finSemana)) s.finSemana = { rec: {}, desp: {} };
  if (!obj(s.diretoria)) s.diretoria = { meta: 'Chegar aos playoffs', metaId: 'playoffs', confianca: 50 };
  if (!obj(s.sede)) s.sede = { nivel: 0, posse: 'aluguel', comodos: {} };
  // sem sistema de olheiro: olheiros contratados em saves antigos saem da folha
  for (const [id, x] of Object.entries(s.staff) as [string, { cargo: string }][]) if (x?.cargo === 'olheiro') delete s.staff[id];
  // nomes de técnico que vieram com código de página no lugar do espaço
  for (const x of [...Object.values(s.staff), ...s.staffPool] as { nome?: string }[]) if (x?.nome?.includes('&nbsp;')) x.nome = x.nome.replace(/&nbsp;/g, ' ');
  titulosSemSorteio(s);
  siglasUnicas(s);
}
/** Até 12/2026 os veteranos começavam com títulos sorteados. Quem está em atividade fica com os que ganhou no jogo, contados
 *  no histórico dele. Quem já se aposentou não tem mais histórico: a placa do Hall fica como está, e o ranking de Lendas usa
 *  só o que dá para comprovar (títulos pela org ou do último time dele, sem passar do total da placa). */
function titulosSemSorteio(s: any) {
  if (s.titulosLimpos) return;
  for (const p of Object.values(s.players) as Player[]) p.titulos = (p.hist ?? []).filter(h => h.t.startsWith('🏆 Campeão do ')).length;
  for (const h of (Array.isArray(s.hall) ? s.hall : []) as HallEntry[]) {
    const doTime = (s as State).hist.filter(x => x.game === h.game && x.campeao === h.ultimoTime && x.ano <= h.ano).length;
    h.certos = Math.min(h.titulos ?? 0, Math.max(h.titulosOrg ?? 0, doTime));
  }
  s.titulosLimpos = true;
}
function estrutura(s: any): boolean {
  return Number.isFinite(s.dia) && obj(s.org) && typeof s.org.nome === 'string' && Number.isFinite(s.org.caixa)
    && obj(s.players) && Object.keys(s.players).length > 0 && obj(s.teams) && obj(s.leagues) && Object.keys(s.leagues).length > 0
    && Array.isArray(s.jogos) && s.jogos.length > 0 && obj(s.orgTeams)
    && s.jogos.every((g: string) => obj(s.teams[s.orgTeams[g]]) && Array.isArray(s.teams[s.orgTeams[g]].elenco));
}

/** lê um texto de save (compactado ou JSON puro) */
export function lerCarreira(raw: string): Leitura {
  try {
    const s = JSON.parse(raw.trimStart().startsWith('{') ? raw : decompressFromUTF16(raw) ?? 'null');
    if (!obj(s)) return { erro: 'danificado' };
    if (s.v !== 3) return { erro: typeof s.v === 'number' && s.v < 3 ? 'antigo' : 'danificado' };
    if (!estrutura(s)) return { erro: 'danificado' };
    completa(s);
    return { ok: s };
  } catch { return { erro: 'danificado' }; }
}

/** confere um arquivo antes de importar: lê e joga alguns dias numa cópia, sem tocar na carreira atual */
export function confereCarreira(raw: string): Leitura {
  const r = lerCarreira(raw);
  if ('erro' in r) return r;
  try {
    const c: State = JSON.parse(JSON.stringify(r.ok));
    if (c.fase === 'jogo') for (let i = 0; i < 8; i++) { passo(c); if (temJogoOrgHoje(c)) jogarDia(c); }
    return r;
  } catch { return { erro: 'danificado' }; }
}
