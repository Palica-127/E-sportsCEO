import { describe, expect, it } from 'vitest';
import { GAMES, GAME_IDS, regioes, type GameId } from '../src/engine/games';
import { novoEstado, assumirCarreira, opcoesDeTime, resolver, tetoFas } from '../src/engine/org';
import { jogarDia, passo, proximosJogosOrg, temJogoOrgHoje } from '../src/engine/sim';
import { EVENTOS_DIAS, agendarEvento, animo, publicoPrevisto } from '../src/engine/marca';
import { abrirNeg, cobraPromessas, convidarRosto, dispensar, exigenciasRosto, minimoRenovacao, pedidoSalario, prometerChances, renovar, respostaVenda } from '../src/engine/mercado';
import { construir, mudarSede, trocarKit } from '../src/engine/sede';
import { contratarStaff, demitirStaff } from '../src/engine/staff';
import type { Cenario, State } from '../src/engine/types';

function carreira(cen: Cenario = 'investidor', jogos: GameId[] = ['lol', 'cs2'], seed = 4) {
  const s = novoEstado(seed, jogos), reg: any = {}, times: any = {};
  for (const g of jogos) { reg[g] = regioes(g)[0].id; times[g] = opcoesDeTime(s, g, reg[g], cen)[0].id; }
  assumirCarreira(s, { nome: 'Cofre FC', sigla: 'COF', cor: '#fff', cenario: cen, regioes: reg, times });
  return s;
}
const dia = (s: State) => { passo(s); if (temJogoOrgHoje(s)) jogarDia(s); };

describe('extrato', () => {
  it('o caixa muda exatamente o que o extrato diz, com todo tipo de gasto na semana', () => {
    const s = carreira(); s.org.caixa = 5e7;
    let caixa = s.org.caixa, somas = 0;
    const t = s.teams[s.orgTeams.lol!];
    const vende = () => { const c = Object.values(s.teams).find(x => x.game === 'lol' && !x.org && x.tier === 1)!; expect(respostaVenda(s, { pid: t.elenco[0], comprador: c.id, oferta: 777000 }, 'vender')).toContain('vendido'); };
    const acoes: (() => unknown)[] = [
      () => construir(s, 'lazer'), () => mudarSede(s, 3, 'compra'), () => trocarKit(s, 'lol'), () => trocarKit(s, 'cs2'),
      () => { const x = s.staffPool.find(x => x.cargo === 'social') ?? s.staffPool.find(x => x.cargo === 'nutricionista')!; contratarStaff(s, x.id); }, () => demitirStaff(s, Object.keys(s.staff)[0]),
      () => dispensar(s, t.elenco[6]),
      () => { const j = proximosJogosOrg(s, 40).find(x => x.dia > s.dia)!; agendarEvento(s, j.id, 'bar', 40); },
      () => { const p = Object.values(s.players).find(p => p.game === 'cs2' && !p.teamId)!; abrirNeg(s, p.id, { fee: 0, sal: pedidoSalario(s, p) * 3, anos: 2, papel: 'titular' }); },
    ];
    while (s.dia < 63) {
      dia(s); if (s.dia === 5) vende(); if (s.dia > 14) acoes.shift()?.();
      if (s.dia % 7 === 0) { const f = s.fin[s.fin.length - 1]; somas++; /* fechamento: tudo até aqui está no extrato */
        const agora = Object.values(s.finSemana.rec).reduce((a, b) => a + b, 0) - Object.values(s.finSemana.desp).reduce((a, b) => a + b, 0);
        expect(Math.round(f.caixa - caixa)).toBe(Math.round(f.rec - f.desp)); expect(Math.round(s.org.caixa - f.caixa)).toBe(Math.round(agora)); caixa = f.caixa; }
      if (s.dia === 12) for (const m of s.inbox) if (m.acoes && !m.resolvida) resolver(s, m.id, m.acoes[0].id);
    }
    expect(somas).toBeGreaterThan(6);
    expect(s.finUltima).toBeTruthy();
  });
  it('save antigo no meio da semana não conta a premiação duas vezes', () => {
    const s = carreira(); s.dia = 3; s.org.caixa = 1_000_000; s.finSemana = { rec: { 'Premiações': 500_000 }, desp: { Eventos: 100_000 } };
    const f0 = s.org.caixa; while (s.dia < 7) dia(s);
    const f = s.fin[s.fin.length - 1];
    expect(Math.round(f.caixa - f0)).toBe(Math.round(f.rec - 500_000 - (f.desp - 100_000)));
  });
});

describe('eventos', () => {
  it('um por mês, e o público cansa', () => {
    const s = carreira(); s.org.caixa = 5e7; s.org.rep = 60;
    while (s.dia < 13) dia(s);
    let n = 0;
    for (const j of proximosJogosOrg(s, 40)) if (j.dia > s.dia && !agendarEvento(s, j.id, 'ginasio', 120)) n++;
    expect(n).toBeGreaterThan(0); expect(n).toBeLessThanOrEqual(3);
    const js = proximosJogosOrg(s, 40), ult = Math.max(...s.marca!.eventos.map(e => e.dia));
    expect(animo(s, ult + 7)).toBeLessThan(0.65); expect(animo(s, ult + 60)).toBe(1); expect(EVENTOS_DIAS).toBe(28);
    const j = js[js.length - 1];
    const cansado = publicoPrevisto(s, j.id, 'arena', 160); s.marca!.eventos = []; expect(publicoPrevisto(s, j.id, 'arena', 160)).toBeGreaterThanOrEqual(cansado);
  });
});

describe('contratos e promessas', () => {
  it('não dá para renovar sem fim', () => {
    const s = carreira(), p = s.players[s.teams[s.orgTeams.lol!].elenco[0]]; p.contrato = 2027;
    const sal = minimoRenovacao(s, p) * 2;
    expect(renovar(s, p.id, sal, 3).ok).toBe(true); expect(p.contrato).toBe(2030);
    const moral = p.moral;
    for (let i = 0; i < 10; i++) expect(renovar(s, p.id, sal, 3).ok).toBe(false);
    expect(p.contrato).toBe(2030); expect(p.moral).toBe(moral);
    p.contrato = 2027; expect(renovar(s, p.id, sal, 50).ok).toBe(false);
  });
  it('promessa vale uma vez e é cobrada', () => {
    const s = carreira(), t = s.teams[s.orgTeams.lol!], p = s.players[t.elenco[t.elenco.length - 1]];
    p.ovr = 50; p.moral = 50;
    prometerChances(s, p.id); expect(p.moral).toBe(60);
    prometerChances(s, p.id); expect(p.moral).toBe(60);
    while (s.dia < 90 && p.prometido) dia(s);
    expect(p.prometido).toBeUndefined();
    expect(s.inbox.some(m => m.titulo === `${p.nick} cobra a promessa`)).toBe(true);
    // cumprida: sem cobrança
    const s2 = carreira(), q = s2.players[s2.teams[s2.orgTeams.lol!].elenco[0]]; prometerChances(s2, q.id);
    while (s2.dia < 90 && q.prometido) dia(s2);
    expect(s2.inbox.some(m => m.titulo.includes('cobra a promessa'))).toBe(false);
    // promessa de save antigo, sem registro: some sem punição
    const v = s2.players[s2.teams[s2.orgTeams.lol!].elenco[1]]; v.prometido = s2.dia; const mo = v.moral; cobraPromessas(s2, () => { throw new Error('não era para cobrar'); }); expect(v.moral).toBe(mo);
  });
  it('o Rosto da Org ganha o extra de 20% uma vez só', () => {
    const s = carreira(); s.org.caixa = 9e8; s.org.rep = 100; s.sede.nivel = 3; for (const x of Object.values(s.staff)) x.nota = 90;
    const p = Object.values(s.players).filter(p => p.game === 'lol' && p.teamId && !s.teams[p.teamId].org).sort((a, b) => b.ovr - a.ovr).find(p => exigenciasRosto(s, 'lol', p).every(e => e.ok))!;
    const ped = pedidoSalario(s, p);
    expect(convidarRosto(s, 'lol', p.id)).toBeNull();
    s.negs[0].fee = 1e8;
    while (s.dia < 11 && !s.rosto.lol) { dia(s); for (const m of s.inbox) if (m.dados?.neg && !m.resolvida) resolver(s, m.id, 'aceitar'); }
    expect(s.rosto.lol).toBe(p.id); expect(p.sal).toBeLessThanOrEqual(ped * 1.21);
  });
});

describe('sem dinheiro infinito', () => {
  it('oito jogos, CEO que aceita tudo: seguidores respeitam o teto e o caixa fica longe do bilhão', () => {
    const s = carreira('investidor', GAME_IDS, 6);
    while (s.dia < 364 * 3) { dia(s); for (const m of s.inbox) if (m.acoes && !m.resolvida) resolver(s, m.id, m.dados?.venda ? 'recusar' : m.acoes[0].id); }
    expect(s.org.fas).toBeLessThan(tetoFas(s) * 1.01);
    expect(s.org.caixa).toBeLessThan(1.2e8); expect(s.org.caixa).toBeGreaterThan(0);
  }, 180000);
  it('save antigo com seguidores estourados volta ao normal aos poucos', () => {
    const s = carreira(); s.org.fas = 9e8;
    for (let i = 0; i < 7 * 10; i++) dia(s);
    expect(s.org.fas).toBeLessThan(9e8 * 0.75); expect(GAMES.lol).toBeTruthy();
  });
});
