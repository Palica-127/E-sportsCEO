// Carta do jogador (modelo das cartas do BrasLOL): foto recortada sobre a cor do time, nota, função, escudo e bandeira.
import { useState, type CSSProperties, type ReactNode } from 'react';
import { GAMES } from '../engine/games';
import type { Player, State } from '../engine/types';
import { Crest, Flag, fotoDe, ovrCls, Retrato } from './common';
import './fichas.css';

export function CartaJogador({ s, p, nota, grande, roleIdx, onClick, selo, rodape }: {
  s: State; p: Player; nota?: string; grande?: boolean; roleIdx?: number; onClick?: () => void; selo?: ReactNode; rodape?: ReactNode;
}) {
  const [falhou, setFalhou] = useState(false);
  const t = s.teams[p.teamId ?? ''];
  const cor = t ? (t.org ? s.org.cor : t.cor) : '#4a5568';
  const def = GAMES[p.game];
  const foto = p.real ? fotoDe(p.game, p.nick) : null;
  const n = nota ?? String(p.ovr);
  const corpo = (
    <>
      <div className="ct-fundo" />
      <div className="ct-foto">
        {foto && !falhou ? <img src={foto} alt={p.nick} loading="lazy" draggable={false} onError={() => setFalhou(true)} />
          : <Retrato nome={p.nick + p.id} cor={cor} size={grande ? 170 : 96} sigla={t?.sigla} />}
      </div>
      <div className="ct-topo">
        <span className={'ct-nota ' + ovrCls(parseInt(n) || 0)}>{n}</span>
        <span className="ct-role">{def.roles[roleIdx ?? p.role]}</span>
      </div>
      {t && <span className="ct-crest"><Crest s={s} team={t} size={grande ? 34 : 24} link={false} /></span>}
      {selo && <span className="ct-selo">{selo}</span>}
      <div className="ct-base">
        <small><Flag nat={p.nat} />{(p.nat ?? '').toUpperCase()}{grande && ` · ${def.roleNomes[roleIdx ?? p.role]}`}</small>
        <b>{p.nick}</b>
        {rodape}
      </div>
    </>
  );
  const st = { '--tc': cor } as CSSProperties;
  return onClick
    ? <button className={'carta' + (grande ? ' grande' : '')} style={st} onClick={onClick}>{corpo}</button>
    : <div className={'carta' + (grande ? ' grande' : '')} style={st}>{corpo}</div>;
}
