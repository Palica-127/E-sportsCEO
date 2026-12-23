import { CSSProperties, useState } from 'react';
import { GAMES } from '../engine/games';
import { REGRAS_FIM, resumoCarreira } from '../engine/diretoria';
import { moeda } from '../engine/org';
import { fmtData } from '../engine/sim';
import { trocarCarreira, useGame } from '../store';
import { baixarCarreira } from './Carreira';
import { Crest, Panel } from './common';

/** tela final: demissão ou falência, com o resumo da trajetória */
export function Fim() {
  const s = useGame()!;
  const [aviso, setAviso] = useState('');
  const f = s.fim!, r = resumoCarreira(s);
  const demissao = f.motivo === 'demissao';
  const elite = r.titulos.filter(t => t.elite).length;
  const kpi = (v: string | number, t: string) => <div className="sala-kpi"><b>{v}</b><span>{t}</span></div>;
  const temporadas = (s.temporadas ?? []).slice().reverse();
  return (
    <div className="setup fim" style={{ '--acc': s.org.cor } as CSSProperties}>
      <div className="setup-card wide">
        <div className="fim-top">
          <Crest s={s} team={s.teams[s.orgTeams[s.jogos[0]]!]} size={96} link={false} />
          <div>
            <small>{fmtData(f.dia)} · {s.org.nome}</small>
            <h1>{demissao ? 'Você foi demitido' : 'A organização faliu'}</h1>
            <p>{demissao
              ? `A diretoria deu ${REGRAS_FIM.semUltimato} semanas para a confiança chegar a ${REGRAS_FIM.confSalvo}%. Ela terminou em ${f.confianca}%.`
              : `Foram ${REGRAS_FIM.semFalencia} semanas no vermelho. O caixa terminou em ${moeda(f.caixa)}.`} Sua carreira termina aqui.</p>
          </div>
        </div>
        <div className="fim-kpis">
          {kpi(r.temporadas, r.temporadas === 1 ? 'temporada' : 'temporadas')}
          {kpi(r.titulos.length, r.titulos.length === 1 ? 'título' : 'títulos')}
          {kpi(elite, 'da elite ou internacionais')}
          {kpi(`${r.v}V ${r.d}D`, `${r.v + r.d ? Math.round(100 * r.v / (r.v + r.d)) : 0}% de vitórias`)}
          {kpi(r.premios.length, 'prêmios individuais')}
          {r.maiorCaixa == null ? kpi('Nenhum', 'fim de ano no azul') : kpi(moeda(r.maiorCaixa), 'maior caixa de fim de ano')}
        </div>
        <div className="fim-cols">
          <Panel title="Temporadas">
            {temporadas.length === 0 ? <p className="mut">A carreira acabou antes do fim da primeira temporada.</p> : temporadas.map(t => {
              const js = Object.values(t.jogos), v = js.reduce((a, j) => a + j.v, 0), d = js.reduce((a, j) => a + j.d, 0), tt = js.reduce((a, j) => a + j.titulos.length, 0);
              return <div key={t.ano} className="kv"><span>{t.ano} · {v}V {d}D{tt > 0 && ` · ${tt} título${tt > 1 ? 's' : ''}`}</span><b className={t.caixa < 0 ? 'neg' : ''}>{moeda(t.caixa)}</b></div>;
            })}
          </Panel>
          <Panel title="Títulos">
            {r.titulos.length === 0 ? <p className="mut">Nenhum título desta vez{r.vices ? `, mas ${r.vices} vice${r.vices > 1 ? 's' : ''}` : ''}.</p>
              : r.titulos.slice().reverse().map((t, i) => <div key={i} className="kv"><span><span className="gtag" style={{ '--g': GAMES[t.game].cor } as CSSProperties}>{GAMES[t.game].curto}</span> {t.nome}</span><b>{t.ano}</b></div>)}
          </Panel>
          <Panel title="Quem marcou época">
            {r.idolos.length === 0 && <p className="mut">Ninguém completou uma temporada na organização.</p>}
            {r.idolos.map(p => <div key={p.pid} className="kv"><span>{p.nick} · {GAMES[p.game].curto}</span><b>{p.titulos} título{p.titulos === 1 ? '' : 's'}, {p.anos} temp.</b></div>)}
            {r.premios.length > 0 && <><h4 className="sub">Prêmios</h4>{r.premios.slice().reverse().map((p, i) => <div key={i} className="kv"><span>{p.nick} · {p.txt}</span><b>{p.ano}</b></div>)}</>}
          </Panel>
        </div>
        {aviso && <div className="alerta bad" role="alert"><b>!</b><span>{aviso}</span></div>}
        <div className="setup-nav">
          <button className="btn ghost" onClick={baixarCarreira}>Exportar esta carreira</button>
          <button className="btn primary big" onClick={() => { if (!trocarCarreira(null)) setAviso('Não coube uma cópia desta carreira no navegador. Exporte-a e apague cópias antigas antes de começar outra.'); }}>Começar nova carreira</button>
        </div>
      </div>
    </div>
  );
}
