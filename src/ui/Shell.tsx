import { CSSProperties, useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Bell, Play, Wallet, Briefcase, Building2, CalendarDays, ChevronLeft, ChevronRight, ChevronsRight, FastForward, Home, Mail, Pause, Award, Search, Settings, Shirt, Trophy, UserCog, Users } from 'lucide-react';
import { passo, simularPasso, temJogoOrgHoje, dataDe, proximoEvento, fmtData } from '../engine/sim';
import { moeda } from '../engine/org';
import { avisoEscalacao } from '../engine/world';
import { act, getState, useGame } from '../store';
import { Crest } from './common';
import { DiaDeJogo } from './DiaDeJogo';
import { ResultadoSimulacao, type FimSimulacao } from './SimularTodas';
import { Busca } from './Busca';
import { Inicio } from './telas/Inicio';
import { Inbox } from './telas/Inbox';
import { Calendario } from './telas/Calendario';
import { Competicoes } from './telas/Competicoes';
import { Elenco } from './telas/Elenco';
import { Perfil } from './telas/Perfil';
import { Financas } from './telas/Financas';
import { OrgTela } from './telas/OrgTela';
import { StaffTela } from './telas/Staff';
import { Olheiros } from './telas/Olheiros';
import { Mercado } from './telas/Mercado';
import { SedeTela } from './telas/Sede';
import { MarcaTela } from './telas/Marca';
import { Historia } from './telas/Historia';
import { FichaTime } from './telas/FichaTime';
import { setNav } from './nav';

export type Tela = 'inicio' | 'inbox' | 'elenco' | 'perfil' | 'staff' | 'olheiros' | 'mercado' | 'competicoes' | 'calendario' | 'sede' | 'financas' | 'marca' | 'historia' | 'org' | 'time';
const NAV: ({ id: Tela; nome: string; Ico: typeof Home; curto?: string } | 'gap')[] = [
  { id: 'inicio', nome: 'Início', Ico: Home },
  { id: 'inbox', nome: 'Mensagens', Ico: Mail, curto: 'E-mail' },
  'gap',
  { id: 'elenco', nome: 'Elenco', Ico: Users },
  { id: 'staff', nome: 'Comissão', Ico: UserCog },
  'gap',
  { id: 'mercado', nome: 'Transferências', Ico: ArrowLeftRight, curto: 'Mercado' },
  'gap',
  { id: 'competicoes', nome: 'Competições', Ico: Trophy, curto: 'Ligas' },
  { id: 'calendario', nome: 'Calendário', Ico: CalendarDays, curto: 'Agenda' },
  'gap',
  { id: 'sede', nome: 'Sede', Ico: Building2 },
  { id: 'financas', nome: 'Finanças', Ico: Briefcase },
  { id: 'marca', nome: 'Marca e loja', Ico: Shirt, curto: 'Marca' },
  { id: 'historia', nome: 'História', Ico: Award },
  'gap',
  { id: 'org', nome: 'Organização', Ico: Settings, curto: 'Org' },
];
const TITULO: Record<Tela, string> = { time: 'Ficha do time', inicio: 'Início', inbox: 'Mensagens', elenco: 'Elenco', perfil: 'Perfil do jogador', staff: 'Comissão técnica', olheiros: 'Olheiros', mercado: 'Transferências', competicoes: 'Competições', calendario: 'Calendário', sede: 'Sede', financas: 'Finanças', marca: 'Marca e loja', historia: 'História', org: 'Organização' };
const SEM = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** foto de fundo de cada tela (Unsplash, uso livre) */
const FUNDO: Partial<Record<Tela, string>> = {
  inicio: 'ginasio', inbox: 'escritorio', elenco: 'pc', perfil: 'pc', staff: 'pc', olheiros: 'escritorio', mercado: 'escritorio',
  competicoes: 'estadio', calendario: 'estadio', financas: 'escritorio', marca: 'arena', historia: 'teatro', org: 'escritorio', time: 'estadio',
};

export function Shell() {
  const s = useGame()!;
  const [hist, setHist] = useState<{ t: Tela; a?: string }[]>([{ t: 'inicio' }]);
  const [pos, setPos] = useState(0);
  const [rodando, setRodando] = useState(false);
  const [diaJogo, setDiaJogo] = useState(false);
  const run = useRef(false);
  const [simulando, setSimulando] = useState<number | null>(null); // partidas já simuladas
  const [resSim, setResSim] = useState<FimSimulacao | null>(null);
  const peloTeclado = useRef(false);
  const atual = hist[pos];
  const tela = atual.t, arg = atual.a;
  const naoLidas = s.inbox.filter(m => !m.lida).length;
  const decisoes = s.inbox.filter(m => m.acoes && !m.resolvida).length;
  const jogoHoje = temJogoOrgHoje(s);
  const prox = proximoEvento(s);

  const ir = (t: Tela, a?: string) => {
    if (t === tela && a === arg) return;
    const h = [...hist.slice(0, pos + 1), { t, a }].slice(-40);
    setHist(h); setPos(h.length - 1);
  };

  setNav((t, a) => ir(t as Tela, a));

  function umDia() {
    if (rodando || run.current) return;
    if (jogoHoje) { setDiaJogo(true); return; }
    const r = act(st => passo(st));
    if (r === 'jogo') setDiaJogo(true);
    if (r === 'decisao') ir('inbox');
  }
  /** joga tudo o que estiver marcado, dia após dia, até precisar do CEO. Um clique a mais não começa de novo: run trava */
  async function simularTodas() {
    if (run.current) return;
    run.current = true; setRodando(true); setSimulando(0); setDiaJogo(false);
    const ids: string[] = [];
    let motivo: FimSimulacao['motivo'] = 'pausa';
    try {
      await new Promise(res => setTimeout(res, 30)); // deixa a janela do pré-jogo fechar
      while (run.current && !document.querySelector('.overlay')) {
        const r = act(st => simularPasso(st, ids.length > 0));
        ids.push(...r.jogou.map(m => m.id)); setSimulando(ids.length);
        if (r.parar) { motivo = r.parar; break; }
        await new Promise(res => setTimeout(res, 25)); // devolve a vez para a tela a cada dia
      }
    } finally { run.current = false; setRodando(false); setSimulando(null); }
    if (motivo === 'fim' || !getState() || getState()!.fim) return;
    setResSim({ ids, motivo });
  }
  async function ateEvento() {
    if (simulando != null) { run.current = false; return; }
    if (run.current) { run.current = false; return; }
    if (jogoHoje) { setDiaJogo(true); return; }
    run.current = true; setRodando(true);
    try { while (run.current && !document.querySelector('.overlay')) {
      const r = act(st => passo(st));
      if (r === 'jogo') { setDiaJogo(true); break; }
      if (r === 'decisao') { ir('inbox'); break; }
      if (getState()?.fase !== 'jogo') break;
      await new Promise(res => setTimeout(res, 160));
    } } finally { run.current = false; setRodando(false); }
  }
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Tab') peloTeclado.current = true;
      const alvo = e.target as HTMLElement;
      // com uma janela aberta (dia de jogo, proposta, contratação) os atalhos não avançam o tempo
      if (diaJogo || document.querySelector('.overlay') || alvo.closest('input,textarea,select')) return;
      // quem navega com Tab usa Espaço para apertar o botão focado; com o mouse, Espaço segue avançando o dia
      if (e.code === 'Space' && peloTeclado.current && alvo.closest('button,a,[role=link]')) return;
      if (e.code === 'Space') { e.preventDefault(); umDia(); }
      if (e.code === 'Enter' && e.shiftKey) { e.preventDefault(); ateEvento(); }
      if (e.altKey && e.code === 'ArrowLeft' && pos > 0) setPos(pos - 1);
      if (e.altKey && e.code === 'ArrowRight' && pos < hist.length - 1) setPos(pos + 1);
    };
    const mouse = () => { peloTeclado.current = false; };
    window.addEventListener('keydown', k); window.addEventListener('pointerdown', mouse);
    return () => { window.removeEventListener('keydown', k); window.removeEventListener('pointerdown', mouse); };
  });

  const orgTeam = s.teams[s.orgTeams[s.jogos[0]]!];
  const d = dataDe(s.dia);
  const dataCurta = `${String(d.getUTCDate()).padStart(2, '0')} ${MES[d.getUTCMonth()]}`;
  const sub = tela === 'time' && arg && s.teams[arg] ? s.teams[arg].nome : tela === 'perfil' && arg && s.players[arg] ? s.players[arg].nick : tela === 'elenco' ? s.org.nome : '';

  return (
    <div className="app" style={{ '--acc': s.org.cor } as CSSProperties}>
      <header className="top">
        <div className="top-org"><Crest s={s} team={orgTeam} size={46} /><div><small>CEO</small><b>{s.org.nome}</b></div></div>
        <div className="top-nav">
          <button disabled={pos === 0} onClick={() => setPos(pos - 1)} title="Voltar (Alt+←)"><ChevronLeft size={34} strokeWidth={2.5} /></button>
          <button disabled={pos >= hist.length - 1} onClick={() => setPos(pos + 1)} title="Avançar (Alt+→)"><ChevronRight size={34} strokeWidth={2.5} /></button>
        </div>
        <div className="top-t"><h1>{TITULO[tela]}{sub && <span> / {sub}</span>}</h1><small className="top-sub">{dataCurta} · <b className={s.org.caixa < 0 ? 'neg' : ''}>{moeda(s.org.caixa)}</b></small></div>
        <Busca s={s} />
        {decisoes > 0 && <button className="top-alert" onClick={() => ir('inbox')} title="Decisões pendentes"><Bell size={24} /><span className="badge">{decisoes}</span></button>}
        <div className="hud">
          <div className="hud-c caixa"><small><Wallet size={12} /> Caixa</small><b className={s.org.caixa < 0 ? 'neg' : ''}>{moeda(s.org.caixa)}</b></div>
          <div className="hud-c data"><small>{SEM[s.dia % 7]}</small><b>{dataCurta} {d.getUTCFullYear()}</b><em className={jogoHoje ? 'jogo' : ''}>{simulando != null ? `simulando… ${simulando} partida${simulando === 1 ? '' : 's'}` : rodando ? 'avançando…' : jogoHoje ? 'Dia de jogo!' : prox ? `${prox.txt}: ${fmtData(prox.dia, false).replace(/ \d{4}$/, '')}` : ''}</em></div>
        </div>
        <div className="go-grp">
          <button className="btn sim-todas" onClick={simularTodas} disabled={rodando} title="Joga todas as partidas marcadas, sem assistir, até uma decisão precisar de você"><FastForward size={18} /> Simular todas</button>
          <button className={'btn go ' + (jogoHoje ? 'jogo' : '')} onClick={umDia} disabled={rodando} title="Avança 1 dia (Espaço)">{jogoHoje ? <><Play size={18} fill="currentColor" /> Jogar</> : 'Continuar'}</button>
          <button className={'btn go2 ' + (rodando ? 'run' : '')} onClick={ateEvento} disabled={jogoHoje && !rodando} title={rodando ? 'Pausar' : 'Avança até o próximo compromisso (Shift+Enter)'} aria-label={rodando ? 'Pausar' : 'Avançar até o próximo compromisso'}>{rodando ? <Pause size={22} /> : <ChevronsRight size={26} />}</button>
        </div>
      </header>
      <aside className="side">
        <nav>
          {NAV.map((n, i) => n === 'gap' ? <div key={i} className="nav-gap" /> : (
            <button key={n.id} className={tela === n.id || (tela === 'perfil' && n.id === 'elenco') ? 'on' : ''} onClick={() => ir(n.id)}>
              <n.Ico strokeWidth={1.8} />
              <span className="nav-lbl">{n.nome}</span><span className="lbl-s">{n.curto ?? n.nome}</span>
              {n.id === 'inbox' && naoLidas > 0 && <span className="badge">{naoLidas}</span>}
            </button>
          ))}
        </nav>
        <div className="side-f"><kbd>Espaço</kbd> 1 dia · <kbd>Shift+Enter</kbd> avançar</div>
      </aside>
      <div className="main">
        {FUNDO[tela] && <div className="fundo" key={FUNDO[tela]} style={{ backgroundImage: `url(/img/fundos/${FUNDO[tela]}.webp)` }} />}
        <main className="content" key={tela + (arg ?? '')}>
          {tela === 'inicio' && <Inicio ir={ir} abrirDia={() => setDiaJogo(true)} />}
          {tela === 'inbox' && <Inbox abrir={arg} ir={ir} />}
          {tela === 'elenco' && <Elenco jogo={arg} ir={ir} />}
          {tela === 'perfil' && arg && <Perfil pid={arg} ir={ir} />}
          {tela === 'staff' && <StaffTela />}
          {tela === 'olheiros' && <Olheiros ir={ir} />}
          {tela === 'mercado' && <Mercado ir={ir} aba={arg} />}
          {tela === 'competicoes' && <Competicoes abrir={arg} />}
          {tela === 'calendario' && <Calendario />}
          {tela === 'sede' && <SedeTela />}
          {tela === 'financas' && <Financas />}
          {tela === 'marca' && <MarcaTela />}
          {tela === 'historia' && <Historia abrir={(t, a) => ir(t as Tela, a)} />}
          {tela === 'org' && <OrgTela />}
          {tela === 'time' && arg && <FichaTime id={arg} />}
        </main>
      </div>
      {diaJogo && <DiaDeJogo onFechar={() => setDiaJogo(false)} />}
      {resSim && <ResultadoSimulacao r={resSim} onFechar={() => setResSim(null)} onIr={() => {
        const falta = s.jogos.find(g => avisoEscalacao(s, s.teams[s.orgTeams[g]!]));
        const d = s.inbox.find(m => m.acoes && !m.resolvida);
        setResSim(null); if (resSim.motivo === 'escalacao') ir('elenco', falta); else ir('inbox', d?.id);
      }} />}
    </div>
  );
}
