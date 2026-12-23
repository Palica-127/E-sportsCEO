import { describe, expect, it } from 'vitest';
import NOMES from '../src/data/nomes.json';
import { GAMES, rawLeagues } from '../src/engine/games';
import { novoEstado, assumirCarreira, opcoesDeTime } from '../src/engine/org';
import { jogarDia, passo, temJogoOrgHoje } from '../src/engine/sim';
import { completaElenco, natCluster } from '../src/engine/world';

function mundo() {
  const s = novoEstado(21, ['lol', 'cs2']);
  assumirCarreira(s, { nome: 'Futuro FC', sigla: 'FUT', cor: '#fff', cenario: 'crise', regioes: { lol: 'CBLOL', cs2: 'AM' }, times: { lol: opcoesDeTime(s, 'lol', 'CBLOL', 'crise')[0].id, cs2: opcoesDeTime(s, 'cs2', 'AM', 'crise')[0].id } });
  return s;
}
// ninguém responde às mensagens aqui: caixa e confiança ficam firmes para a carreira não acabar no meio do teste
const ate = (s: any, d: number) => { while (s.dia < d && !s.fim) { s.org.caixa = Math.max(s.org.caixa, 1e6); s.diretoria.confianca = 60; passo(s); if (temJogoOrgHoje(s)) jogarDia(s); } };

describe('nova geração', () => {
  it('cada virada repõe quem saiu com jovens de 16 a 18, com nick inédito', () => {
    const s = mundo(), n0 = Object.keys(s.players).length, antes = new Set(Object.keys(s.players));
    ate(s, 364 * 3);
    const novos = Object.values(s.players).filter(p => !antes.has(p.id));
    expect(novos.length).toBeGreaterThan(30);
    expect(Math.abs(Object.keys(s.players).length - n0)).toBeLessThan(n0 * 0.03);
    const reais = new Set(Object.values(rawLeagues('lol')).concat(Object.values(rawLeagues('cs2'))).flatMap(l => [...l.t1, ...l.t2]).flatMap(t => (t.p ?? []).filter(Boolean).map(p => String(p[0]).toLowerCase())));
    for (const p of novos) { expect(p.real).toBe(false); expect(reais.has(p.nick.toLowerCase())).toBe(false); }
    for (const g of s.jogos) { const ns = Object.values(s.players).filter(p => p.game === g && !p.real).map(p => p.nick.toLowerCase()); expect(new Set(ns).size).toBe(ns.length); }
    // o banco dos times da Coreia é da Coreia (ou vizinhos previstos), não de brasileiros
    const kr = NOMES.pesos[natCluster('lol', 'LCK') as 'KR'];
    for (const p of novos) if (p.teamId && s.teams[p.teamId].region === 'LCK' && !(p.hist ?? []).length) expect(Object.keys(kr)).toContain(p.nat!.toUpperCase());
  }, 60000);
  it('save que já perdeu gente se recupera', () => {
    const s = mundo();
    ate(s, 330);
    for (const p of Object.values(s.players)) if (!p.teamId || (p.idade <= 20 && !s.teams[p.teamId].org)) { const t = s.teams[p.teamId ?? '']; if (t) t.elenco = t.elenco.filter(x => x !== p.id); delete s.players[p.id]; }
    const vazio = Object.keys(s.players).length;
    ate(s, 341 + 364);
    expect(Object.keys(s.players).length).toBeGreaterThan(vazio * 1.2);
    for (const t of Object.values(s.teams)) if (!t.org) expect(new Set(t.elenco.map(id => s.players[id].role)).size).toBe(GAMES[t.game].roles.length);
  }, 60000);
  it('time sem agente livre disponível cria um jovem da região, não um brasileiro', () => {
    const s = mundo(), t = Object.values(s.teams).find(x => x.region === 'LPL')!;
    for (const p of Object.values(s.players)) if (!p.teamId) delete s.players[p.id];
    const sai = t.elenco.splice(0, 1)[0], r = s.players[sai].role; t.elenco = t.elenco.filter(id => s.players[id].role !== r);
    completaElenco(s, t);
    const novo = t.elenco.map(id => s.players[id]).find(p => p.role === r)!;
    expect(Object.keys(NOMES.pesos.CN)).toContain(novo.nat!.toUpperCase());
  });
});
