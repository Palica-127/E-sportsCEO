import { describe, expect, it } from 'vitest';
import { GAMES, type GameId } from '../src/engine/games';
import { novoEstado, assumirCarreira, opcoesDeTime, resolver, msg } from '../src/engine/org';
import { jogarDia, passo, temJogoOrgHoje } from '../src/engine/sim';
import { avisoEscalacao, escalarAuto, forca, problemasEscalacao } from '../src/engine/world';
import { simulaSerie } from '../src/engine/match';
import { janelaAberta, respostaVenda } from '../src/engine/mercado';
import { aposentadorias } from '../src/engine/legado';

function carreira(g2: GameId = 'cs2', seed = 8) {
  const s = novoEstado(seed, ['lol', g2]);
  const reg = Object.values(s.leagues).find(l => l.game === g2)!.region;
  const times = { lol: opcoesDeTime(s, 'lol', 'CBLOL', 'crise')[0].id, [g2]: opcoesDeTime(s, g2, reg, 'crise')[0].id };
  assumirCarreira(s, { nome: 'Trava FC', sigla: 'TRA', cor: '#fff', cenario: 'crise', regioes: { lol: 'CBLOL', [g2]: reg }, times });
  return s;
}
const tira = (s: any, t: any, n: number) => { for (const id of t.elenco.splice(0, n)) s.players[id].teamId = null; };

describe('elenco incompleto', () => {
  it('sem nenhum jogador: W.O. e o calendário anda, nos três tipos de placar', () => {
    for (const g of ['cs2', 'fifa'] as GameId[]) {
      const s = carreira(g);
      for (const j of s.jogos) tira(s, s.teams[s.orgTeams[j]!], 99);
      let jogos = 0;
      while (s.dia < 60) { passo(s); if (temJogoOrgHoje(s)) for (const m of jogarDia(s)) { jogos++; expect(m.wo).toBe(true); const minha = s.teams[m.a].org ? m.sa! : m.sb!; expect(minha).toBe(0); } }
      expect(jogos).toBeGreaterThan(3);
    }
  });
  it('faltar gente ou improvisar enfraquece o time e gera aviso', () => {
    const s = carreira(), t = s.teams[s.orgTeams.lol!];
    escalarAuto(s, t);
    t.elenco = t.elenco.slice(0, 5); // só os titulares
    const cheio = forca(s, t);
    expect(avisoEscalacao(s, t)).toBeNull();
    const fora = t.elenco[4], papel = s.players[fora].role;
    s.players[fora].role = (papel + 1) % 5;
    expect(problemasEscalacao(s, t).fora).toHaveLength(1);
    const improvisado = forca(s, t);
    expect(improvisado).toBeLessThan(cheio - 0.8);
    s.players[fora].role = papel; t.elenco.pop();
    expect(forca(s, t)).toBeLessThan(cheio - 4);
    expect(avisoEscalacao(s, t)).toContain('4 de 5');
    // tirar um titular desloca a lista: os outros não viram "improvisados"
    t.elenco = [...t.elenco.slice(1)]; expect(problemasEscalacao(s, t).fora).toHaveLength(0);
  });
  it('a escala automática não tira o dono de uma função para tapar outra', () => {
    const s = carreira(), t = s.teams[s.orgTeams.lol!];
    const um = (r: number) => t.elenco.find(id => s.players[id].role === r)!;
    t.elenco = [um(1), um(2), um(3), um(4)];
    s.players[t.elenco[3]].ovr = 95;
    escalarAuto(s, t);
    expect(problemasEscalacao(s, t).fora).toHaveLength(0);
    expect(t.elenco).toHaveLength(4);
  });
  it('partida com um jogador só não quebra', () => {
    const s = carreira(), a = s.teams[s.orgTeams.cs2!], b = Object.values(s.teams).find(t => t.game === 'cs2' && !t.org)!;
    tira(s, a, a.elenco.length - 1);
    const m: any = { id: 'x', game: 'cs2', tor: '', st: 0, k: 'rr', rodada: 1, label: '', dia: 0, a: a.id, b: b.id, bo: 3 };
    simulaSerie(s, m, true);
    expect(Math.max(m.sa, m.sb)).toBe(2);
  });
});

describe('mensagens sobre quem saiu', () => {
  it('responder sobre jogador aposentado não quebra', () => {
    const s = carreira(), t = s.teams[s.orgTeams.lol!], [a, b] = t.elenco;
    const acoes = [{ id: 'conversar', txt: '' }];
    const dados = [{ conflito: [a, b] }, { sair: a }, { venda: { pid: a, comprador: Object.keys(s.teams)[0], oferta: 1000 } }, { pid: a }];
    const ms = dados.map(d => msg(s, { de: '', cargo: '', cat: 'jogo', titulo: 't', corpo: '', acoes, dados: d }));
    for (const id of [a]) { t.elenco = t.elenco.filter(x => x !== id); delete s.players[id]; }
    for (const m of ms) expect(resolver(s, m.id, 'conversar')).toContain('não está mais em atividade');
    expect(respostaVenda(s, { pid: a, comprador: 't1', oferta: 1 }, 'vender')).toBe('');
  });
  it('a aposentadoria encerra as decisões pendentes', () => {
    const s = carreira(), t = s.teams[s.orgTeams.lol!], [a, b] = t.elenco;
    const m = msg(s, { de: '', cargo: '', cat: 'jogo', titulo: 't', corpo: '', acoes: [{ id: 'x', txt: '' }], dados: { conflito: [a, b] } });
    s.players[b].idade = 40; aposentadorias(s);
    expect(m.resolvida).toBe('O jogador se aposentou.');
  });
});

describe('contraproposta de clube', () => {
  function comContra() {
    const s = carreira(), alvo = Object.values(s.players).find(p => p.game === 'lol' && p.teamId && !s.teams[p.teamId].org)!;
    s.org.caixa = 5e7; s.dia = 200;
    s.negs.push({ id: 'n1', pid: alvo.id, game: 'lol', etapa: 'clube', fee: 1000, sal: 1e6, anos: 2, papel: 'titular', resp: 0, pedido: 2000, time: alvo.teamId });
    const m = msg(s, { de: '', cargo: '', cat: 'jogo', titulo: 't', corpo: '', acoes: [{ id: 'aceitar', txt: '' }], dados: { neg: 'n1' } });
    return { s, m, n: s.negs[0], alvo };
  }
  it('não vale com a janela fechada nem se ele trocou de clube', () => {
    let c = comContra(); c.s.dia = 210; expect(janelaAberta(c.s)).toBe(false);
    expect(resolver(c.s, c.m.id, 'aceitar')).toContain('janela'); expect(c.n.etapa).toBe('cancelada'); expect(c.s.org.caixa).toBe(5e7);
    c = comContra(); c.alvo.teamId = null;
    expect(resolver(c.s, c.m.id, 'aceitar')).toContain('mudou de time');
    c = comContra(); resolver(c.s, c.m.id, 'aceitar'); expect(c.n.etapa).toBe('jogador');
  });
  it('tem prazo, inclusive as de saves antigos', () => {
    const { s, m, n } = comContra();
    while (s.dia < 210) { passo(s); if (temJogoOrgHoje(s)) jogarDia(s); }
    expect(m.resolvida).toBe('expirou'); expect(n.etapa).toBe('cancelada');
  });
});

it('proposta não aceita salário nem valor negativo, e comprar a casa em que já mora não é mudança', async () => {
  const { abrirNeg } = await import('../src/engine/mercado'); const { mudarSede } = await import('../src/engine/sede');
  const { novoEstado, assumirCarreira } = await import('../src/engine/org');
  const s = novoEstado(5, ['lol']); assumirCarreira(s, { nome: 'P', sigla: 'PPP', cor: '#fff', cenario: 'nova', regioes: { lol: 'CBLOL' }, times: {} });
  const livre = Object.values(s.players).find(p => !p.teamId)!;
  expect(abrirNeg(s, livre.id, { fee: 0, sal: -5, anos: 2, papel: 'titular' })).toMatch(/salário/);
  expect(abrirNeg(s, livre.id, { fee: 0, sal: NaN, anos: 2, papel: 'titular' })).toMatch(/salário/);
  s.org.caixa = 50_000_000; expect(mudarSede(s, s.sede.nivel, 'compra')).toBeNull(); expect(s.sede.mudancaAte).toBeUndefined();
  expect(mudarSede(s, 2, 'aluguel')).toBeNull(); expect(s.sede.mudancaAte).toBe(s.dia + 7);
});
