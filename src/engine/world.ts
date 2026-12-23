// Montagem do mundo: times, jogadores e ligas a partir dos dados reais.
import { GAMES, GAME_IDS, GameId, rawLeagues, RawTeam } from './games';
import { HasSeed, hashStr, pick, ri, rnd, clamp, weighted } from './rng';
import type { League, Player, State, Team, Traco } from './types';
import LOLX from '../data/lolx.json';
import NOMES from '../data/nomes.json';
import LOGOS from '../data/logos.LOGOS.json';
import LOGO_ALIAS_JSON from '../data/logos.alias.json';

const LOGO_SET = new Set<string>(LOGOS as string[]);
// nomes diferentes da mesma org ("G2 Esports" -> g2.webp); também usado por tools/pendencias.mjs
const LOGO_ALIAS: Record<string, string> = LOGO_ALIAS_JSON;

export function slug(nome: string): string {
  return nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
/** caminho do logo real, se o usuário colocou o arquivo na pasta logos/ */
export function logoUrl(sl: string): string | null {
  const base = sl.replace(/-(ii|iii|iv|v|vi)$/, '');  // "Team Liquid II" (EA FC: vários pros da mesma org) usa o logo da org
  const s = LOGO_SET.has(sl) ? sl : LOGO_ALIAS[sl] ?? (LOGO_SET.has(base) ? base : LOGO_ALIAS[base]);
  return s && LOGO_SET.has(s) ? `${import.meta.env?.BASE_URL ?? '/'}logos/${s}.webp` : null;
}

const IGNORA = new Set(['gaming', 'esports', 'e-sports', 'team', 'club', 'clan', 'academy', 'the', 'de', 'do', 'da']);
export function siglaDe(nome: string): string {
  const limpo = nome.replace(/[^\p{L}\p{N} ]/gu, ' ').trim();
  if (limpo.replace(/ /g, '').length <= 4 && !limpo.includes(' ')) return limpo.toUpperCase();
  const ws = limpo.split(/\s+/).filter(w => !IGNORA.has(w.toLowerCase()));
  const base = ws.length ? ws : limpo.split(/\s+/);
  if (base.length === 1) return base[0].slice(0, 3).toUpperCase();
  return base.map(w => (/^\d+$/.test(w) ? w : w[0])).join('').slice(0, 4).toUpperCase();
}
export function corDe(nome: string): string {
  const h = hashStr(nome);
  return `hsl(${h % 360} ${55 + (h >> 9) % 25}% ${42 + (h >> 17) % 12}%)`;
}

export function salario(ovr: number): number {
  return Math.round((450 * Math.pow(1.125, ovr - 60)) / 100) * 100;
}
export function valorMercado(p: Player): number {
  // ~1,5 ano de salário, com prêmio crescente para a elite (nota 85 ≈ R$ 1,7 mi; 90 ≈ R$ 6 mi; astros chegam a R$ 15 mi)
  const idadeF = p.idade <= 21 ? 1.4 : p.idade <= 25 ? 1.15 : p.idade <= 28 ? 1 : p.idade <= 30 ? 0.75 : 0.5;
  const elite = Math.min(6, Math.pow(1.17, Math.max(0, p.ovr - 80)));
  const v = salario(p.ovr) * 80 * elite * idadeF * (1 + Math.max(0, p.pot - p.ovr) / 30);
  return v >= 1_000_000 ? Math.round(v / 50_000) * 50_000 : Math.round(v / 1000) * 1000;
}

const TRACOS: Traco[] = ['lider', 'profissional', 'ambicioso', 'esquentado', 'tranquilo', 'irregular', 'talentoso'];
const isoMap = (LOLX as any).iso as Record<string, string>;
const lolNat = (LOLX as any).nat as Record<string, string>;
const N = NOMES as any;

export function natCluster(g: GameId, region: string): string {
  return N.cluster?.[g]?.[region] ?? 'GLOBAL';
}
export function sorteiaPais(s: HasSeed, cl: string): string {
  const pesos: Record<string, number> = N.pesos?.[cl] ?? { BR: 1 };
  const ccs = Object.keys(pesos).filter(c => N.paises[c]);
  return ccs.length ? weighted(s, ccs, (c: string) => pesos[c]) : 'BR';
}
export function geraNick(s: HasSeed, cc: string): string {
  const P = N.paises[cc] ?? N.paises.BR;
  const r = rnd(s);
  if (r < 0.45 && P.a?.length) return pick(s, P.a as string[]) + (P.suf ? pick(s, P.suf as string[]) : '');
  const n: string = pick(s, P.n);
  const forma = ri(s, 0, 3);
  if (forma === 0) return n + 'zin';
  if (forma === 1) return 'x' + n;
  if (forma === 2) return n + ri(s, 1, 99);
  return n.slice(0, Math.max(3, Math.ceil(n.length * 0.6))).toUpperCase();
}

// nicks reais das nossas próprias listas: um jogador inventado nunca recebe um deles
let reais: Set<string> | null = null;
function nicksReais(): Set<string> {
  if (!reais) {
    reais = new Set();
    for (const g of GAME_IDS) for (const L of Object.values(rawLeagues(g))) for (const t of [...L.t1, ...L.t2]) for (const p of t.p ?? []) if (p) reais.add(String(p[0]).toLowerCase());
  }
  return reais;
}
/** nick inventado que ninguém usa nesse jogo (nem gente em atividade, nem do Hall, nem jogador real) */
export function nickNovo(s: State, g: GameId, cc: string): string {
  const livre = (n: string) => { const k = n.toLowerCase(); return !nicksReais().has(k) && !Object.values(s.players).some(p => p.game === g && p.nick.toLowerCase() === k) && !s.hall?.some(h => h.game === g && h.nick.toLowerCase() === k); };
  let n = '';
  for (let i = 0; i < 12; i++) { n = geraNick(s, cc); if (livre(n)) return n; }
  for (let i = 2; ; i++) if (livre(n + i)) return n + i;
}

export function novoId(s: State, pre: string): string {
  return pre + (s.nextId++).toString(36);
}

export function criaJogador(s: State, o: Partial<Player> & { game: GameId; role: number; ovr: number; nick: string }): Player {
  const idade = o.idade ?? ri(s, 18, 27);
  const pot = o.pot ?? clamp(Math.round(o.ovr + Math.max(0, 25 - idade) * (0.6 + rnd(s) * 1.4)), o.ovr, 97);
  const p: Player = {
    id: novoId(s, 'p'), nick: o.nick, game: o.game, role: o.role, ovr: o.ovr, pot, idade,
    nat: o.nat ?? null, teamId: o.teamId ?? null, sal: o.sal ?? salario(o.ovr), contrato: o.contrato ?? 2028 + Math.floor(s.dia / 364) + ri(s, 0, 1),
    forma: 0, moral: ri(s, 58, 74), traco: o.traco ?? pick(s, TRACOS), real: o.real ?? false, jogos: 0, mvps: 0,
    ...(o.nome ? { nome: o.nome } : {}),
  };
  s.players[p.id] = p;
  return p;
}

function natDe(raw: any, nick: string, g: GameId): string | null {
  if (typeof raw === 'string') return raw.toLowerCase();
  if (g === 'lol' && lolNat[nick]) return isoMap[lolNat[nick]] ?? null;
  return null;
}

function criaTime(s: State, g: GameId, region: string, tier: 1 | 2, raw: RawTeam): Team {
  const t: Team = {
    id: novoId(s, 't'), nome: raw.n, sigla: siglaDe(raw.n), game: g, region, tier,
    cor: corDe(raw.n), slug: slug(raw.n), elenco: [], ult: [],
  };
  s.teams[t.id] = t;
  const nR = GAMES[g].roles.length;
  const cl = natCluster(g, region);
  for (let r = 0; r < nR; r++) {
    const rp = raw.p?.[r];
    let p: Player;
    if (rp) {
      let ovr = Number(rp[1]);
      // o T2 do LoL vem com nota única; espalha um pouco para dar personalidade
      if (g === 'lol' && tier === 2) ovr = clamp(ovr - 3 + (hashStr(String(rp[0])) % 8), 64, 78);
      p = criaJogador(s, { game: g, role: r, ovr, nick: String(rp[0]), idade: rp[2] ? Number(rp[2]) : undefined, nat: natDe(rp[3], String(rp[0]), g), teamId: t.id, real: true, ...(rp[4] ? { nome: String(rp[4]) } : {}) });
    } else {
      const cc = sorteiaPais(s, cl);
      p = criaJogador(s, { game: g, role: r, ovr: tier === 1 ? ri(s, 70, 76) : ri(s, 63, 71), nick: nickNovo(s, g, cc), nat: cc.toLowerCase(), teamId: t.id });
    }
    t.elenco.push(p.id);
  }
  // 2 reservas por time
  for (let k = 0; k < 2; k++) {
    const cc = sorteiaPais(s, cl);
    const titular = s.players[t.elenco[k % nR]];
    const p = criaJogador(s, { game: g, role: ri(s, 0, nR - 1), ovr: clamp(titular.ovr - ri(s, 5, 11), 55, 85), nick: nickNovo(s, g, cc), nat: cc.toLowerCase(), teamId: t.id, idade: ri(s, 17, 23) });
    t.elenco.push(p.id);
  }
  return t;
}

/** cria ligas T1/T2 de todas as regiões de um jogo */
export function criaJogo(s: State, g: GameId) {
  for (const [rid, raw] of Object.entries(rawLeagues(g))) {
    for (const tier of [1, 2] as const) {
      const lista = tier === 1 ? raw.t1 : raw.t2;
      const L: League = { id: `${g}-${rid}-${tier}`, game: g, region: rid, tier, nome: tier === 1 ? raw.nome : `${raw.nome} Challengers`, teams: [] };
      for (const rt of lista) L.teams.push(criaTime(s, g, rid, tier, rt).id);
      s.leagues[L.id] = L;
    }
  }
  siglasUnicas(s);
  // agentes livres de cada região (para peneira e reposição)
  for (const rid of Object.keys(rawLeagues(g))) {
    const cl = natCluster(g, rid);
    for (let k = 0; k < 20; k++) {
      const cc = sorteiaPais(s, cl);
      criaJogador(s, { game: g, role: k % GAMES[g].roles.length, ovr: ri(s, 60, 72), nick: nickNovo(s, g, cc), nat: cc.toLowerCase(), idade: ri(s, 16, 26) });
    }
  }  // currículo inicial dos veteranos (para o Hall da Fama não começar vazio)
  for (const p of Object.values(s.players)) {
    if (p.game !== g || p.idade < 20) continue;
    const anos = p.idade - 18, peso = Math.max(0, p.ovr - 76) / 6 * (s.teams[p.teamId ?? '']?.tier === 1 ? 1 : 0.3);
    p.titulos = Math.round(anos * peso * (0.5 + rnd(s)) * 0.8);
    p.mvps = Math.round(anos * Math.max(0, p.ovr - 70) * (0.5 + rnd(s)) * 0.6);
    p.jogos = Math.max(p.jogos, anos * ri(s, 25, 45));
    p.pico = p.ovr + (p.idade > 27 ? Math.min(6, p.idade - 27) : 0);
  }
}

/** siglas iguais na mesma região confundem o placar: a org fica com a dela, o outro time muda a sua */
export function siglasUnicas(s: State) {
  const usadas = new Map<string, Set<string>>();
  for (const t of Object.values(s.teams).sort((a, b) => Number(!!b.org) - Number(!!a.org) || a.tier - b.tier)) {
    const k = t.game + t.region, u = usadas.get(k) ?? new Set<string>();
    usadas.set(k, u);
    if (u.has(t.sigla) && !t.org) {
      const l = t.nome.normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '').toUpperCase();
      const op = [l.slice(0, 3), l.slice(0, 4), ...[...l.slice(1)].map(c => t.sigla.slice(0, 2) + c), ...[...l.slice(1)].map(c => t.sigla.slice(0, 3) + c), ...Array.from({ length: 9 }, (_, i) => t.sigla.slice(0, 2) + (i + 2))];
      t.sigla = op.find(x => x.length >= 2 && !u.has(x)) ?? t.sigla;
    }
    u.add(t.sigla);
  }
}

type Final = { campeao: string; vice: string; org?: boolean; campeaoId?: string; viceId?: string };
/** esse título (ou vice) é deste time? Vale o time, não o nome: a org pode se chamar igual a um time real.
 *  Registros de saves antigos só têm o nome; neles, a marca "org" desempata. */
export function ehDoTime(s: State, h: Final, t: Team, lado: 'campeao' | 'vice' = 'campeao'): boolean {
  const id = lado === 'campeao' ? h.campeaoId : h.viceId;
  if (id) return id === t.id;
  if (h[lado] !== t.nome) return false;
  return t.org ? !!h.org : !(h.org && t.nome === s.org.nome);
}
/** título do time principal da org em qualquer jogo */
export function ehDaOrg(s: State, h: Final & { game: GameId }, lado: 'campeao' | 'vice' = 'campeao'): boolean {
  const t = s.teams[s.orgTeams[h.game] ?? ''];
  return !!t && ehDoTime(s, h, t, lado);
}

// ---------- reposição de elenco ----------
export const daRegiao = (t: Team, p: Player) => !!N.pesos?.[natCluster(t.game, t.region)]?.[(p.nat ?? '').toUpperCase()];
/** contrata quem falta em cada função: agente livre (de preferência da região do time) ou, sem ninguém, um jovem novo */
export function completaElenco(s: State, t: Team) {
  const nR = GAMES[t.game].roles.length;
  for (let r = 0; r < nR; r++) {
    if (t.elenco.some(id => s.players[id]?.role === r)) continue;
    const nota = (p: Player) => p.ovr - (daRegiao(t, p) ? 0 : 8);
    let p = Object.values(s.players).filter(p => p.game === t.game && !p.teamId && p.role === r).sort((a, b) => nota(b) - nota(a))[0];
    if (!p) {
      const cc = sorteiaPais(s, natCluster(t.game, t.region));
      p = criaJogador(s, { game: t.game, role: r, ovr: ri(s, 60, 66), nick: nickNovo(s, t.game, cc), nat: cc.toLowerCase(), idade: ri(s, 17, 20) });
    }
    p.teamId = t.id; p.contrato = Math.max(p.contrato, 2028 + Math.floor(s.dia / 364)); t.elenco.push(p.id);
  }
  escalarAuto(s, t);
}

// ---------- nova geração ----------
const RESERVAS = 2, LIVRES = 20; // por time e por região: o tamanho com que o mundo começa
const mediaElite: Record<string, number> = {};
/** nota média dos titulares da elite daquela região nos dados de partida: o nível que os jovens miram */
function nivelRegiao(g: GameId, region: string): number {
  return (mediaElite[g + region] ??= (() => {
    const ns = (rawLeagues(g)[region]?.t1 ?? []).flatMap(t => (t.p ?? []).map(p => Number(p?.[1]))).filter(n => n > 0);
    return ns.length ? ns.reduce((a, b) => a + b, 0) / ns.length : 74;
  })());
}
/** região em que um jogador que está saindo do mundo conta (a do time; sem time, uma em que a nacionalidade dele é comum) */
export function regiaoDe(s: State, p: Player): string {
  const t = s.teams[p.teamId ?? ''];
  if (t) return t.region;
  const rs = Object.keys(rawLeagues(p.game)), nat = (p.nat ?? '').toUpperCase();
  return weighted(s, rs, r => (N.pesos?.[natCluster(p.game, r)]?.[nat] ?? 0) + 0.01);
}
/** virada do ano: entra um jovem de 16 a 18 anos para cada jogador que saiu, na mesma região e função.
 *  Em saves que já perderam gente, a diferença volta aos poucos (em uns 3 anos). */
export function novaGeracao(s: State, g: GameId, saidas: { region: string; role: number }[]): Player[] {
  const nR = GAMES[g].roles.length, novos: Player[] = [];
  const vivos = Object.values(s.players).filter(p => p.game === g);
  const vagas: { region: string; role: number }[] = saidas.slice();
  let alvoTotal = 0;
  for (const region of Object.keys(rawLeagues(g))) {
    const times = Object.values(s.teams).filter(t => t.game === g && t.region === region).length;
    alvoTotal += times * (nR + RESERVAS) + LIVRES;
  }
  const falta = alvoTotal - vivos.length - saidas.length;
  const regs = Object.keys(rawLeagues(g));
  // a função mais escassa entra primeiro
  const porRole = GAMES[g].roles.map((_, r) => vivos.filter(p => p.role === r).length);
  for (const v of saidas) porRole[v.role]++;
  for (let k = 0; k < Math.ceil(falta / 3); k++) { const role = porRole.indexOf(Math.min(...porRole)); porRole[role]++; vagas.push({ region: regs[k % regs.length], role }); }
  if (falta < 0) vagas.splice(0, Math.min(vagas.length, Math.ceil(-falta / 3))); // mundo cheio (peneiras criam gente): repõe um pouco menos
  for (const v of vagas) {
    const cc = sorteiaPais(s, natCluster(g, v.region));
    const nivel = nivelRegiao(g, v.region);
    // potencial em sino em volta do nível da região: a maioria vira jogador de acesso, poucos viram estrela
    const pot = clamp(Math.round(nivel - 3.5 + ((rnd(s) + rnd(s) + rnd(s)) / 1.5 - 1) * 18 + (rnd(s) < 0.04 ? ri(s, 5, 10) : 0)), 62, 97);
    const idade = ri(s, 16, 18);
    novos.push(criaJogador(s, { game: g, role: v.role, ovr: clamp(pot - ri(s, 9, 17) + (idade - 16), 52, 74), pot: Math.max(pot, 62), idade, nick: nickNovo(s, g, cc), nat: cc.toLowerCase() }));
  }
  // os melhores da turma completam o banco dos times da IA da região deles; o resto fica livre no mercado
  const fila = novos.slice().sort((a, b) => b.pot - a.pot);
  for (const t of Object.values(s.teams).filter(t => t.game === g && !t.org).sort((a, b) => a.tier - b.tier)) {
    while (t.elenco.length < nR + RESERVAS) {
      const i = fila.findIndex(p => daRegiao(t, p)); if (i < 0) break;
      const [p] = fila.splice(i, 1);
      p.teamId = t.id; t.elenco.push(p.id);
    }
  }
  return novos;
}

export function titulares(s: State, t: Team): Player[] {
  const n = GAMES[t.game].roles.length;
  return t.elenco.slice(0, n).map(id => s.players[id]).filter(Boolean);
}
export function reservas(s: State, t: Team): Player[] {
  const n = GAMES[t.game].roles.length;
  return t.elenco.slice(n).map(id => s.players[id]).filter(Boolean);
}
export function forca(s: State, t: Team): number {
  const ts = titulares(s, t);
  if (!ts.length) return 50;
  const { vagas, fora } = problemasEscalacao(s, t);
  const m = (ts.reduce((a, p) => a + notaJogo(p), 0) - fora.length * PENA_FUNCAO + vagas.length * NOTA_VAGA) / (ts.length + vagas.length);
  return Math.round((m + bonusEstrutura(s, t)) * 10) / 10;
}
const notaJogo = (p: Player) => p.ovr + p.forma * 0.8 + (p.moral - 65) / 15;
/** quanto um jogador rende a menos fora da sua função, e a nota com que uma vaga sem ninguém entra na conta */
export const PENA_FUNCAO = 6, NOTA_VAGA = 45;
/** o que está errado na escalação: funções sem ninguém e titulares improvisados.
 *  Não depende da ordem do elenco: em cada função o melhor daquela função é o dono; quem sobra está improvisado. */
export function problemasEscalacao(s: State, t: Team): { vagas: number[]; fora: Player[]; descobertas: number[] } {
  const ts = titulares(s, t), dono = new Set<number>(), fora: Player[] = [];
  for (const p of ts.slice().sort((a, b) => notaJogo(b) - notaJogo(a))) if (dono.has(p.role)) fora.push(p); else dono.add(p.role);
  const descobertas = GAMES[t.game].roles.map((_, r) => r).filter(r => !dono.has(r));
  return { fora, descobertas, vagas: descobertas.slice(fora.length) };
}
/** frase para avisar o jogador antes da partida; null se o time está completo */
export function avisoEscalacao(s: State, t: Team): string | null {
  const { vagas, fora, descobertas } = problemasEscalacao(s, t), g = GAMES[t.game];
  if (!t.elenco.some(id => s.players[id])) return 'Não há nenhum jogador no elenco: a partida será perdida por W.O.';
  if (!descobertas.length) return null;
  const f = descobertas.map(r => g.roleNomes[r].toLowerCase()).join(', ');
  const n = g.roles.length - vagas.length;
  return `Sem ninguém de ofício em: ${f}. ${vagas.length ? `O time entra com ${n} de ${g.roles.length} jogadores` : ''}${vagas.length && fora.length ? ' e ' : ''}${fora.length ? `${fora.map(p => p.nick).join(', ')} ${fora.length > 1 ? 'jogam improvisados' : 'joga improvisado'}` : ''}. A força do time cai bastante.`;
}

/** comissão técnica, sala de treino e periféricos. Times da IA têm uma estrutura padrão pela divisão */
export function bonusEstrutura(s: State, t: Team): number {
  if (!t.org) return t.tier === 1 ? 2 : 1;
  if (t.acad) return 1.5;
  if (!s.staff) return 1.5;
  const doJogo = (c: string) => Object.values(s.staff).find(x => x.cargo === c && x.game === t.game);
  const tec = doJogo('tecnico'), an = doJogo('analista');
  const sede = s.sede?.comodos ?? {};
  const kit = s.kits?.[t.game];
  let b = (tec ? (tec.nota - 60) / 10 : -0.5) + (an ? ((an.nota - 60) / 12) * (sede.analise?.nivel ? 1 : 0.5) : 0) + (sede.treino?.nivel ?? 0) * 0.5;
  if (kit) b += kit.nivel * 0.45 * (1 - kit.desgaste / 160);
  if (s.sede?.mudancaAte && s.sede.mudancaAte > s.dia) b -= 1;
  return Math.round(b * 10) / 10;
}

/** escalação automática do técnico: melhor jogador de cada função */
export function escalarAuto(s: State, t: Team) {
  const n = GAMES[t.game].roles.length;
  const todos = t.elenco.map(id => s.players[id]).filter(Boolean);
  const usados = new Set<string>();
  const tit: string[] = [];
  const nota = (p: Player) => p.ovr + p.forma * 0.8 + (p.moral - 65) / 15;
  // primeiro o dono de cada função; só depois improvisa nas que ficaram vazias
  for (let r = 0; r < n; r++) {
    const c = todos.filter(p => p.role === r).sort((x, y) => nota(y) - nota(x))[0];
    if (c) { usados.add(c.id); tit[r] = c.id; }
  }
  for (let r = 0; r < n; r++) {
    if (tit[r]) continue;
    const c = todos.filter(p => !usados.has(p.id)).sort((x, y) => nota(y) - nota(x))[0];
    if (c) { usados.add(c.id); tit[r] = c.id; }
  }
  t.elenco = [...tit.filter(Boolean), ...todos.filter(p => !usados.has(p.id)).sort((a, b) => b.ovr - a.ovr).map(p => p.id)];
}

/** atributos derivados da nota (radar da ficha): variam por jogador de forma estável */
export const ATRIBUTOS = ['Mecânica', 'Tática', 'Clutch', 'Liderança', 'Consistência'];
export function atributos(p: Player): number[] {
  const h = hashStr(p.nick + p.game);
  const ajuste: Record<string, number[]> = {
    lider: [0, 2, 0, 8, 1], profissional: [0, 3, 0, 1, 5], ambicioso: [2, 0, 3, 0, -1], esquentado: [3, -2, 2, -4, -4],
    tranquilo: [0, 1, 4, 1, 3], irregular: [3, -1, 1, 0, -8], talentoso: [6, -2, 2, -2, -3],
  };
  return ATRIBUTOS.map((_, i) => clamp(Math.round(p.ovr + (((h >> (i * 5)) % 11) - 5) + (ajuste[p.traco]?.[i] ?? 0)), 35, 99));
}
export function humor(p: Player): { txt: string; cls: 'ok' | 'meh' | 'bad' } {
  return p.moral >= 75 ? { txt: 'Feliz', cls: 'ok' } : p.moral >= 55 ? { txt: 'Contente', cls: 'ok' } : p.moral >= 40 ? { txt: 'Insatisfeito', cls: 'meh' } : { txt: 'Irritado', cls: 'bad' };
}
export const estrelas = (ovr: number) => clamp((ovr - 58) / 8, 0.5, 5);
