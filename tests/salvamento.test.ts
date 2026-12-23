import { beforeEach, describe, expect, it, vi } from 'vitest';
import { compressToUTF16 } from 'lz-string';
import { novoEstado, assumirCarreira, opcoesDeTime } from '../src/engine/org';

const KEY = 'esportsceo-v2';
const mem = new Map<string, string>();
let limite = Infinity;
const usado = () => [...mem].reduce((a, [k, v]) => a + k.length + v.length, 0);
(globalThis as any).localStorage = {
  get length() { return mem.size; }, key: (i: number) => [...mem.keys()][i] ?? null, getItem: (k: string) => mem.get(k) ?? null, removeItem: (k: string) => { mem.delete(k); },
  setItem: (k: string, v: string) => { if (usado() - (mem.get(k)?.length ?? 0) + v.length > limite) throw new Error('QuotaExceededError'); mem.set(k, v); },
};
(globalThis as any).window = globalThis;
(globalThis as any).addEventListener = () => {};

function carreira(dia = 0) {
  const s = novoEstado(5, ['lol', 'cs2']);
  const times = { lol: opcoesDeTime(s, 'lol', 'CBLOL', 'crise')[0].id, cs2: opcoesDeTime(s, 'cs2', 'AM', 'crise')[0].id };
  assumirCarreira(s, { nome: 'Guarda FC', sigla: 'GUA', cor: '#fff', cenario: 'crise', regioes: { lol: 'CBLOL', cs2: 'AM' }, times });
  s.dia = dia;
  return s;
}
const bom = compressToUTF16(JSON.stringify(carreira(3)));
/** abre uma "aba": módulo novo, mesmo localStorage */
async function aba() { vi.resetModules(); return import('../src/store'); }
const diaSalvo = async () => (await aba()).getState()?.dia;
beforeEach(() => { mem.clear(); limite = Infinity; });

describe('nunca perder a carreira', () => {
  it('aba parada não grava por cima e a atrasada recebe aviso', async () => {
    mem.set(KEY, bom);
    const A = await aba(), B = await aba();
    A.act(s => { s.dia = 300; }); A.salvarAgora();
    B.salvarAgora(); // fechou sem mexer
    expect(await diaSalvo()).toBe(300);
    B.act(s => { s.org.fas++; }); B.salvarAgora();
    expect(B.getProblema()).toBe('outra-aba');
    expect(await diaSalvo()).toBe(300);
    B.abrirSalva();
    expect(B.getState()!.dia).toBe(300); expect(B.getProblema()).toBeNull();
    B.act(s => { s.dia = 301; }); B.salvarAgora();
    expect(await diaSalvo()).toBe(301);
  });
  it('save ilegível fica guardado à parte, mesmo depois de começar outra carreira', async () => {
    const ruim = bom.slice(0, bom.length / 2);
    mem.set(KEY, ruim);
    const A = await aba();
    expect(A.getState()).toBeNull(); expect(A.naoAbriu).toBe('ilegivel');
    A.setState(carreira(1)); A.salvarAgora();
    expect(await diaSalvo()).toBe(1);
    expect(A.copias().map(c => [c.motivo, A.textoDaCopia(c.chave)])).toEqual([['ilegivel', ruim]]);
  });
  it('armazenamento cheio avisa e mantém o save anterior', async () => {
    mem.set(KEY, bom);
    const A = await aba();
    limite = 1000;
    A.act(s => { s.dia = 40; }); A.salvarAgora();
    expect(A.getProblema()).toBe('cheio'); expect(mem.get(KEY)).toBe(bom);
    limite = Infinity; A.act(s => { s.dia = 41; }); A.salvarAgora();
    expect(A.getProblema()).toBeNull(); expect(await diaSalvo()).toBe(41);
  });
  it('trocar de carreira guarda a anterior com o que ainda não tinha sido gravado', async () => {
    mem.set(KEY, bom);
    const A = await aba();
    A.act(s => { s.dia = 77; });
    expect(A.trocarCarreira(carreira(5))).toBe(true);
    expect(await diaSalvo()).toBe(5);
    const c = A.copias(); expect(c).toHaveLength(1);
    const { lerCarreira } = await import('../src/carreira');
    const r = lerCarreira(A.textoDaCopia(c[0].chave)!);
    expect('ok' in r && r.ok.dia).toBe(77);
    limite = usado(); // sem espaço para a cópia: não troca
    A.act(s => { s.dia = 6; });
    expect(A.trocarCarreira(null)).toBe(false); expect(A.getState()!.dia).toBe(6);
  });
  it('depois de um erro de tela não grava mais', async () => {
    mem.set(KEY, bom);
    const A = await aba();
    A.act(s => { s.dia = 9; }); A.suspenderSalvamento(); A.salvarAgora();
    expect(mem.get(KEY)).toBe(bom);
  });
  it('conferência de arquivo recusa o que não abre e aceita o bom sem alterar', async () => {
    const { confereCarreira } = await import('../src/carreira');
    const s = carreira(3);
    for (const x of ['', 'abc', '{"v":3}', JSON.stringify({ ...s, players: {} }), JSON.stringify({ ...s, orgTeams: {} }), JSON.stringify(s).slice(0, 5000)]) expect(confereCarreira(x)).toEqual({ erro: 'danificado' });
    expect(confereCarreira('{"v":2}')).toEqual({ erro: 'antigo' });
    const r = confereCarreira(JSON.stringify(s));
    expect('ok' in r && r.ok.dia).toBe(3);
  });
});
