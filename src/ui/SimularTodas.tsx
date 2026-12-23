import { CSSProperties } from 'react';
import { GAMES } from '../engine/games';
import { fmtData, isOrg, type Parada } from '../engine/sim';
import { useGame } from '../store';
import { Crest, useEsc } from './common';

const MOTIVO: Record<Parada | 'pausa', [string, string]> = {
  decisao: ['Uma decisão espera por você', 'Responda na caixa de mensagens e use "Simular todas" de novo para seguir.'],
  escalacao: ['Falta jogador para a próxima partida', 'Complete o elenco, ou use "Jogar" para entrar em campo assim mesmo.'],
  semJogos: ['Não há mais partidas marcadas', 'O próximo campeonato ainda não abriu. Avance os dias até a estreia.'],
  fim: ['A carreira terminou', ''],
  pausa: ['Simulação pausada', 'Você pode seguir de onde parou quando quiser.'],
};
export interface FimSimulacao { ids: string[]; motivo: Parada | 'pausa' }

/** o que aconteceu enquanto as partidas eram simuladas, e por que parou */
export function ResultadoSimulacao({ r, onFechar, onIr }: { r: FimSimulacao; onFechar: () => void; onIr: () => void }) {
  const s = useGame()!;
  useEsc(onFechar);
  const ms = r.ids.map(id => s.matches[id]).filter(m => m?.sa != null);
  const venceu = (m: (typeof ms)[number]) => isOrg(s, m.a) === (m.sa! > m.sb!);
  const v = ms.filter(venceu).length;
  const [tit, txt] = MOTIVO[r.motivo];
  const acao = r.motivo === 'decisao' ? 'Ver decisão' : r.motivo === 'escalacao' ? 'Ver elenco' : null;
  return (
    <div className="overlay">
      <div className="modal dia" role="dialog" aria-label="Partidas simuladas">
        <h2>Partidas simuladas <small className="normal">{ms.length ? `${v} vitória${v === 1 ? '' : 's'} e ${ms.length - v} derrota${ms.length - v === 1 ? '' : 's'}` : 'nenhuma partida jogada'}</small></h2>
        <div className={'alerta ' + (r.motivo === 'decisao' || r.motivo === 'escalacao' ? 'meh' : 'ok')}><b>!</b><span><strong>{tit}.</strong> {txt}</span></div>
        {ms.length > 0 && (
          <div className="sim-lista">
            {ms.slice().reverse().map(m => (
              <div key={m.id} className={'sim-l ' + (venceu(m) ? 'v' : 'd')} style={{ '--g': GAMES[m.game].cor } as CSSProperties}>
                <small>{fmtData(m.dia, false).replace(/ \d{4}$/, '')}</small><span className="gtag">{GAMES[m.game].curto}</span>
                <span className="sim-t casa">{s.teams[m.a].nome}<Crest link={false} s={s} team={s.teams[m.a]} size={24} /></span>
                <b>{m.sa}–{m.sb}</b>
                <span className="sim-t"><Crest link={false} s={s} team={s.teams[m.b]} size={24} />{s.teams[m.b].nome}</span>
                <em>{venceu(m) ? 'Vitória' : 'Derrota'}</em>
              </div>
            ))}
          </div>
        )}
        <div className="modal-f">
          {acao ? <button className="btn ghost" onClick={onFechar}>Fechar</button> : <span />}
          <button className="btn primary big" onClick={acao ? onIr : onFechar}>{acao ?? 'OK'}</button>
        </div>
      </div>
    </div>
  );
}
