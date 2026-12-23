// Fim de carreira: demissão pela diretoria e falência. As duas só acontecem depois de avisos por escrito e com
// tempo para reagir. Tudo é conferido uma vez por semana, no fechamento das contas.
import { ehDaOrg, novoId } from './world';
import { anoDe, fmtData, isOrg } from './sim';
import { custosFixos, folhaSemanal, moeda, movimenta, msg } from './org';
import { clamp } from './rng';
import type { Msg, State } from './types';

export const REGRAS_FIM = {
  carencia: 364,       // dias: na primeira temporada ninguém recebe ultimato
  confAviso: 30,       // confiança que gera o primeiro aviso
  confUltimato: 12,    // confiança que gera o ultimato
  confSalvo: 25,       // confiança que precisa ter até o fim do prazo
  semUltimato: 26,     // semanas de prazo do ultimato
  semLembrete: 6,      // semanas antes do fim do prazo em que o aviso é repetido
  semRenegocia: 8,     // semanas no vermelho até os credores oferecerem acordo
  semFinal: 16,        // semanas no vermelho até o último aviso
  semFalencia: 28,     // semanas no vermelho até a falência
  semLimpar: 4,        // semanas seguidas com caixa positivo que zeram a contagem
};
const R = REGRAS_FIM;

/** a confiança como aparece na tela. As regras comparam este mesmo número: quem vê 25% tem 25% */
export const confiancaPct = (s: State) => Math.round(s.diretoria.confianca);

const aviso = (s: State, m: Pick<Msg, 'titulo' | 'corpo' | 'cat'> & { de: string; cargo: string; tipo: string }) =>
  msg(s, { de: m.de, cargo: m.cargo, cat: m.cat, titulo: m.titulo, corpo: m.corpo, acoes: [{ id: 'ciente', txt: 'Entendi', tipo: 'bom' }], dados: { ultimato: m.tipo } });
const CONSELHO = { de: 'Conselho da diretoria', cargo: 'Diretoria', cat: 'diretoria' as const };
const FINANCEIRO = { de: 'Gerente financeiro', cargo: 'Finanças', cat: 'financas' as const };
const semanas = (dias: number) => Math.max(0, Math.ceil(dias / 7));

/** situação de risco para a tela: o que está acontecendo, quanto tempo resta e como sair */
export interface Risco { tipo: 'demissao' | 'falencia'; grave: boolean; semanas: number | null; titulo: string; txt: string }
export function riscos(s: State): Risco[] {
  const out: Risco[] = [], D = s.diretoria, v = s.vermelho;
  if (v) {
    const falta = R.semFalencia - v.sem;
    out.push({ tipo: 'falencia', grave: v.sem >= R.semFinal, semanas: falta, titulo: 'Risco de falência',
      txt: s.org.caixa < 0 ? `Caixa no vermelho há ${v.sem} semana${v.sem > 1 ? 's' : ''}. Com mais ${falta} assim, a organização quebra.` : `Caixa positivo de novo. Faltam ${R.semLimpar - v.bom} semana${R.semLimpar - v.bom > 1 ? 's' : ''} assim para sair do risco.` });
  }
  if (D.ultimato) out.push({ tipo: 'demissao', grave: true, semanas: semanas(D.ultimato.ate - s.dia), titulo: 'Seu cargo está em jogo',
    txt: `A confiança precisa chegar a ${R.confSalvo}% até ${fmtData(D.ultimato.ate, false)}. Hoje está em ${confiancaPct(s)}%.` });
  else if (confiancaPct(s) <= R.confAviso) out.push({ tipo: 'demissao', grave: false, semanas: null, titulo: 'Diretoria insatisfeita',
    txt: `Confiança em ${confiancaPct(s)}%. Se cair para ${R.confUltimato}% ou menos, vem um ultimato.` });
  return out;
}

const COMO_SUBIR = 'O que aumenta a confiança: chegar aos playoffs, ganhar títulos, conseguir o acesso, cumprir a meta da temporada e fechar o mês com lucro e caixa positivo.';

/** conferência semanal, logo depois do fechamento das contas */
export function vigiaSemanal(s: State) {
  if (s.fase !== 'jogo') return;
  contasDoMes(s);
  vigiaCaixa(s);
  if (!s.fim) vigiaConfianca(s);
}

/** "contas em dia aumentam nossa confiança": um mês de lucro com caixa positivo vale 1 ponto, até 60% */
function contasDoMes(s: State) {
  if (Math.floor(s.dia / 7) % 4 !== 0 || s.org.caixa <= 0) return;
  const mes = s.fin.slice(-4);
  if (mes.length === 4 && mes.reduce((a, f) => a + f.rec - f.desp, 0) > 0 && s.diretoria.confianca < 60) s.diretoria.confianca = clamp(s.diretoria.confianca + 1, 0, 60);
}

function vigiaConfianca(s: State) {
  const D = s.diretoria;
  if (D.ultimato) {
    if (confiancaPct(s) >= R.confSalvo) {
      delete D.ultimato; D.avisado = true;
      msg(s, { ...CONSELHO, titulo: 'Ultimato retirado', corpo: `A confiança voltou para ${confiancaPct(s)}%. Seu cargo está garantido por enquanto. Continue assim.` });
    } else if (s.dia >= D.ultimato.ate) encerra(s, 'demissao');
    else if (!D.ultimato.lembrou && D.ultimato.ate - s.dia <= R.semLembrete * 7) {
      D.ultimato.lembrou = true;
      aviso(s, { ...CONSELHO, tipo: 'demissao-lembrete', titulo: `Último aviso: ${semanas(D.ultimato.ate - s.dia)} semanas para reagir`,
        corpo: `O prazo do ultimato termina em ${fmtData(D.ultimato.ate)}. A confiança está em ${confiancaPct(s)}% e precisa chegar a ${R.confSalvo}%.\n\nSe não chegar, você será demitido e a carreira termina.\n\n${COMO_SUBIR}` });
    }
    return;
  }
  if (confiancaPct(s) >= R.confAviso + 10) { delete D.avisado; return; }
  if (confiancaPct(s) <= R.confUltimato && s.dia >= R.carencia) {
    D.ultimato = { desde: s.dia, ate: s.dia + R.semUltimato * 7 }; D.avisado = true;
    aviso(s, { ...CONSELHO, tipo: 'demissao', titulo: 'Ultimato da diretoria',
      corpo: `A confiança caiu para ${confiancaPct(s)}%. Você tem ${R.semUltimato} semanas, até ${fmtData(D.ultimato.ate)}, para levar a confiança a ${R.confSalvo}%.\n\nSe não conseguir, será demitido e a carreira termina.\n\n${COMO_SUBIR}` });
  } else if (confiancaPct(s) <= R.confAviso && !D.avisado) {
    D.avisado = true;
    aviso(s, { ...CONSELHO, tipo: 'demissao-aviso', titulo: 'A diretoria está insatisfeita',
      corpo: `A confiança caiu para ${confiancaPct(s)}%. Ainda não há prazo, mas se chegar a ${R.confUltimato}% ou menos daremos um ultimato${s.dia < R.carencia ? ' depois da primeira temporada' : ''}.\n\n${COMO_SUBIR}` });
  }
}

const DICAS_CAIXA = 'Como sair do vermelho: dispense ou venda quem ganha muito e não joga, aceite patrocínios, troque a sede por uma menor e segure as contratações.';

function vigiaCaixa(s: State) {
  if (s.org.caixa >= 0) {
    if (!s.vermelho) return;
    if (++s.vermelho.bom >= R.semLimpar) { delete s.vermelho; msg(s, { ...FINANCEIRO, titulo: 'Contas fora de perigo', corpo: `O caixa está positivo há ${R.semLimpar} semanas: ${moeda(s.org.caixa)}. O risco de falência acabou.` }); }
    return;
  }
  const v = (s.vermelho ??= { desde: s.dia, sem: 0, bom: 0 });
  v.sem++; v.bom = 0;
  if (v.sem === 1) aviso(s, { ...FINANCEIRO, tipo: 'falencia-aviso', titulo: 'Caixa no vermelho',
    corpo: `O caixa fechou a semana em ${moeda(s.org.caixa)}. Se ficar ${R.semFalencia} semanas no vermelho, a organização vai à falência.\n\n${DICAS_CAIXA}` });
  else if (v.sem === R.semRenegocia) ofertaAcordo(s);
  else if (v.sem === R.semFinal) aviso(s, { ...FINANCEIRO, tipo: 'falencia', titulo: `Risco de falência: ${R.semFalencia - v.sem} semanas`,
    corpo: `Já são ${v.sem} semanas no vermelho e o caixa está em ${moeda(s.org.caixa)}. Se continuar assim por mais ${R.semFalencia - v.sem} semanas, a organização quebra e a carreira termina.\n\n${DICAS_CAIXA}` });
  else if (v.sem === R.semFalencia - 4) aviso(s, { ...FINANCEIRO, tipo: 'falencia-lembrete', titulo: 'Último aviso: 4 semanas para a falência',
    corpo: `O caixa está em ${moeda(s.org.caixa)}. Basta voltar ao positivo por ${R.semLimpar} semanas para acabar com o risco.\n\n${DICAS_CAIXA}` });
  else if (v.sem >= R.semFalencia) encerra(s, 'falencia');
}

/** acordo com os credores, uma vez por carreira: a dívida vira parcelas e sobra um mês de fôlego */
export function valoresAcordo(s: State) {
  const folego = Math.round((folhaSemanal(s) + Object.values(custosFixos(s)).reduce((a, b) => a + b, 0)) * 4 / 1000) * 1000;
  const valor = Math.max(0, -s.org.caixa) + folego, n = 104;
  return { valor, semanas: n, parcela: Math.ceil(valor * 1.2 / n / 100) * 100 };
}
function ofertaAcordo(s: State) {
  if (s.acordo) return;
  const a = valoresAcordo(s);
  msg(s, { de: 'Credores', cargo: 'Renegociação', cat: 'financas', titulo: 'Proposta para renegociar a dívida',
    corpo: `A ${s.org.nome} está há ${s.vermelho!.sem} semanas no vermelho. Aceitamos transformar a dívida em parcelas e liberar um mês de fôlego: entram ${moeda(a.valor)} agora, pagos em ${a.semanas} parcelas semanais de ${moeda(a.parcela)} (20% de juros).\n\nA confiança da diretoria cai 8 pontos. O acordo só pode ser feito uma vez na carreira e vale por 21 dias.`,
    acoes: [{ id: 'aceitar', txt: 'Fechar o acordo', tipo: 'bom' }, { id: 'recusar', txt: 'Recusar', tipo: 'ruim' }], dados: { acordo: true, expira: s.dia + 21 } });
}
export function respostaAcordo(s: State, acao: string): string {
  if (acao !== 'aceitar') return 'Acordo recusado. A dívida continua no caixa.';
  if (s.acordo) return 'O acordo já foi usado.';
  const a = valoresAcordo(s);
  s.acordo = s.dia;
  movimenta(s, 'rec', 'Renegociação da dívida', a.valor);
  (s.emprestimos ??= []).push({ id: novoId(s, 'e'), banco: 'Credores', parcela: a.parcela, ate: s.dia + a.semanas * 7 });
  s.diretoria.confianca = clamp(s.diretoria.confianca - 8, 0, 100);
  return `Dívida renegociada. O caixa foi para ${moeda(s.org.caixa)} e a parcela é de ${moeda(a.parcela)} por semana.`;
}

/** acabou: o mundo fica guardado para a tela de resumo */
export function encerra(s: State, motivo: 'demissao' | 'falencia') {
  s.fim = { motivo, dia: s.dia, caixa: s.org.caixa, confianca: confiancaPct(s) };
  s.fase = 'fim';
}

export interface ResumoCarreira {
  temporadas: number; v: number; d: number; titulos: { ano: number; nome: string; game: State['jogos'][number]; elite: boolean }[]; vices: number;
  premios: { ano: number; nick: string; txt: string }[]; maiorCaixa: number | null; idolos: { pid: string; nick: string; game: State['jogos'][number]; titulos: number; anos: number }[];
}
/** trajetória do CEO, para a tela final */
export function resumoCarreira(s: State): ResumoCarreira {
  let v = 0, d = 0;
  for (const m of Object.values(s.matches)) if (m.sa != null && (isOrg(s, m.a) || isOrg(s, m.b))) { if (isOrg(s, m.a) === (m.sa > m.sb!)) v++; else d++; }
  const premios: ResumoCarreira['premios'] = [];
  for (const p of s.premiosAno ?? []) {
    if (p.mundial?.org) premios.push({ ano: p.ano, nick: p.mundial.nick, txt: 'Melhor do mundo' });
    if (p.mvp?.org) premios.push({ ano: p.ano, nick: p.mvp.nick, txt: `MVP · ${p.liga ?? ''}` });
    if (p.revelacao?.org) premios.push({ ano: p.ano, nick: p.revelacao.nick, txt: `Revelação · ${p.liga ?? ''}` });
  }
  const gente = [
    ...Object.values(s.players).map(p => ({ pid: p.id, nick: p.nick, game: p.game, titulos: p.titulosOrg ?? 0, anos: p.orgAnos ?? 0 })),
    ...(s.hall ?? []).filter(h => !s.players[h.pid]).map(h => ({ pid: h.pid, nick: h.nick, game: h.game, titulos: h.titulosOrg, anos: h.orgAnos })),
  ].filter(x => x.titulos || x.anos);
  const azul = (s.temporadas ?? []).map(t => t.caixa).filter(c => c > 0); // só anos fechados com caixa positivo
  return {
    temporadas: anoDe(s.dia) - anoDe(0) + 1, v, d,
    titulos: s.hist.filter(h => ehDaOrg(s, h)).map(h => ({ ano: h.ano, nome: h.nome, game: h.game, elite: h.kind !== 'd2' })),
    vices: s.hist.filter(h => ehDaOrg(s, h, 'vice')).length,
    premios, maiorCaixa: azul.length ? Math.max(...azul) : null,
    idolos: gente.sort((a, b) => b.titulos - a.titulos || b.anos - a.anos).slice(0, 5),
  };
}
