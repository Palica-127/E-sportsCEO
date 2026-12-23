import { describe, expect, it } from 'vitest';
import { novoEstado, assumirCarreira, opcoesDeTime, resolver, tickOrg } from '../src/engine/org';
import { contrapropostaRenovacao, DIA_LEMBRETE, DIA_PROPOSTA, minimoRenovacao, renovar } from '../src/engine/mercado';
import { titulares } from '../src/engine/world';
import { jogarDia, passo } from '../src/engine/sim';
import type { State } from '../src/engine/types';

const ANO = 2027;
// carreira assumida (LoL), um dia antes da janela das propostas; só o 1º titular tem contrato acabando
function estado(): { s: State; pid: string } {
  const s = novoEstado(5, ['lol']);
  const tl = opcoesDeTime(s, 'lol', 'CBLOL', 'crise')[0];
  assumirCarreira(s, { nome: 'Teste', sigla: 'TST', cor: '#3d8bff', cenario: 'crise', regioes: { lol: 'CBLOL' }, times: { lol: tl.id } } as any);
  s.fase = 'jogo'; s.org.caixa = 5_000_000;
  const t = s.teams[s.orgTeams.lol!];
  for (const id of t.elenco) s.players[id].contrato = ANO + 2;
  const p = titulares(s, t)[0];
  p.contrato = ANO; p.moral = 60;
  s.dia = DIA_PROPOSTA - 3;
  return { s, pid: p.id };
}
const avanca = (s: State, dias: number) => { for (let i = 0; i < dias; i++) { s.dia++; tickOrg(s); } };
const emails = (s: State, pid: string) => s.inbox.filter(m => m.dados?.renov?.pid === pid);

describe('proposta de renovação por e-mail', () => {
  it('chega uma vez só, ~3 meses antes, e o lembrete reaproveita o mesmo e-mail', () => {
    const { s, pid } = estado();
    avanca(s, 2);
    expect(emails(s, pid).length).toBe(0);
    avanca(s, 1);
    const m = emails(s, pid)[0];
    expect(m.acoes?.map(a => a.id)).toEqual(['aceitar', 'contra', 'recusar']);
    // no dia da proposta; depois o pedido muda com a moral dele e com o caixa da org
    expect(m.dados.renov.sal).toBeGreaterThanOrEqual(minimoRenovacao(s, s.players[pid]));
    avanca(s, 29);
    expect(emails(s, pid).length).toBe(1);
    // só titulares recebem
    const t = s.teams[s.orgTeams.lol!];
    expect(s.inbox.filter(x => x.dados?.renov).every(x => t.elenco.indexOf(x.dados.renov.pid) < 5)).toBe(true);
    s.dia = DIA_LEMBRETE - 1; avanca(s, 1);
    expect(emails(s, pid).length).toBe(1);
    expect(s.inbox[0].id).toBe(m.id);
    expect(m.titulo).toMatch(/Lembrete/);
  });

  it('aceitar renova com os valores do e-mail', () => {
    const { s, pid } = estado();
    avanca(s, 5);
    const m = emails(s, pid)[0];
    const { sal, anos } = m.dados.renov;
    resolver(s, m.id, 'aceitar');
    const p = s.players[pid];
    expect(p.contrato).toBe(ANO + anos);
    expect(p.sal).toBe(sal);
    expect(m.resolvida).toBe('aceitar');
    avanca(s, 10);
    expect(emails(s, pid).length).toBe(1);
  });

  it('recusar deixa o jogador sair de graça no fim da temporada', () => {
    const { s, pid } = estado();
    avanca(s, 5);
    const m = emails(s, pid)[0];
    resolver(s, m.id, 'recusar');
    const t = s.teams[s.orgTeams.lol!];
    expect(t.elenco.length).toBeGreaterThan(5); // tem reserva, então ele pode sair
    // até o fim da temporada (dia 340), pelo passo normal do jogo
    let guard = 0;
    while (s.dia % 364 < 341 && guard++ < 400) { const r = passo(s); if (r === 'jogo') jogarDia(s); }
    expect(s.players[pid].teamId).toBeNull();
    expect(t.elenco).not.toContain(pid);
    expect(emails(s, pid).length).toBe(1);
  });

  it('contraproposta: baixa demais ele pede mais; suficiente ele aceita', () => {
    const { s, pid } = estado();
    avanca(s, 5);
    const m = emails(s, pid)[0];
    const p = s.players[pid];
    const min = minimoRenovacao(s, p);
    const txt = contrapropostaRenovacao(s, m.id, Math.round(min * 0.8), 2);
    expect(txt).toMatch(/quer pelo menos/);
    expect(m.resolvida).toBeUndefined();
    const ok = contrapropostaRenovacao(s, m.id, Math.ceil(minimoRenovacao(s, p)) + 100, 2);
    expect(ok).toMatch(/renovou/);
    expect(p.contrato).toBe(ANO + 2);
    expect(m.resolvida).toMatch(/Contraproposta aceita/);
  });

  it('renovar pela ficha resolve o e-mail pendente', () => {
    const { s, pid } = estado();
    avanca(s, 5);
    const m = emails(s, pid)[0];
    const p = s.players[pid];
    expect(renovar(s, pid, Math.ceil(minimoRenovacao(s, p)) + 100, 1).ok).toBe(true);
    expect(m.resolvida).toMatch(/Renovou/);
  });
});
