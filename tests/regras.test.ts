import { describe, expect, it } from 'vitest';
import TEC from '../src/data/tecnicos.json';
import { GAMES, PREMIO_MUNDO } from '../src/engine/games';
import { METAS, assumirCarreira, confereMeta, novoEstado, opcoesDeTime, resolver } from '../src/engine/org';
import { dataDe, diaDaData, diaSemana, jogarDia, passo, temJogoOrgHoje } from '../src/engine/sim';
import { campeoesPorTorneio, premiosDoAno, registraTemporada } from '../src/engine/legado';
import { titulosDoTime } from '../src/engine/historiaReal';
import { titulosDoJogador } from '../src/engine/titulosReais';
import { ehDaOrg, siglasUnicas } from '../src/engine/world';
import { DIA_CONTRATO_STAFF } from '../src/engine/staff';
import type { Cenario, State } from '../src/engine/types';

function carreira(cen: Cenario = 'investidor', nome = 'Regra FC') {
  const s = novoEstado(31, ['lol', 'cs2']);
  assumirCarreira(s, { nome, sigla: 'REG', cor: '#fff', cenario: cen, regioes: { lol: 'CBLOL', cs2: 'AM' }, times: cen === 'nova' ? {} : { lol: opcoesDeTime(s, 'lol', 'CBLOL', cen)[0].id, cs2: opcoesDeTime(s, 'cs2', 'AM', cen)[0].id } });
  s.fase = 'jogo';
  return s;
}
const ate = (s: State, d: number) => { while (s.dia < d) { passo(s); if (temJogoOrgHoje(s)) jogarDia(s); } };
const titulo = (s: State, o: any) => s.hist.push({ ano: 2027, game: 'lol', tor: 't', nome: 'X', kind: 'split', vice: 'Y', campeao: 'Z', ...o });

describe('meta da diretoria', () => {
  it('é conferida e trocada na virada; sozinha não demite ninguém (a demissão está em diretoria.test.ts)', () => {
    const s = carreira('investidor'); s.dia = 340;
    confereMeta(s);
    expect(s.diretoria.ultima!.ok).toBe(false); expect(s.diretoria.confianca).toBe(45); expect(s.diretoria.prazo).toBe(2028);
    s.dia += 364; titulo(s, { ano: 2028, campeao: s.org.nome, campeaoId: s.orgTeams.lol, org: true });
    confereMeta(s);
    expect(s.diretoria.ultima!.ok).toBe(true); expect(s.diretoria.meta).toBe(METAS.titulo);
    for (let i = 0; i < 20; i++) { s.dia += 364; confereMeta(s); }
    expect(s.fase).toBe('jogo'); expect(s.diretoria.confianca).toBe(0);
  });
  it('"subir em até 2 anos" só cobra no fim do segundo ano', () => {
    const s = carreira('nova'); s.dia = 340; confereMeta(s);
    expect(s.diretoria.confianca).toBe(65); expect(s.diretoria.meta).toContain('2 anos');
    s.dia += 364; s.teams[s.orgTeams.lol!].tier = 1; confereMeta(s);
    expect(s.diretoria.ultima!.ok).toBe(true); expect(s.diretoria.meta).toBe(METAS.playoffs);
  });
});

describe('títulos e prêmios', () => {
  it('org com nome de time real não herda nem doa títulos', () => {
    const s = carreira('investidor', 'T1');
    const real = Object.values(s.teams).find(t => t.nome === 'T1' && !t.org && t.game === 'lol')!, minha = s.teams[s.orgTeams.lol!];
    expect(titulosDoTime(s, real).titulos.length).toBeGreaterThan(0); expect(titulosDoTime(s, minha).titulos).toHaveLength(0);
    titulo(s, { campeao: 'T1', campeaoId: real.id }); titulo(s, { campeao: 'T1' }); // registro novo e registro de save antigo
    expect(s.hist.filter(h => ehDaOrg(s, h))).toHaveLength(0);
    registraTemporada(s); expect(s.temporadas![0].jogos.lol!.titulos).toHaveLength(0);
    titulo(s, { campeao: 'T1', org: true, campeaoId: minha.id });
    expect(titulosDoTime(s, minha).titulos).toHaveLength(1); expect(titulosDoTime(s, real).titulos.filter(x => x.save)).toHaveLength(2);
  });
  it('Time do ano nunca vem só da segunda divisão, e o prêmio mundial tem o nome do jogo', () => {
    const s = carreira(), t2 = s.teams[s.leagues['lol-CBLOL-2'].teams[0]], t1 = s.teams[s.leagues['lol-CBLOL-1'].teams.find(id => !s.teams[id].org)!];
    for (let i = 0; i < 3; i++) titulo(s, { kind: 'd2', campeao: t2.nome, campeaoId: t2.id });
    titulo(s, { campeao: t1.nome, campeaoId: t1.id });
    premiosDoAno(s);
    const pr = s.premiosAno!.find(p => p.game === 'lol')!;
    expect(pr.timeDoAno).toBe(t1.nome);
    expect(s.players[pr.mundial!.pid].premios![0].t).toContain('Golden Crown');
    expect(Object.keys(PREMIO_MUNDO).sort()).toEqual(Object.keys(GAMES).sort());
  });
  it('título de split traz o ano certo, inclusive nos saves antigos sem ano no nome', () => {
    const s = carreira(); ate(s, 364 + 120);
    expect(s.hist.filter(h => h.kind === 'split').every(h => h.nome.endsWith(String(h.ano)))).toBe(true);
    expect(campeoesPorTorneio(s, 'lol').find(x => x.nome === 'CBLOL')!.edicoes[0].split).toBe('1');
    const p = Object.values(s.players)[0]; p.real = false; s.hist = [];
    titulo(s, { nome: 'CBLOL · Split 1', ano: 2027, game: p.game }); titulo(s, { nome: 'CBLOL · Split 1', ano: 2028, game: p.game });
    p.hist = [{ d: 80, t: '🏆 Campeão do CBLOL · Split 1 pela A' }, { d: 364 + 80, t: '🏆 Campeão do CBLOL · Split 1 pela A' }];
    expect(titulosDoJogador(s, p).map(x => x.ano)).toEqual([2027, 2028]);
  }, 60000);
});

describe('calendário', () => {
  it('toda temporada abre na primeira segunda-feira de janeiro', () => {
    for (let a = 0; a < 25; a++) {
      const d = dataDe(a * 364);
      expect(d.getUTCDay()).toBe(1); expect(d.getUTCMonth()).toBe(0); expect(d.getUTCDate()).toBeLessThanOrEqual(7); expect(d.getUTCFullYear()).toBe(2027 + a);
    }
    expect(dataDe(0).getUTCDate()).toBe(4);
    for (let n = 0; n < 364 * 12; n++) { const d = dataDe(n); expect((d.getUTCDay() + 6) % 7).toBe(diaSemana(n)); expect(diaDaData(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())).toBe(n); }
  });
});

describe('comissão', () => {
  it('contrato vence: avisa, renova quem o CEO quer e o resto sai', () => {
    const s = carreira(); for (const x of Object.values(s.staff)) x.contrato = 2027;
    const n = Object.keys(s.staff).length;
    ate(s, DIA_CONTRATO_STAFF);
    const m = s.inbox.find(m => m.dados?.staff)!; expect(m.dados.staff).toHaveLength(n);
    const outro: State = JSON.parse(JSON.stringify(s));
    resolver(s, m.id, 'todos'); ate(s, 341); expect(Object.keys(s.staff)).toHaveLength(n); expect(Object.values(s.staff)[0].contrato).toBe(2029);
    ate(outro, 341); expect(Object.keys(outro.staff)).toHaveLength(0);
  }, 60000);
  it('save antigo com contrato já vencido não perde a comissão sem aviso', () => {
    const s = carreira(); s.dia = 330; for (const x of Object.values(s.staff)) x.contrato = 2020;
    const n = Object.keys(s.staff).length; ate(s, 341);
    expect(Object.values(s.staff).filter(x => x.contrato === 2028)).toHaveLength(n);
  });
  it('nomes de técnicos sem código de página', () => { expect(JSON.stringify(TEC)).not.toContain('&nbsp;'); });
});

it('siglas únicas por região, e a da org fica', () => {
  const s = carreira(); const t = Object.values(s.teams).find(t => t.region === 'CBLOL' && !t.org)!; t.sigla = 'REG';
  siglasUnicas(s);
  expect(s.teams[s.orgTeams.lol!].sigla).toBe('REG'); expect(t.sigla).not.toBe('REG');
  for (const L of Object.values(s.leagues)) { const si = L.teams.map(id => s.teams[id].sigla); expect(new Set(si).size).toBe(si.length); }
});
