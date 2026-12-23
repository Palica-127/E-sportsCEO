import { academyDe, moverBase } from '../../engine/academy';
import { CSSProperties, useState } from 'react';
import { Award, Search, Star } from 'lucide-react';
import { GAMES } from '../../engine/games';
import { moeda } from '../../engine/org';
import { fmtData } from '../../engine/sim';
import { ATRIBUTOS, atributos, valorMercado } from '../../engine/world';
import { custoRescisao, dispensar, interesse, notaVista, pedidoSalario, prometerChances, renovar } from '../../engine/mercado';
import { TRACOS } from '../../engine/types';
import { act, useGame } from '../../store';
import { Chips, Crest, Estrelas, Flag, Gauge, Linha, Panel, Radar, NomeTime } from '../common';
import { confirmar } from '../Confirma';
import { Proposta } from './Mercado';
import type { Tela } from '../Shell';
import { Comparar } from '../Comparar';
import { CartaJogador } from '../Carta';
import { timeHist } from '../../engine/historiaReal';
import { contaTipos, EstanteJogador, PlacasTrofeu, TitulosPorAno } from '../Estante';
import { passagensReais, premiosDoJogador, titulosDoJogador } from '../../engine/titulosReais';

function reputacao(ovr: number, idade: number, pot: number) {
  if (ovr >= 90) return 'Lenda';
  if (ovr >= 85) return 'Superstar';
  if (ovr >= 80) return 'Estrela';
  if (idade <= 20 && pot - ovr >= 8) return 'Promessa';
  if (ovr >= 72) return 'Profissional';
  return 'Novato';
}

export function Perfil({ pid, ir }: { pid: string; ir: (t: Tela, a?: string) => void }) {
  const s = useGame()!;
  return s.players[pid] ? <PerfilAtivo pid={pid} ir={ir} /> : <Aposentado pid={pid} />;
}

/** quem já parou não existe mais no mundo; o que sobra é o registro do Hall ou das lendas da org */
function Aposentado({ pid }: { pid: string }) {
  const s = useGame()!;
  const e = s.hall?.find(x => x.pid === pid);
  if (!e) return <Panel ico="trofeu" title="Fora de atividade"><p>Esse jogador já se aposentou e não está mais no jogo.</p></Panel>;
  return (
    <Panel ico="trofeu" title={`${e.nick}: aposentado`}>
      <div className="kv-tab">
        <div className="kv"><span>Jogo e função</span><b>{GAMES[e.game].nome} · {GAMES[e.game].roleNomes[e.role]}</b></div>
        <div className="kv"><span>Parou em</span><b>{e.ano}, aos {e.idade} anos</b></div>
        <div className="kv"><span>Último time</span><b>{e.ultimoTime}</b></div>
        <div className="kv"><span>Títulos</span><b>{e.titulos}{e.certos != null && ' (contagem antiga)'}{e.titulosOrg ? ` (${e.titulosOrg} pela sua org)` : ''}</b></div>
        <div className="kv"><span>Partidas e MVPs</span><b>{e.jogos} partidas, {e.mvps} MVPs</b></div>
        <div className="kv"><span>Melhor nota</span><b>{e.pico}</b></div>
        {e.premios.length > 0 && <div className="kv"><span>Prêmios</span><b>{e.premios.join(', ')}</b></div>}
      </div>
    </Panel>
  );
}

function PerfilAtivo({ pid, ir }: { pid: string; ir: (t: Tela, a?: string) => void }) {
  const s = useGame()!;
  const p = s.players[pid];
  const [aba, setAba] = useState<'attr' | 'titulos' | 'contrato' | 'carreira' | 'cmp'>('attr');
  const [msg, setTexto] = useState('');
  const [ruim, setRuim] = useState(false);
  const setMsg = (texto: string, falhou = false) => { setTexto(texto); setRuim(falhou); };
  const [prop, setProp] = useState(false);
  const [rsal, setRsal] = useState(() => pedidoSalario(s, p));
  const [ranos, setRanos] = useState(2);
  const t = s.teams[p.teamId ?? ''];
  const meu = !!t?.org;
  const g = p.game, def = GAMES[g];
  const nv = notaVista(s, p);
  const conhece = true;
  const attrs = atributos(p);
  const titular = t ? t.elenco.indexOf(p.id) < def.roles.length : false;
  const potE = Math.max(1, Math.min(5, (p.pot - 58) / 8));
  const bio = `${p.nick} tem ${p.idade} anos e joga como ${def.roleNomes[p.role].toLowerCase()} no ${def.nome}. ${t ? `Defende a ${t.nome}` : 'Está sem clube'}${p.jogos ? ` e já disputou ${p.jogos} partidas na carreira${p.mvps ? `, com ${p.mvps} prêmio${p.mvps > 1 ? 's' : ''} de MVP` : ''}` : ''}. Perfil ${TRACOS[p.traco].nome.toLowerCase()}: ${TRACOS[p.traco].desc.toLowerCase()}`;

  const titulos = titulosDoJogador(s, p), premios = premiosDoJogador(p), passagens = passagensReais(p);
  const cont = contaTipos(titulos);
  const sigla = (nome: string) => /^SK Telecom/i.test(nome) ? 'SKT' : timeHist(s, g, nome)?.sigla;
  const nTitSave = titulos.filter(x => x.save).length;
  const status = t ? `${t.acad ? 'Academy · ' : ''}${titular ? 'Titular' : 'Reserva'}` : 'Agente livre';

  return (
    <div className="pf2" style={{ '--g': def.cor, '--tc': t ? (t.org ? s.org.cor : t.cor) : '#4a5568' } as CSSProperties}>
      <div className="tabs">{([['attr', 'Visão geral'], ['titulos', `Títulos${titulos.length ? ` (${titulos.length})` : ''}`], ['contrato', 'Contrato'], ['carreira', 'Carreira'], ['cmp', 'Comparar']] as const).map(([k, n]) => <button key={k} className={aba === k ? 'on' : ''} onClick={() => setAba(k)}>{n}</button>)}</div>
      <section className="pf2-hero">
        <CartaJogador s={s} p={p} grande nota={conhece ? String(p.ovr) : nv.txt} />
        <div className="pf2-id">
          <h2>{p.nick}{p.real && <span className="pf2-real" title="Jogador real">REAL</span>}</h2>
          {p.nome && <div className="pf2-nome">{p.nome}</div>}
          <div className="pf2-status">
            {t ? <><Crest s={s} team={t} size={22} /><NomeTime s={s} id={t.id} /></> : <span>Sem clube</span>}
            <i>·</i><span className="role">{def.roleNomes[p.role]}</span><i>·</i><span>{p.idade} anos</span><i>·</i><Flag nat={p.nat} /><span>{(p.nat ?? '').toUpperCase()}</span>
          </div>
          <div className="pf2-l">{conhece ? <Estrelas v={Math.max(0.5, Math.min(5, (p.ovr - 58) / 8))} size={22} /> : <span className="mut">nota: {nv.txt}</span>}<span className="badge-rep sm"><Award />{reputacao(p.ovr, p.idade, p.pot)}</span></div>
          <div className="pf2-l"><span className="chip2 meh">{status}</span><Chips p={p} titular={t ? titular : false} /></div>
          {meu && academyDe(s, g) && (
            <div className="pf2-l"><button className="btn sm" onClick={() => setMsg(act(st => moverBase(st, g, p.id)) ?? '', true)}>{t?.acad ? '⬆ Promover ao time principal' : '⬇ Mandar para a Academy'}</button></div>
          )}
          <div className="pf-gauges">
            <Gauge v={50 + p.forma * 16} label="Forma" size={84} />
            <Gauge v={p.moral} label="Moral" size={84} />
            <Gauge v={conhece ? p.ovr : nv.exata ? nv.a : 0} max={100} label="Nota" size={84} txt={conhece ? String(p.ovr) : nv.txt} />
          </div>
        </div>
        <div className="pf2-cnt">
          <PlacasTrofeu g={g} cont={cont} extra={[{ n: premios.length, rot: 'Prêmios' }, { n: p.mvps, rot: 'MVPs de partida' }, { n: p.jogos, rot: 'Partidas' }]} />
          <small className="mut">{titulos.length ? `${titulos.length} título${titulos.length > 1 ? 's' : ''} na carreira${nTitSave ? `, ${nTitSave} nesta carreira` : ''}.` : p.real ? 'Sem títulos de peso registrados nas fontes.' : 'Jogador fictício: os títulos começam nesta carreira.'}</small>
        </div>
      </section>

      {aba === 'attr' && (
        <div className="pf2-grid">
          <Panel ico="trofeu" title="Estante de troféus" right={titulos.length ? <button className="link" onClick={() => setAba('titulos')}>Lista por ano ›</button> : undefined}>
            <EstanteJogador g={g} titulos={titulos} premios={premios} soCheias={!titulos.length && !premios.length} sigla={sigla} />
          </Panel>
          <div>
            <section className="sec">
              <header className="sec-h"><h3><span className="chev">»</span>Atributos</h3></header>
              <div className="box" style={{ display: 'grid', placeItems: 'center', position: 'relative' }}>
                <Radar labels={ATRIBUTOS} vals={conhece ? attrs : attrs.map(() => 60)} size={290} />
              </div>
            </section>
            <section className="sec" style={{ marginTop: 18 }}>
              <header className="sec-h"><h3><span className="chev">»</span>Perfil</h3></header>
              <div className="box">
                <div className="three">
                  <div className="pf-sec" style={{ marginTop: 0 }}><h4>Função</h4><span className="chip">{def.roles[p.role]} · {def.roleNomes[p.role]}</span></div>
                  <div className="pf-sec" style={{ marginTop: 0 }}><h4>Potencial</h4>{conhece ? <Estrelas v={potE} size={20} /> : <span className="mut">Mande um olheiro.</span>}</div>
                  <div className="pf-sec" style={{ marginTop: 0 }}><h4>Traço</h4><span className="chip">{TRACOS[p.traco].nome}</span></div>
                </div>
                <div className="pf-sec"><h4>Biografia</h4><p style={{ margin: 0, color: '#d4dae5' }}>{bio}</p></div>
              </div>
            </section>
            <section className="sec" style={{ marginTop: 18 }}>
              <header className="sec-h"><h3><span className="chev">»</span>Evolução da nota</h3></header>
              <div className="box">{meu ? <Linha vals={p.evo ?? []} w={700} h={100} /> : <p className="mut">Só acompanhamos a evolução dos nossos jogadores.</p>}</div>
            </section>
          </div>
        </div>
      )}
      {aba === 'titulos' && (
        <div className="pf2-grid">
          <Panel ico="trofeu" title="Estante de troféus"><EstanteJogador g={g} titulos={titulos} premios={premios} sigla={sigla} /></Panel>
          <Panel title="Títulos por ano">
            <TitulosPorAno g={g} titulos={titulos} premios={premios} />
            <p className="mut" style={{ marginTop: 10, fontSize: 12 }}>Títulos reais: Leaguepedia e BrasLOL (LoL), história real do jogo e Liquipedia (outros jogos). Os marcados "nesta carreira" foram ganhos no seu save.</p>
          </Panel>
        </div>
      )}
      <div className={aba === 'attr' || aba === 'titulos' ? '' : 'pf2-uma'}>
        <div>
          {aba === 'contrato' && (
            <>
              <section className="sec">
                <header className="sec-h"><h3><span className="chev">»</span>Contrato</h3></header>
                <div className="box kv-tab">
                  <div className="kv"><span>Tipo</span><b>{t ? 'Integral' : 'Sem contrato'}</b></div>
                  <div className="kv"><span>Salário (mês)</span><b>{meu || conhece ? moeda(p.sal * 4) : '?'}</b></div>
                  <div className="kv"><span>Fim</span><b>{t ? `dez/${p.contrato}` : '-'}</b></div>
                  <div className="kv"><span>Valor de mercado</span><b>{conhece || meu ? moeda(valorMercado(p)) : '?'}</b></div>
                  {!meu && <div className="kv"><span>Interesse em vir</span><b>{`${s.conhecido[p.id]?.int ?? interesse(s, p, g)}%`}</b></div>}
                </div>
              </section>
              <section className="sec" style={{ marginTop: 20 }}>
                <header className="sec-h"><h3><span className="chev">»</span>Ações</h3></header>
                <div className="acoes2">
                  {meu ? (
                    <>
                      <div className="box">
                        <div className="acao-box"><span className="ldot" /><p>Renovar contrato. Pedido estimado: {moeda(pedidoSalario(s, p) * 4)}/mês.</p></div>
                        <div className="row" style={{ marginTop: 10 }}>
                          <input type="number" min={0} aria-label="Salário por mês" value={rsal * 4} step={1000} onChange={e => setRsal(Math.round(Number(e.target.value) / 4))} style={{ width: 130 }} />
                          <select value={ranos} onChange={e => setRanos(Number(e.target.value))}>{[1, 2, 3].map(a => <option key={a} value={a}>{a} ano{a > 1 ? 's' : ''}</option>)}</select>
                          <button className="btn sm" onClick={() => setMsg(act(st => renovar(st, p.id, rsal, ranos)).txt)}>Propor</button>
                        </div>
                      </div>
                      <div className="box">
                        <div className="acao-box"><span className="ldot" /><p>Rescindir o contrato custa {moeda(custoRescisao(s, p))}.</p><button className="btn danger sm" onClick={async () => { if (!await confirmar({ titulo: `Dispensar ${p.nick}?`, texto: `Ele sai do elenco agora e a rescisão custa ${moeda(custoRescisao(s, p))}. Não dá para desfazer.`, ok: 'Dispensar', perigo: true })) return; const e = act(st => dispensar(st, p.id)); setMsg(e ?? `${p.nick} foi dispensado.`, !!e); }}>Dispensar</button></div>
                        <div className="acao-box" style={{ marginTop: 10 }}><span className={'ldot ' + (p.venda ? '' : 'off')} /><p>{p.venda ? 'Está à venda: clubes vão fazer propostas.' : 'Colocar à venda na próxima janela.'}</p><button className="btn sm" onClick={() => act(() => { p.venda = !p.venda; })}>{p.venda ? 'Tirar da venda' : 'Vender'}</button></div>
                        {!titular && <div className="acao-box" style={{ marginTop: 10 }}><span className="ldot" /><p>Prometer chances de jogar nos próximos 60 dias. A moral sobe agora; se ele não jogar ao menos 1 em cada 4 partidas, cai bastante.</p><button className="btn sm" disabled={(p.prometido ?? 0) > s.dia} onClick={() => setMsg(act(st => prometerChances(st, p.id)))}>{(p.prometido ?? 0) > s.dia ? 'Prometido' : 'Prometer'}</button></div>}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="box"><div className="acao-box"><span className="ldot" /><p>Fazer proposta de contratação.</p><button className="btn sm" onClick={() => setProp(true)}>Proposta</button></div></div>
                      <div className="box"><div className="acao-box"><span className={'ldot ' + (s.alvos.includes(p.id) ? '' : 'off')} /><p>{s.alvos.includes(p.id) ? 'Está na sua lista de alvos.' : 'Acompanhar na lista de alvos.'}</p><button className="btn sm" onClick={() => act(st => { st.alvos = st.alvos.includes(p.id) ? st.alvos.filter(x => x !== p.id) : [...st.alvos, p.id]; })}><Star size={14} /> {s.alvos.includes(p.id) ? 'Remover' : 'Seguir'}</button></div></div>
                    </>
                  )}
                </div>
              </section>
            </>
          )}
          {aba === 'carreira' && passagens.length > 0 && (
            <section className="sec" style={{ marginBottom: 18 }}>
              <header className="sec-h"><h3><span className="chev">»</span>Times</h3></header>
              <div className="box">
                {passagens.slice().reverse().map((x, i) => (
                  <div key={i} className="es-ano"><b className="y">{x.ate && x.ate === x.de ? x.de : `${x.de}–${x.ate || 'atual'}`}</b><span><b>{x.time}</b>{x.antes && <small className="mut"> · antes: {x.antes}</small>}</span></div>
                ))}
                <p className="mut" style={{ fontSize: 12, marginTop: 8 }}>Passagens reais registradas na Leaguepedia (via BrasLOL) até 2026.</p>
              </div>
            </section>
          )}
          {aba === 'carreira' && (
            <section className="sec">
              <header className="sec-h"><h3><span className="chev">»</span>Nesta carreira</h3></header>
              <div className="box">
                <ul className="carreira">{(p.hist ?? []).slice().reverse().map((h, i) => <li key={i}><small>{fmtData(h.d, false)}</small><span>{h.t}</span></li>)}</ul>
                {!(p.hist ?? []).length && <p className="mut">Nada registrado nesta carreira ainda.</p>}
              </div>
            </section>
          )}
          {aba === 'cmp' && <Comparar key={p.id} s={s} p={p} />}
          {msg && <div className={ruim ? 'erro' : 'retorno'} style={ruim ? { marginTop: 12 } : undefined}>{msg}</div>}
          {!meu && t && <button className="link" style={{ marginTop: 12 }} onClick={() => ir('competicoes')}>Ver competições ›</button>}
        </div>
      </div>
      {prop && <Proposta pid={p.id} onFechar={() => setProp(false)} />}
    </div>
  );
}
