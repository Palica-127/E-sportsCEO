import { expect, it } from 'vitest';
import { novoEstado, assumirCarreira, opcoesDeTime } from '../src/engine/org';
import { passo, jogarDia } from '../src/engine/sim';
import { premiosDoJogador, titulosDoElenco, titulosDoJogador, titulosReais, trofeuDe } from '../src/engine/titulosReais';

it('títulos reais dos jogadores (Leaguepedia/BrasLOL) e soma no elenco', () => {
  const faker = titulosReais('lol', 'Faker');
  const n = (tp: string) => faker.filter(x => x.tp === tp).length;
  expect(n('Mundial')).toBe(6);
  expect(n('MSI')).toBe(2);
  expect(n('Liga')).toBe(10);
  expect(titulosReais('lol', 'NickQueNaoExiste')).toEqual([]);
  expect(trofeuDe('lol', 'Liga', 'LCK 2019 Spring')).toBe('/trofeus/LCK.png');
  expect(trofeuDe('cs2', 'Major')).toBe('/trofeus/cs2-B.png');

  const s = novoEstado(5, ['lol', 'cs2']);
  const tl = opcoesDeTime(s, 'lol', 'LCK', 'investidor')[0], tc = opcoesDeTime(s, 'cs2', 'AM', 'investidor')[0];
  assumirCarreira(s, { nome: 'Org', sigla: 'ORG', cor: '#fff', cenario: 'investidor', regioes: { lol: 'LCK', cs2: 'AM' }, times: { lol: tl.id, cs2: tc.id } });
  const p = Object.values(s.players).find(x => x.game === 'lol' && x.nick === 'Faker')!;
  expect(p).toBeTruthy();
  expect(titulosDoJogador(s, p).length).toBeGreaterThanOrEqual(18);
  expect(premiosDoJogador(p).length).toBeGreaterThan(0);
  const t1 = s.teams[p.teamId!];
  expect(titulosDoElenco(s, t1).total).toBeGreaterThanOrEqual(18);
  // jogador fictício não herda títulos reais
  const fict = Object.values(s.players).find(x => !x.real)!;
  expect(titulosDoJogador(s, fict).filter(x => !x.save)).toEqual([]);
  // títulos ganhos no save aparecem junto
  while (s.dia < 200) { const r = passo(s); if (r === 'jogo') jogarDia(s); }
  const campeao = Object.values(s.players).find(x => (x.hist ?? []).some(h => h.t.startsWith('🏆')));
  if (campeao) expect(titulosDoJogador(s, campeao).some(x => x.save && x.ano > 0)).toBe(true);
}, 300000);
