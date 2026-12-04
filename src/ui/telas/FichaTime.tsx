// Ficha do time (modelo do BrasLOL): elenco + técnico, estante de títulos (história real + save), histórico e liga.
import { CSSProperties, useState } from 'react';
import { GAMES } from '../../engine/games';
import { fotoTecnico, histJogo, tecnicoReal, titulosDoTime, Titulo } from '../../engine/historiaReal';
import { notaVista } from '../../engine/mercado';
import { anoDe, ligaDoTime, tabelaTorneio, torneioDaLiga } from '../../engine/sim';
import { tecnicoDe } from '../../engine/staff';
import { forca, reservas, titulares } from '../../engine/world';
import { useGame } from '../../store';
import { Crest, Flag, NomeTime, Panel, Retrato, RetratoJogador, RetratoStaff, Ult } from '../common';
import { irPara } from '../nav';
import { CartaJogador } from '../Carta';
import { PlacasTrofeu, Prateleira } from '../Estante';
import { tiposDoJogo, titulosDoElenco, titulosDoJogador, trofeuDe } from '../../engine/titulosReais';

const idadeDe = (nasc?: string | null) => {
  if (!nasc || !/^\d{4}-\d\d-\d\d/.test(nasc)) return null;
  const n = new Date(nasc + 'T00:00:00Z'), h = new Date();
  return h.getUTCFullYear() - n.getUTCFullYear() - (h.getUTCMonth() * 31 + h.getUTCDate() < n.getUTCMonth() * 31 + n.getUTCDate() ? 1 : 0);
};

export function FichaTime({ id }: { id: string }) {
  const s = useGame()!;
  const t = s.teams[id];
  const [aba, setAba] = useState<'elenco' | 'titulos' | 'hist' | 'liga'>('elenco');
  if (!t) return <Panel title="Time"><p className="mut">Time não encontrado.</p></Panel>;
  const g = t.game, def = GAMES[g], h = histJogo(g);
  const { titulos, vices } = titulosDoTime(s, t);
  const liga = ligaDoTime(s, t.id);
  const tiposOrd = h ? Object.keys(h.tipos) : [...new Set(titulos.map(x => x.tp))];
  const cont = (tp: string, l: Titulo[]) => l.filter(x => x.tp === tp).length;
  const outros = [...new Set(titulos.map(x => x.tp))].filter(x => !tiposOrd.includes(x));
  const contT: Record<string, number> = {};
  for (const x of titulos) contT[x.tp] = (contT[x.tp] ?? 0) + 1;
  const el = titulosDoElenco(s, t);
  const tec = t.org ? tecnicoDe(s, g)?.nome : tecnicoReal(t)?.nick;
  return (
    <div className="ficha-time" style={{ '--g': def.cor, '--tc': t.org ? s.org.cor : t.cor } as CSSProperties}>
      <div className="tabs">{([['elenco', 'Elenco'], ['titulos', 'Títulos'], ['hist', 'Histórico'], ['liga', 'Liga']] as const).map(([k, n]) => <button key={k} className={aba === k ? 'on' : ''} onClick={() => setAba(k)}>{n}</button>)}</div>
      <div className="ft-top ft2">
        <Crest s={s} team={t} size={104} link={false} />
        <div className="ft-meio">
        <div className="ft-nome">
          <h2>{t.nome}{t.org && <span className="chip2 ok">SUA ORG</span>}</h2>
          <small><span className="gtag">{def.curto}</span> {liga?.nome ?? t.region}{t.tier === 2 ? ' · 2ª divisão' : ''} · força {Math.round(forca(s, t))}</small>
          {tec && <small>Técnico: <b style={{ color: 'var(--txt)' }}>{tec}</b></small>}
          <div className="ft-ult"><Ult r={t.ult} /></div>
        </div>
        <PlacasTrofeu g={g} cont={contT} soHistoria />
        </div>
        <div className="ft-kv">
          <div><small>Vices</small><b>{vices.length}</b></div>
          <div><small>Títulos do elenco</small><b>{el.total}</b></div>
          <div><small>Campeões no elenco</small><b>{el.jogadores.length}</b></div>
          <div><small>Títulos no save</small><b>{titulos.filter(x => x.save).length}</b></div>
        </div>
      </div>

      {aba === 'elenco' && <Elenco id={id} />}

      {aba === 'titulos' && (
        <div className="ft-tgrid">
          <div>
            <Panel ico="trofeu" title="Estante de troféus">
              <div className="es-sub">Campeão</div>
              {[...tiposOrd, ...outros].map(tp => (
                <Prateleira key={tp} rotulo={h?.tipos[tp] ?? tp} itens={titulos.filter(x => x.tp === tp).slice().reverse().map(x => ({ ano: x.ano, img: trofeuDe(g, tp, x.nome), titulo: x.nome + (x.vice ? ` · final contra ${x.vice}` : '') + (x.save ? ' (no save)' : ''), sub: g === 'lol' && tp === 'Liga' ? x.nome.split(' ')[0] : undefined, save: x.save }))} />
              ))}
              {vices.length > 0 && <>
                <div className="es-sub">Vice</div>
                {[...tiposOrd, ...outros].filter(tp => tp !== 'Liga' && cont(tp, vices)).map(tp => (
                  <Prateleira key={tp} rotulo={h?.tipos[tp] ?? tp} itens={vices.filter(x => x.tp === tp).slice().reverse().map(x => ({ ano: x.ano, img: trofeuDe(g, tp, x.nome), titulo: `Vice · ${x.nome} · campeão ${x.campeao}`, vice: true, save: x.save }))} />
                ))}
              </>}
              <p className="mut" style={{ marginTop: 4, fontSize: 12 }}>Troféus com borda verde foram conquistados no seu save. Os demais são a história real do time (nomes antigos da organização contam).</p>
            </Panel>
          </div>
          <div>
            <Panel ico="trofeu" title="Títulos dos jogadores do elenco">
              {el.jogadores.length === 0 ? <p className="mut">Nenhum jogador do elenco atual tem título registrado.</p> : (
                <>
                  <PlacasTrofeu g={g} cont={el.porTipo} extra={[{ n: el.total, rot: 'Total' }]} />
                  <div className="ft-campeoes">
                    {el.jogadores.map(j => {
                      const pl = s.players[j.pid];
                      const porTp = tiposDoJogo(g).map(x => ({ ...x, n: j.tit.filter(y => y.tp === x.tp).length })).filter(x => x.n);
                      return (
                        <button key={j.pid} className="ft-camp" onClick={() => irPara('perfil', j.pid)}>
                          <span className="ft-camp-n"><b>{j.nick}</b><small>{pl ? def.roleNomes[pl.role] : ''}</small></span>
                          <span className="ft-camp-t">{porTp.map(x => <span key={x.tp} title={x.nome}><img src={trofeuDe(g, x.tp)} alt="" />{x.n}</span>)}</span>
                          <b className="ft-camp-tot">{j.total}</b>
                        </button>
                      );
                    })}
                  </div>
                  <p className="mut" style={{ marginTop: 8, fontSize: 12 }}>Soma dos títulos de cada jogador em toda a carreira (por qualquer time), mais os ganhos no save.</p>
                </>
              )}
            </Panel>
            {titulos.length > 0 && <Panel title="Detalhes dos títulos">
              <div className="ft-det">
                {titulos.map((x, i) => (
                  <div key={i} className="ft-tit">
                    <span className="y">{x.ano}</span>
                    <span><b>{x.nome}</b>{x.vice && <small> · final contra {x.vice}</small>}{x.save && <em className="chip2 ok">save</em>}
                      {x.r?.length ? <small className="mut"><br />{x.r.join(', ')}{x.mvp ? ` · MVP ${x.mvp}` : ''}</small> : x.mvp ? <small className="mut"><br />MVP {x.mvp}</small> : null}</span>
                  </div>
                ))}
              </div>
            </Panel>}
          </div>
        </div>
      )}

      {aba === 'hist' && <Historico titulos={titulos} vices={vices} />}

      {aba === 'liga' && <Liga id={id} />}
    </div>
  );
}

function Elenco({ id }: { id: string }) {
  const s = useGame()!;
  const t = s.teams[id], def = GAMES[t.game];
  const tit = titulares(s, t), res = reservas(s, t);
  const tec = t.org ? null : tecnicoReal(t);
  const tecOrg = t.org ? tecnicoDe(s, t.game) : undefined;
  const Card = ({ p, i }: { p: (typeof tit)[number]; i?: number }) => {
    const n = titulosDoJogador(s, p).length;
    return <CartaJogador s={s} p={p} roleIdx={i} nota={notaVista(s, p).txt} onClick={() => irPara('perfil', p.id)}
      selo={n ? <span className="ct-tit" title={`${n} título${n > 1 ? 's' : ''} na carreira`}><img src={trofeuDe(t.game, 'Liga')} alt="" />{n}</span> : undefined}
      rodape={<small className="ct-sub">{p.idade} anos{p.nome ? ` · ${p.nome}` : ''}</small>} />;
  };
  return (
    <>
      <Panel title="Titulares"><div className="ft-elenco cartas">{tit.map((p, i) => <Card key={p.id} p={p} i={i} />)}</div></Panel>
      <div className="two">
        <Panel title="Reservas">{res.length ? <div className="ft-elenco cartas sm">{res.map(p => <Card key={p.id} p={p} />)}</div> : <p className="mut">Sem reservas.</p>}</Panel>
        <Panel title="Técnico">
          {tec ? (
            <div className="ft-tec">
              <Retrato nome={tec.nick} cor={t.cor} size={110} foto={tec.foto ? fotoTecnico(t.game, tec.nick) : null} fone={false} sigla={t.sigla} />
              <div><b>{tec.nick}</b>{tec.nome && <small className="mut">{tec.nome}</small>}
                <small><Flag nat={tec.nat ?? null} /> {idadeDe(tec.nasc) != null ? `${idadeDe(tec.nasc)} anos` : ''}</small>
                <small className="mut">Técnico real do time</small></div>
            </div>
          ) : tecOrg ? (
            <div className="ft-tec"><RetratoStaff s={s} x={tecOrg} size={110} /><div><b>{tecOrg.nome}</b><small><Flag nat={tecOrg.nat} /> nota {tecOrg.nota}</small></div></div>
          ) : <p className="mut">{t.org ? 'Sem técnico contratado.' : 'Técnico não identificado nas fontes.'}</p>}
        </Panel>
      </div>
    </>
  );
}

function Historico({ titulos, vices }: { titulos: Titulo[]; vices: Titulo[] }) {
  const anos = new Map<number, { t: Titulo; c: boolean }[]>();
  for (const x of titulos) (anos.get(x.ano) ?? anos.set(x.ano, []).get(x.ano)!).push({ t: x, c: true });
  for (const x of vices) (anos.get(x.ano) ?? anos.set(x.ano, []).get(x.ano)!).push({ t: x, c: false });
  const lista = [...anos.entries()].sort((a, b) => b[0] - a[0]);
  return (
    <Panel title="Linha do tempo (finais)">
      {lista.length === 0 ? <p className="mut">Nenhuma final registrada ainda.</p> : lista.map(([a, xs]) => (
        <div key={a} className="ft-ano-l">
          <b className="y">{a}</b>
          <div>{xs.map((x, i) => <div key={i} className={x.c ? 'pos' : 'mut'}>{x.c ? '🏆' : '🥈'} {x.t.nome}{x.c ? (x.t.vice ? ` · vs ${x.t.vice}` : '') : ` · campeão ${x.t.campeao}`}{x.t.save && <em className="chip2 ok">save</em>}</div>)}</div>
        </div>
      ))}
    </Panel>
  );
}

function Liga({ id }: { id: string }) {
  const s = useGame()!;
  const t = s.teams[id];
  const liga = ligaDoTime(s, id);
  const tor = liga ? torneioDaLiga(s, liga.id) : undefined;
  if (!liga || !tor) return <Panel title="Liga"><p className="mut">Sem liga em andamento.</p></Panel>;
  const tab = tabelaTorneio(s, tor);
  return (
    <Panel title={`${tor.nome} · ${anoDe(s.dia)}`}>
      <table className="tab">
        <thead><tr><th>#</th><th className="tm">Time</th><th>J</th><th>V</th><th>D</th><th>Saldo</th></tr></thead>
        <tbody>{tab.map((l, i) => <tr key={l.id} className={(s.teams[l.id].org ? 'org ' : '') + (l.id === t.id ? 'eu' : '')}><td className="pos">{i + 1}</td><td className="tm"><Crest s={s} team={s.teams[l.id]} size={20} /><NomeTime s={s} id={l.id} /></td><td>{l.j}</td><td>{l.v}</td><td>{l.d}</td><td>{l.mp - l.mc}</td></tr>)}</tbody>
      </table>
    </Panel>
  );
}
