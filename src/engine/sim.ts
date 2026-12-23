// Calendário dia a dia: abre os campeonatos de cada jogo nas datas do ano, joga as partidas e avança fases.
import { fecharAcademy } from './academy';
import { hypePartida, mudaHype } from './marca';
import { aposentadorias, premiosDoAno, registraTemporada } from './legado';
import { GAMES, GameId } from './games';
import { clamp, ri } from './rng';
import type { Match, State, Torneio } from './types';
import { simulaSerie } from './match';
import { avisoEscalacao, completaElenco, escalarAuto, salario, titulares } from './world';
import { confereMeta, aoFimTorneioOrg, aoClassificarOrg, tickOrg, msg } from './org';
import { contratosStaff } from './staff';
import { contratosFimDeAno, post } from './mercado';
import { FIM_TEMPORADA, Ganchos, LinhaRR, anoDe, avancaTorneio, calendario, criaAcesso, criaIntl, criaSplit, iniciaTorneio, inicioAno, tabelaRR } from './comp';

export { anoDe };
export const ANO0 = 2027;
export const DIAS_ANO = 364;

const DIA_MS = 86400000;
/** a temporada tem 52 semanas e sempre abre na primeira segunda-feira de janeiro (2027: dia 4) */
function abertura(ano: number): number { const j1 = Date.UTC(ano, 0, 1); return j1 + ((8 - new Date(j1).getUTCDay()) % 7) * DIA_MS; }
export function dataDe(dia: number): Date { return new Date(abertura(anoDe(dia)) + (((dia % DIAS_ANO) + DIAS_ANO) % DIAS_ANO) * DIA_MS); }
/** dia do jogo de uma data do calendário; null na semana de folga que alguns anos têm antes da abertura */
export function diaDaData(ano: number, mes: number, d: number): number | null {
  const t = Date.UTC(ano, mes, d);
  const a = t >= abertura(ano) ? ano : ano - 1, n = Math.round((t - abertura(a)) / DIA_MS);
  return n < DIAS_ANO ? (a - ANO0) * DIAS_ANO + n : null;
}
export function diaDoAno(dia: number): number { return dia % DIAS_ANO; }
export function inicioAnoDia(dia: number): number { return dia - (dia % DIAS_ANO); }
export function diaSemana(dia: number): number { return dia % 7; }
const SEM = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export function fmtData(dia: number, comSemana = true): string {
  const d = dataDe(dia);
  return `${comSemana ? SEM[diaSemana(dia)] + ', ' : ''}${d.getUTCDate()} ${MES[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
export const nomeMes = (m: number) => MES[m];

/** time principal da org (a Academy fica de fora: joga sozinha, sem tela de partida) */
export function isOrg(s: State, teamId: string): boolean { const t = s.teams[teamId]; return !!t?.org && !t.acad; }

// ---------- índices em memória (não vão para o save) ----------
interface Idx { dia: Map<number, Match[]>; tor: Map<string, Match[]> }
const cache = new WeakMap<State, Idx>();
function idx(s: State): Idx {
  let c = cache.get(s);
  if (!c) { c = { dia: new Map(), tor: new Map() }; for (const m of Object.values(s.matches)) indexa(c, m); cache.set(s, c); }
  return c;
}
function indexa(c: Idx, m: Match) {
  (c.dia.get(m.dia) ?? c.dia.set(m.dia, []).get(m.dia)!).push(m);
  (c.tor.get(m.tor) ?? c.tor.set(m.tor, []).get(m.tor)!).push(m);
}
export function jogosDoDia(s: State, dia: number): Match[] { return idx(s).dia.get(dia) ?? []; }
export function jogosDoTorneio(s: State, torId: string): Match[] { return idx(s).tor.get(torId) ?? []; }

function ganchos(s: State): Ganchos {
  return {
    onAdd: m => indexa(idx(s), m),
    byId: id => s.matches[id],
    doTorneio: id => jogosDoTorneio(s, id),
    fimTorneio: tor => fimTorneio(s, tor),
  };
}

/** torneio em andamento (ou o último) de uma liga */
export function torneioDaLiga(s: State, leagueId: string): Torneio | undefined {
  const ts = Object.values(s.torneios).filter(t => t.league === leagueId && (t.kind === 'split' || t.kind === 'd2'));
  return ts.sort((a, b) => b.ano - a.ano || (b.split ?? 0) - (a.split ?? 0))[0];
}
export function tabelaTorneio(s: State, tor: Torneio): LinhaRR[] {
  return tabelaRR(s, tor, tor.stages[0], jogosDoTorneio(s, tor.id));
}
export function ligaDoTime(s: State, teamId: string) {
  return Object.values(s.leagues).find(l => l.teams.includes(teamId))!;
}

// ---------- abertura de campeonatos pelo calendário ----------
function abreEventos(s: State) {
  const ano = anoDe(s.dia), dy = diaDoAno(s.dia);
  const h = ganchos(s);
  for (const g of s.jogos) {
    for (const ev of calendario(g)) {
      if (ev.d !== dy) continue;
      if (ev.kind === 'split') {
        for (const L of Object.values(s.leagues).filter(l => l.game === g)) {
          const tor = criaSplit(s, g, L.id, ev.split!, s.dia, ev.W!);
          iniciaTorneio(s, tor, h);
        }
        continue;
      }
      const tor = criaIntl(s, g, ev.kind, ano);
      if (!tor) continue;
      iniciaTorneio(s, tor, h);
      const org = s.orgTeams[g];
      if (org && tor.teams.includes(org)) aoClassificarOrg(s, tor);
      noticia(s, `${GAMES[g].curto}: começa o ${tor.nome} com ${tor.teams.length} times.`);
    }
  }
}

function fimTorneio(s: State, tor: Torneio) {
  const g = tor.game;
  const campeao = s.teams[tor.campeao!], vice = s.teams[tor.vice!];
  if (tor.kind !== 'acesso') {
    s.hist.push({ ano: tor.ano, game: g, tor: tor.id, nome: tor.nome, kind: tor.kind, campeao: campeao.nome, vice: vice.nome, org: !!(campeao.org || vice.org), campeaoId: campeao.id, viceId: vice.id });
    noticia(s, `${GAMES[g].curto}: ${campeao.nome} é campeã do ${tor.nome}!`);
    for (const id of campeao.elenco) { const p = s.players[id]; if (p) { (p.hist ??= []).push({ d: s.dia, t: `🏆 Campeão do ${tor.nome} pela ${campeao.nome}` }); p.titulos = (p.titulos ?? 0) + 1; if (campeao.org) p.titulosOrg = (p.titulosOrg ?? 0) + 1; } }
    if (campeao.org) post(s, `É CAMPEÃ! 🏆 ${tor.nome} é da ${campeao.sigla}!!!`, 'bom');
    if (campeao.org && !campeao.acad) mudaHype(s, ['split', 'd2'].includes(tor.kind) ? 20 : 30);
  }
  if (tor.kind === 'split' || tor.kind === 'd2') {
    const L = s.leagues[tor.league!];
    s.ranks[`${tor.ano}-${g}-${L.region}-${L.tier}-${tor.split}`] = tor.rank!;
    // os dois splits (elite e Challengers) terminaram: marca a série de acesso
    const outra = Object.values(s.torneios).find(t => t.ano === tor.ano && t.split === tor.split && t.game === g && t.league === `${g}-${L.region}-${L.tier === 1 ? 2 : 1}`);
    if (outra?.fim) {
      const t1 = L.tier === 1 ? tor : outra, t2 = L.tier === 1 ? outra : tor;
      const ultimo = t1.rank![t1.rank!.length - 1];
      const ultimoDia = Math.max(...[t1, t2].flatMap(t => jogosDoTorneio(s, t.id).map(m => m.dia)));
      const desafiante = [t2.campeao!, ...(t2.rank ?? [])].find(id => !s.teams[id]?.acad) ?? t2.campeao!;
      const ac = criaAcesso(s, g, L.region, tor.split!, Math.max(s.dia + 2, ultimoDia + 2), ultimo, desafiante);
      iniciaTorneio(s, ac, ganchos(s));
    }
  }
  if (tor.kind === 'acesso') {
    const [ultimo, desafiante] = tor.teams;
    if (tor.campeao === desafiante) {
      const T1 = s.leagues[tor.league!], T2 = s.leagues[tor.league!.replace(/-1$/, '-2')];
      T1.teams = T1.teams.filter(x => x !== ultimo).concat(desafiante);
      T2.teams = T2.teams.filter(x => x !== desafiante).concat(ultimo);
      s.teams[ultimo].tier = 2; s.teams[desafiante].tier = 1;
      noticia(s, `${GAMES[g].curto}: ${s.teams[desafiante].nome} vence a série de acesso e sobe para a ${T1.nome}; ${s.teams[ultimo].nome} cai.`);
      if (s.orgTeams[g] === ultimo && s.academias?.[g]) fecharAcademy(s, g, 'rebaixamento');
    } else noticia(s, `${GAMES[g].curto}: ${s.teams[ultimo].nome} vence a série de acesso e segue na elite.`);
  }
  const org = s.orgTeams[g];
  if (org && tor.teams.includes(org)) aoFimTorneioOrg(s, tor);
}

// ---------- fim de temporada: idade, evolução e limpeza ----------
function fimDeTemporada(s: State) {
  registraTemporada(s);
  confereMeta(s);
  premiosDoAno(s);
  for (const p of Object.values(s.players)) {
    if (!s.jogos.includes(p.game)) continue;
    p.idade++;
    let delta = 0;
    if (p.idade <= 22) delta = Math.min(p.pot - p.ovr, ri(s, 1, 4) + (p.traco === 'profissional' ? 1 : 0));
    else if (p.idade <= 26) delta = Math.min(p.pot - p.ovr, ri(s, 0, 2));
    else if (p.idade >= 29) delta = -ri(s, 0, 2) - (p.idade >= 31 ? 1 : 0);
    p.ovr = clamp(p.ovr + delta, 45, 97);
    if (!s.teams[p.teamId ?? '']?.org) p.sal = salario(p.ovr);
  }
  aposentadorias(s);
  contratosFimDeAno(s, m => msg(s, m));
  contratosStaff(s);
  for (const t of Object.values(s.teams)) if (!t.org || !t.manual) escalarAuto(s, t);
  const ano = anoDe(s.dia);
  // apaga torneios de 2 anos atrás e partidas antigas que não são da org
  for (const t of Object.values(s.torneios)) if (t.ano < ano) delete s.torneios[t.id];
  for (const m of Object.values(s.matches)) if (!s.torneios[m.tor] && !isOrg(s, m.a) && !isOrg(s, m.b)) delete s.matches[m.id];
  cache.delete(s);
  Object.values(s.matches).filter(m => m.det).sort((a, b) => b.dia - a.dia).slice(40).forEach(m => delete m.det);
}

const pick2 = (s: State, xs: string[]) => xs[Math.floor((s.dia * 7 + s.nextId) % xs.length)];
export function noticia(s: State, txt: string) {
  s.noticiasDia = [...(s.noticiasDia ?? []), txt].slice(-40);
}

// ---------- avanço de dia ----------
function simulaDia(s: State, dia: number, comDetalhe: boolean) {
  const hoje = jogosDoDia(s, dia).slice();
  for (const m of hoje) {
    if (m.sa != null) continue;
    const daOrg = isOrg(s, m.a) || isOrg(s, m.b);
    if (daOrg && !comDetalhe) continue;
    for (const id of [m.a, m.b]) { const t = s.teams[id]; if (!t.org && titulares(s, t).length < GAMES[t.game].roles.length) completaElenco(s, t); else if (!t.org || !t.manual) escalarAuto(s, t); }
    simulaSerie(s, m, daOrg);
    const ac = s.teams[m.a].acad ? m.a : s.teams[m.b].acad ? m.b : null;
    if (ac) {
      const meu = ac === m.a ? m.sa! : m.sb!, deles = ac === m.a ? m.sb! : m.sa!, adv = s.teams[ac === m.a ? m.b : m.a];
      noticia(s, `${GAMES[m.game].curto} Academy: ${meu > deles ? 'vitória' : 'derrota'} por ${meu}-${deles} contra a ${adv.nome}`);
    }
  }
  const h = ganchos(s);
  const tors = new Set(hoje.map(m => m.tor));
  for (const id of tors) { const t = s.torneios[id]; if (t) avancaTorneio(s, t, h, jogosDoTorneio(s, id)); }
}

/** existe partida da org hoje ainda não jogada? */
export function temJogoOrgHoje(s: State): boolean {
  return jogosDoDia(s, s.dia).some(m => m.sa == null && (isOrg(s, m.a) || isOrg(s, m.b)));
}

const pendentes = (s: State) => new Set(s.inbox.filter(m => m.acoes && !m.resolvida).map(m => m.id));
const temNova = (s: State, antes: Set<string>) => s.inbox.some(m => m.acoes && !m.resolvida && !antes.has(m.id));

/** um passo do "Simular todas": joga as partidas de hoje ou passa um dia. Para (motivo) quando algo depende do CEO.
 *  Sem partida marcada: se ainda não jogou nada (jaJogou), segue até o próximo campeonato abrir; se já jogou, terminou. */
export type Parada = 'decisao' | 'escalacao' | 'semJogos' | 'fim';
export function simularPasso(s: State, jaJogou = false): { jogou: Match[]; parar: Parada | null } {
  if (s.fase !== 'jogo') return { jogou: [], parar: 'fim' };
  if (pendentes(s).size) return { jogou: [], parar: 'decisao' };
  if (temJogoOrgHoje(s)) {
    if (jogosDoDia(s, s.dia).some(m => m.sa == null && [m.a, m.b].some(id => isOrg(s, id) && avisoEscalacao(s, s.teams[id])))) return { jogou: [], parar: 'escalacao' };
    const jogou = jogarDia(s);
    return { jogou, parar: pendentes(s).size ? 'decisao' : null };
  }
  if (jaJogou && !proximosJogosOrg(s, 1).length) return { jogou: [], parar: 'semJogos' };
  const r = passo(s);
  return { jogou: [], parar: r === 'decisao' || r === 'fim' ? r : null };
}

/** passa um dia. Retorna o motivo para parar, se houver. */
export function passo(s: State): 'jogo' | 'decisao' | 'fim' | null {
  if (s.fase !== 'jogo') return s.fim ? 'fim' : null;
  if (temJogoOrgHoje(s)) return 'jogo';
  simulaDia(s, s.dia, false);
  const antes = pendentes(s);
  s.dia++;
  s.diaJogo = null;
  const dy = diaDoAno(s.dia);
  abreEventos(s);
  if (dy === FIM_TEMPORADA) fimDeTemporada(s);
  tickOrg(s);
  if (s.fim) return 'fim';
  if (temNova(s, antes)) return 'decisao';
  if (temJogoOrgHoje(s)) return 'jogo';
  return null;
}

/** joga as partidas da org do dia (com resumo detalhado) e o resto da rodada */
export function jogarDia(s: State): Match[] {
  const ms = jogosDoDia(s, s.dia).filter(m => m.sa == null && (isOrg(s, m.a) || isOrg(s, m.b)));
  simulaDia(s, s.dia, true);
  s.diaJogo = { dia: s.dia, ids: ms.map(m => m.id) };
  for (const m of ms) {
    hypePartida(s, m);
    const meuA = isOrg(s, m.a), venceu = meuA === (m.sa! > m.sb!);
    const adv = s.teams[meuA ? m.b : m.a], mvp = m.mvp ? s.players[m.mvp] : null;
    const placar = meuA ? `${m.sa}-${m.sb}` : `${m.sb}-${m.sa}`;
    post(s, venceu ? `VITÓRIA! ${placar} na ${adv.sigla}${mvp && isOrg(s, mvp.teamId ?? '') ? `. ${mvp.nick} jogou demais 🔥` : ''}` : `Derrota ${placar} pra ${adv.sigla}... ${pick2(s, ['bora reagir', 'cadê o técnico?', 'próximo jogo é outro', 'tá difícil'])}`, venceu ? 'bom' : 'ruim');
  }
  return ms;
}

export function proximosJogosOrg(s: State, n = 5): Match[] {
  return Object.values(s.matches).filter(m => m.sa == null && (isOrg(s, m.a) || isOrg(s, m.b))).sort((a, b) => a.dia - b.dia).slice(0, n);
}
export function ultimosJogosOrg(s: State, n = 5): Match[] {
  return Object.values(s.matches).filter(m => m.sa != null && (isOrg(s, m.a) || isOrg(s, m.b))).sort((a, b) => b.dia - a.dia).slice(0, n);
}
/** próximo compromisso (para o botão "avançar até") */
export function proximoEvento(s: State): { dia: number; txt: string } | null {
  const j = proximosJogosOrg(s, 1)[0];
  const ano = anoDe(s.dia);
  let ev: { dia: number; txt: string } | null = j ? { dia: j.dia, txt: 'Próxima partida' } : null;
  for (const g of s.jogos) for (const e of calendario(g)) {
    for (const a of [ano, ano + 1]) {
      const d = inicioAno(a) + e.d;
      if (d > s.dia && (!ev || d < ev.dia)) ev = { dia: d, txt: e.kind === 'split' ? `${GAMES[g].curto} · Split ${e.split}` : `${GAMES[g].curto} · internacional` };
    }
  }
  return ev;
}
export function splitAtual(s: State, g: GameId): number {
  const dy = diaDoAno(s.dia);
  const sp = calendario(g).filter(e => e.kind === 'split' && e.d <= dy).pop();
  return sp?.split ?? 1;
}
