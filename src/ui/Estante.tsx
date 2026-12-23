// Estante de troféus no estilo do BrasLOL (prateleiras com troféu, ano e time), usada nas fichas de jogador e de time.
import type { GameId } from '../engine/games';
import { histJogo } from '../engine/historiaReal';
import { nomeTipo, PremioJog, tiposDoJogo, TituloJog, trofeuDe, trofeuPremio } from '../engine/titulosReais';
import './fichas.css';

export interface ItemEstante { ano: number | string; img: string; titulo: string; sub?: string; save?: boolean; vice?: boolean }

export function Prateleira({ rotulo, itens, vazio = 'Ainda vazia', grande }: { rotulo: string; itens: ItemEstante[]; vazio?: string; grande?: boolean }) {
  return (
    <div className="es-bloco">
      <div className={'es-rot' + (itens.length ? '' : ' zero')}><span>{rotulo}</span><b>{itens.length}</b></div>
      {itens.length > 0 ? (
        <div className={'es-prat' + (grande ? ' grande' : '')}>
          {itens.map((x, i) => (
            <div key={i} className={'es-tro' + (x.save ? ' save' : '') + (x.vice ? ' vice' : '')} title={x.titulo} role="img" aria-label={x.titulo}>
              <img src={x.img} alt="" loading="lazy" draggable={false} />
              <b>{x.ano}</b>
              {x.sub && <span>{x.sub}</span>}
            </div>
          ))}
        </div>
      ) : <div className="es-vazia">{vazio}</div>}
    </div>
  );
}

/** time curto para a legenda do troféu */
const curtoPadrao = (t: string) => /^SK Telecom/i.test(t) ? 'SKT' : t.replace(/\b(Esports|Gaming|e-?Sports|Team)\b/gi, '').replace(/\s+/g, ' ').trim() || t;

/** estante completa de um jogador: uma prateleira por tipo de título + prêmios individuais */
export function EstanteJogador({ g, titulos, premios, soCheias, sigla }: { g: GameId; titulos: TituloJog[]; premios: PremioJog[]; soCheias?: boolean; sigla?: (time: string) => string | undefined }) {
  const curto = (t: string) => sigla?.(t) ?? curtoPadrao(t);
  const tipos = tiposDoJogo(g);
  const outros = [...new Set(titulos.map(x => x.tp))].filter(tp => !tipos.some(t => t.tp === tp)).map(tp => ({ tp, nome: tp }));
  const linhas = [...tipos, ...outros].map(({ tp, nome }) => ({
    nome, itens: titulos.filter(x => x.tp === tp).map(x => ({ ano: x.ano, img: trofeuDe(g, tp, x.nome), titulo: `${x.nome}${x.time ? ' · ' + x.time : ''}${x.save ? ' (nesta carreira)' : ''}`, sub: x.time ? curto(x.time) : undefined, save: x.save })),
  }));
  const ind = premios.map(x => ({ ano: x.ano, img: trofeuPremio(x.nome), titulo: `${x.nome} ${x.ano}${x.save ? ' (nesta carreira)' : ''}`, sub: x.nome.replace(/^MVP · /, '').replace(/ · .*$/, '').slice(0, 18), save: x.save }));
  const vis = soCheias ? linhas.filter(l => l.itens.length) : linhas;
  return (
    <div className="es-lista">
      {vis.map(l => <Prateleira key={l.nome} rotulo={l.nome} itens={l.itens} />)}
      {(!soCheias || ind.length > 0) && <Prateleira rotulo="Prêmios individuais" itens={ind} />}
      {soCheias && !vis.length && !ind.length && <div className="es-vazia">Nenhum título ainda. A estante enche com os títulos reais e com os conquistados nesta carreira.</div>}
    </div>
  );
}

/** placas com troféu e número (cabeçalho das fichas) */
export function PlacasTrofeu({ g, cont, extra, soHistoria }: { g: GameId; cont: Record<string, number>; extra?: { n: number | string; rot: string }[]; soHistoria?: boolean }) {
  // soHistoria: só os tipos da história real do jogo (ficha do time) e os que têm algum título
  const base = Object.keys(histJogo(g)?.tipos ?? {});
  const tipos = tiposDoJogo(g).filter(t => cont[t.tp] || (t.tp !== 'Torneio' && (!soHistoria || base.includes(t.tp))));
  return (
    <div className="es-placas">
      {tipos.map(t => (
        <div key={t.tp} className={'es-placa' + (cont[t.tp] ? ' on' : '')} title={nomeTipo(g, t.tp)}>
          <img src={trofeuDe(g, t.tp)} alt="" draggable={false} />
          <b>{cont[t.tp] ?? 0}</b><small>{t.nome}</small>
        </div>
      ))}
      {extra?.map(x => <div key={x.rot} className="es-placa txt on"><b>{x.n}</b><small>{x.rot}</small></div>)}
    </div>
  );
}

export const contaTipos = (l: { tp: string }[]) => l.reduce<Record<string, number>>((a, x) => ((a[x.tp] = (a[x.tp] ?? 0) + 1), a), {});

/** lista de títulos agrupada por ano (mais recente primeiro) */
export function TitulosPorAno({ g, titulos, premios }: { g: GameId; titulos: TituloJog[]; premios: PremioJog[] }) {
  const anos = new Map<number, { img: string; txt: string; sub?: string; save: boolean }[]>();
  const add = (a: number, x: { img: string; txt: string; sub?: string; save: boolean }) => (anos.get(a) ?? anos.set(a, []).get(a)!).push(x);
  for (const t of titulos) add(t.ano, { img: trofeuDe(g, t.tp, t.nome), txt: t.nome, sub: [nomeTipo(g, t.tp), t.time].filter(Boolean).join(' · '), save: t.save });
  for (const p of premios) add(p.ano, { img: trofeuPremio(p.nome), txt: p.nome, sub: 'Prêmio individual', save: p.save });
  const lista = [...anos.entries()].sort((a, b) => b[0] - a[0]);
  if (!lista.length) return <p className="mut">Nenhum título registrado.</p>;
  return (
    <div className="es-anos">
      {lista.map(([a, xs]) => (
        <div key={a} className="es-ano">
          <b className="y">{a || '—'}</b>
          <div>{xs.map((x, i) => (
            <div key={i} className="es-ano-i">
              <img src={x.img} alt="" loading="lazy" />
              <span><b>{x.txt}</b>{x.save && <em className="chip2 ok">nesta carreira</em>}{x.sub && <small>{x.sub}</small>}</span>
            </div>
          ))}</div>
        </div>
      ))}
    </div>
  );
}
