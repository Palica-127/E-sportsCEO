// Demissão, falência, custos de org rica, sede, Simular todas e títulos sem sorteio (decisões de 23/12/2026)
import { describe, expect, it } from 'vitest';
import { lerCarreira } from '../src/carreira';
import { camas, moradores } from '../src/engine/academy';
import { REGRAS_FIM as R, confiancaPct, resumoCarreira, riscos, valoresAcordo, vigiaSemanal } from '../src/engine/diretoria';
import { GAMES, GameId, PREMIO_MUNDO, rawLeagues } from '../src/engine/games';
import { LIMIAR_HALL, pontosCarreira, premiosDoAno } from '../src/engine/legado';
import { lendas } from '../src/engine/historiaReal';
import { maxElenco, pedidoSalario } from '../src/engine/mercado';
import { assumirCarreira, custoEstrutura, custosFixos, novoEstado, opcoesDeTime, resolver } from '../src/engine/org';
import { jogarDia, passo, proximosJogosOrg, simularPasso, temJogoOrgHoje } from '../src/engine/sim';
import { QUARTOS } from '../src/engine/staff';
import { totalTitulos } from '../src/engine/titulosReais';
import type { State } from '../src/engine/types';
import FONTES from '../entrada/fontes_elencos.json';

function carreira(seed = 5, jogos: GameId[] = ['lol']): State {
  const s = novoEstado(seed, jogos), regioes: any = {}, times: any = {};
  for (const g of jogos) { regioes[g] = Object.keys(rawLeagues(g))[0]; times[g] = opcoesDeTime(s, g, regioes[g], 'investidor')[0].id; }
  assumirCarreira(s, { nome: 'Teste FC', sigla: 'TST', cor: '#fff', cenario: 'investidor', regioes, times });
  return s;
}
const semana = (s: State) => { s.dia += 7; vigiaSemanal(s); };
const avisos = (s: State) => s.inbox.filter(m => m.dados?.ultimato).map(m => m.dados.ultimato).reverse();
const responde = (s: State) => { for (const m of s.inbox.slice()) if (m.acoes && !m.resolvida) resolver(s, m.id, m.acoes[m.acoes.length - 1].id); };

describe('demissão', () => {
  it('avisa, dá ultimato com prazo, lembra e só então demite', () => {
    const s = carreira(); s.dia = R.carencia; s.diretoria.confianca = 28;
    semana(s); expect(avisos(s)).toEqual(['demissao-aviso']); expect(s.diretoria.ultimato).toBeUndefined();
    s.diretoria.confianca = 5; semana(s);
    expect(avisos(s)).toEqual(['demissao-aviso', 'demissao']);
    let n = 0; while (!s.fim && n < 60) { semana(s); n++; }
    expect(n).toBe(R.semUltimato); expect(avisos(s)).toContain('demissao-lembrete');
    expect(s.fim!.motivo).toBe('demissao'); expect(s.fase).toBe('fim');
    const dia = s.dia; expect(passo(s)).toBe('fim'); expect(s.dia).toBe(dia); expect(simularPasso(s).parar).toBe('fim');
  });
  it('recuperar a confiança retira o ultimato', () => {
    const s = carreira(); s.dia = 400; s.diretoria.confianca = 5; semana(s);
    expect(riscos(s).some(r => r.tipo === 'demissao' && r.grave)).toBe(true);
    s.diretoria.confianca = R.confSalvo; semana(s);
    expect(s.diretoria.ultimato).toBeUndefined(); for (let i = 0; i < 40; i++) semana(s); expect(s.fim).toBeUndefined();
  });
  it('o número da tela é o mesmo que a regra compara, nos limites de 12%, 25% e 30%', () => {
    const com = (c: number, ultimato: boolean) => { const s = carreira(); s.org.caixa = -1; s.dia = 700; s.diretoria.confianca = c; if (ultimato) s.diretoria.ultimato = { desde: s.dia - 175, ate: s.dia + 7, lembrou: true }; return s; };
    for (const [c, salvo] of [[24.4, false], [24.49, false], [24.5, true], [24.7, true], [25, true]] as const) {
      const s = com(c, true), tela = confiancaPct(s); expect(riscos(s).find(r => r.tipo === 'demissao')!.txt).toContain(`Hoje está em ${tela}%`);
      semana(s); expect(!s.fim, `${c} aparece como ${tela}%`).toBe(salvo); expect(tela >= R.confSalvo).toBe(salvo);
      if (s.fim) expect(s.fim.confianca).toBeLessThan(R.confSalvo);
    }
    for (const [c, ult] of [[12, true], [12.4, true], [12.5, false], [13, false]] as const) { const s = com(c, false); semana(s); expect(!!s.diretoria.ultimato, String(c)).toBe(ult); expect(confiancaPct(s) <= R.confUltimato).toBe(ult); }
    for (const [c, av] of [[30, true], [30.4, true], [30.5, false], [31, false]] as const) { const s = com(c, false); expect(riscos(s).some(r => r.tipo === 'demissao'), String(c)).toBe(av); semana(s); expect(avisos(s).includes('demissao-aviso'), String(c)).toBe(av); }
  });
  it('na primeira temporada não há ultimato', () => {
    const s = carreira(); s.diretoria.confianca = 0;
    for (let i = 0; i < 50; i++) semana(s);
    expect(s.diretoria.ultimato).toBeUndefined(); expect(s.fim).toBeUndefined();
  });
});

describe('falência', () => {
  it('só depois de aviso, acordo, risco e último aviso', () => {
    const s = carreira(); s.org.caixa = -500_000;
    let n = 0; while (!s.fim && n < 60) { semana(s); n++; if (n === R.semRenegocia) expect(s.inbox[0].dados.acordo).toBe(true); }
    expect(n).toBe(R.semFalencia); expect(avisos(s)).toEqual(expect.arrayContaining(['falencia-aviso', 'falencia', 'falencia-lembrete']));
    expect(s.fim!.motivo).toBe('falencia');
  });
  it('o acordo zera a dívida, dá fôlego, vira parcela e só vale uma vez', () => {
    const s = carreira(); s.org.caixa = -500_000; for (let i = 0; i < R.semRenegocia; i++) semana(s);
    const v = valoresAcordo(s), m = s.inbox.find(x => x.dados?.acordo)!; resolver(s, m.id, 'aceitar');
    expect(s.org.caixa).toBe(v.valor - 500_000); expect(s.org.caixa).toBeGreaterThan(0); expect(custosFixos(s)['Empréstimo']).toBe(v.parcela);
    for (let i = 0; i < R.semLimpar; i++) semana(s);
    expect(s.vermelho).toBeUndefined();
    s.org.caixa = -1; for (let i = 0; i < R.semRenegocia; i++) semana(s);
    expect(s.inbox.filter(x => x.dados?.acordo)).toHaveLength(1);
  });
  it('save antigo no vermelho e sem confiança recebe os avisos primeiro', () => {
    const s = carreira(); s.dia = 364 * 3; s.org.caixa = -9e6; s.diretoria.confianca = 0;
    semana(s); expect(s.fim).toBeUndefined(); expect(avisos(s).sort()).toEqual(['demissao', 'falencia-aviso']);
  });
});

describe('fim de carreira', () => {
  it('o resumo conta títulos, partidas e ídolos, e o save encerrado abre de novo', () => {
    const s = carreira(3); for (let i = 0; i < 364; i++) { passo(s); if (temJogoOrgHoje(s)) jogarDia(s); responde(s); }
    s.fim = { motivo: 'demissao', dia: s.dia, caixa: s.org.caixa, confianca: 3 }; s.fase = 'fim';
    const r = resumoCarreira(s);
    expect(r.v + r.d).toBe(Object.values(s.matches).filter(m => m.sa != null && [m.a, m.b].includes(s.orgTeams.lol!)).length); expect(r.idolos.length).toBeGreaterThan(0);
    const l = lerCarreira(JSON.stringify(s)); expect('ok' in l && l.ok.fim!.motivo).toBe('demissao');
  });
});

it('maior caixa de fim de ano: nunca negativo, e vazio para quem quebrou antes de fechar um ano', () => {
  const s = carreira(3); s.org.caixa = -2e6; s.temporadas = []; expect(resumoCarreira(s).maiorCaixa).toBeNull();
  const t = (ano: number, caixa: number) => ({ ano, caixa, jogos: {} }) as unknown as NonNullable<State['temporadas']>[number];
  s.temporadas = [t(2026, -3e5)]; expect(resumoCarreira(s).maiorCaixa).toBeNull();
  s.temporadas = [t(2026, 8e5), t(2027, 3e5)]; expect(resumoCarreira(s).maiorCaixa).toBe(8e5);
});

describe('org rica', () => {
  it('quem começa não paga estrutura; o custo cresce com o dinheiro e a fama', () => {
    const s = carreira(1, ['lol', 'cs2']); s.org.caixa = 4e6; s.org.rep = 90; expect(custoEstrutura(s)).toBe(0);
    const c = [10e6, 50e6, 200e6].map(x => { s.org.caixa = x; return custoEstrutura(s); });
    expect(c[0]).toBeGreaterThan(0); expect(c[1]).toBeGreaterThan(c[0] * 3); expect(c[2]).toBeGreaterThan(c[1] * 3);
    expect(c[2] * 52).toBeLessThan(200e6 * 0.15); // continua podendo ser muito rica
    const p = Object.values(s.players).find(p => p.ovr > 80)!, rico = pedidoSalario(s, p); s.org.caixa = 1e6; expect(rico).toBeGreaterThan(pedidoSalario(s, p) * 1.3);
  });
});

it('a maior sede tem camas para os 8 jogos cheios e a Academy de todos', () => {
  const total = Object.keys(GAMES).reduce((a, g) => a + maxElenco(g as GameId) * 2, 0);
  expect(total).toBe(118); expect(QUARTOS[QUARTOS.length - 1]).toBeGreaterThanOrEqual(total);
  const s = carreira(1, Object.keys(GAMES) as GameId[]); s.sede.nivel = 3; expect(camas(s) - moradores(s)).toBeGreaterThan(59);
});

describe('Simular todas', () => {
  it('joga as partidas marcadas e para na decisão, sem passar por cima dela', () => {
    const s = carreira(2, ['lol', 'cs2']); responde(s);
    let jogos = 0, r = simularPasso(s), n = 0; while (!r.parar && n++ < 400) { jogos += r.jogou.length; r = simularPasso(s); }
    expect(r.parar).toBe('decisao'); expect(s.inbox.some(m => m.acoes && !m.resolvida)).toBe(true);
    const dia = s.dia; for (let i = 0; i < 5; i++) expect(simularPasso(s)).toEqual({ jogou: [], parar: 'decisao' }); expect(s.dia).toBe(dia);
    for (let i = 0; i < 300 && jogos === 0; i++) { responde(s); r = simularPasso(s); jogos += r.jogou.length; } expect(jogos).toBeGreaterThan(0);
  });
  it('para antes da partida se faltar jogador e quando não há mais jogos', () => {
    const s = carreira(2); responde(s); const t = s.teams[s.orgTeams.lol!];
    while (!temJogoOrgHoje(s)) { passo(s); responde(s); }
    const el = t.elenco; t.elenco = el.filter(id => s.players[id].role !== 0); t.manual = true;
    expect(simularPasso(s)).toEqual({ jogou: [], parar: 'escalacao' }); t.elenco = el;
    for (const m of proximosJogosOrg(s, 999)) delete s.matches[m.id];
    const c: State = JSON.parse(JSON.stringify(s)); expect(simularPasso(c, true).parar).toBe('semJogos'); expect(simularPasso(c).parar).not.toBe('semJogos');
  });
});

describe('títulos', () => {
  it('ninguém começa com título sorteado, e os da vida real continuam contando', () => {
    const s = novoEstado(9, ['lol']); expect(Object.values(s.players).every(p => !p.titulos)).toBe(true);
    const faker = Object.values(s.players).find(p => p.nick === 'Faker')!; expect(totalTitulos(faker)).toBeGreaterThan(10); expect(pontosCarreira(faker)).toBeGreaterThan(LIMIAR_HALL);
    expect(lendas(s, 'lol').every(l => l.save === 0)).toBe(true);
  });
  it('save antigo: tira o sorteado e guarda o que foi ganho', () => {
    const s = carreira(9), [a, b] = Object.values(s.players); delete s.titulosLimpos;
    a.titulos = 14; a.titulosOrg = 1; a.hist = [{ d: 90, t: '🏆 Campeão do CBLOL Split 1 pela Teste FC' }, { d: 95, t: 'Renovou até 2030' }, { d: 200, t: '🏆 Campeão do MSI pela Teste FC' }]; b.titulos = 6;
    s.hall = [{ pid: 'x', nick: 'Velho', nat: 'br', game: 'lol', role: 0, ano: 2028, inicio: 2015, idade: 33, titulos: 20, mvps: 5, jogos: 9, pico: 90, premios: [], ultimoTime: 'T1', pontos: 60, hof: true, lendaOrg: false, orgAnos: 0, titulosOrg: 0 }];
    const l = lerCarreira(JSON.stringify(s)); if (!('ok' in l)) throw new Error('não abriu');
    expect(l.ok.players[a.id].titulos).toBe(2); expect(l.ok.players[a.id].titulosOrg).toBe(1); expect(l.ok.players[b.id].titulos).toBe(0);
    expect(l.ok.hall![0]).toMatchObject({ titulos: 20, certos: 0, hof: true });
    const de = lerCarreira(JSON.stringify(l.ok)); expect('ok' in de && de.ok.players[a.id].titulos).toBe(2); // rodar de novo não muda
  });
});

it('o Golden vai para o melhor do mundo, mesmo que não seja da liga da org', () => {
  const s = carreira(4); s.dia = 340;
  const p = Object.values(s.players).filter(p => p.teamId && s.teams[p.teamId].tier === 1 && s.teams[p.teamId].region !== s.teams[s.orgTeams.lol!].region && s.teams[p.teamId].elenco.indexOf(p.id) < 5)[0];
  p.ovr = 97; p.forma = 3; p.mvpAno = 60; premiosDoAno(s);
  const pr = s.premiosAno![0]; expect(pr.mundial!.pid).toBe(p.id); expect(pr.mvp!.pid).not.toBe(p.id);
  expect(p.premios!.some(x => x.t.startsWith(PREMIO_MUNDO.lol))).toBe(true); expect(s.inbox[0].corpo).toContain('Melhores do mundo');
});

describe('elencos reais', () => {
  it('ninguém aparece em dois times do mesmo jogo', () => {
    for (const g of ['lol', 'valorant'] as GameId[]) {
      const v = new Map<string, string>();
      for (const L of Object.values(rawLeagues(g))) for (const t of [...L.t1, ...L.t2]) for (const p of t.p ?? []) if (p) { const k = String(p[0]).toLowerCase(); expect(v.get(k), `${p[0]}: ${v.get(k)} e ${t.n}`).toBeUndefined(); v.set(k, t.n); }
    }
  });
  it('a mesma pessoa (nome real e país) não está em dois times, em nenhum jogo', () => {
    const homonimos = ['lingyo']; // Wang Jie de 2008; o Hope, também Wang Jie, é de 2000 (Leaguepedia, 23/12/2026)
    for (const g of Object.keys(GAMES) as GameId[]) {
      const v = new Map<string, string>();
      for (const L of Object.values(rawLeagues(g))) for (const t of [...L.t1, ...L.t2]) for (const p of t.p ?? []) if (p?.[4] && !homonimos.includes(String(p[0]))) { const k = `${String(p[4]).toLowerCase().replace(/[^\p{L}]/gu, '')}/${p[3]}`; expect(v.get(k), `${g}: ${p[4]} em ${v.get(k)} e ${t.n}`).toBeUndefined(); v.set(k, t.n); }
    }
  });
  it('cada vaga preenchida tem fonte e está no time certo', () => {
    for (const f of FONTES.jogadores) {
      expect(f.fonte).toMatch(/^https:\/\//); const g = f.jogo as GameId;
      const t = Object.values(rawLeagues(g)).flatMap(l => [...l.t1, ...l.t2]).find(t => t.n === f.time)!;
      expect(t.p![GAMES[g].roles.indexOf(f.funcao)]?.[0]).toBe(f.apelido);
    }
  });
});
