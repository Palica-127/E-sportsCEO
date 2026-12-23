// Tudo que protege a carreira do jogador: importar com conferência, cópias guardadas, avisos e tela de erro.
import { Component, useState, type ReactNode } from 'react';
import { TriangleAlert } from 'lucide-react';
import { confereCarreira, lerCarreira } from '../carreira';
import { abrirSalva, apagarCopia, copias, getState, naoAbriu, paraTexto, suspenderSalvamento, textoDaCopia, textoSalvo, trocarCarreira, useGame, useProblema, type Copia } from '../store';
import { fmtData } from '../engine/sim';
import type { State } from '../engine/types';

function baixar(txt: string, nome: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' }));
  a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function baixarCarreira(): boolean {
  const s = getState(), txt = paraTexto();
  if (!s || !txt) return false;
  baixar(txt, `esportsceo-${s.org.sigla.toLowerCase()}-${s.dia}.json`);
  return true;
}
/** baixa um save guardado; se der para ler, sai como JSON comum */
function baixarTexto(raw: string, nome: string) { const r = lerCarreira(raw); baixar('ok' in r ? JSON.stringify(r.ok) : raw, nome); }
const resumo = (s: State) => `${s.org.nome}, ${fmtData(s.dia)}`;

export function ImportarCarreira() {
  const atual = useGame();
  const [novo, setNovo] = useState<State | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  async function escolher(inp: HTMLInputElement) {
    const f = inp.files?.[0]; inp.value = '';
    if (!f) return;
    setNovo(null); setAviso('Conferindo o arquivo...');
    const r = confereCarreira(await f.text().catch(() => ''));
    if ('ok' in r) { setAviso(null); setNovo(r.ok); return; }
    setAviso((r.erro === 'antigo' ? 'Esse arquivo é de uma versão antiga do jogo e não abre nesta.' : 'Esse arquivo está danificado ou não é uma carreira do eSports CEO.') + (atual ? ' Sua carreira atual não foi alterada.' : ''));
  }
  return (
    <>
      <label className="btn ghost file">Importar carreira<input type="file" accept=".json,application/json" onChange={e => escolher(e.target)} /></label>
      {aviso && <p className="mut" role="status">{aviso}</p>}
      {novo && (
        <div className="conf-import" role="alertdialog" aria-label="Confirmar importação">
          <span>Abrir <b>{resumo(novo)}</b>?{atual && <> Ela entra no lugar de <b>{resumo(atual)}</b>, que fica nas cópias guardadas.</>}</span>
          <button className="btn primary sm" onClick={() => { if (trocarCarreira(novo)) setNovo(null); else setAviso('Não coube uma cópia da carreira atual neste navegador. Nada foi trocado: exporte a atual e apague cópias antigas.'); }}>Abrir esta carreira</button>
          <button className="btn ghost sm" onClick={() => setNovo(null)}>Cancelar</button>
        </div>
      )}
    </>
  );
}

const MOTIVO = { anterior: 'Carreira anterior', ilegivel: 'Save que não abriu', antigo: 'Save de versão antiga' };
export function CopiasGuardadas() {
  useGame();
  const [conf, setConf] = useState<{ c: Copia; o: 'abrir' | 'apagar' } | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const l = copias();
  if (!l.length) return null;
  const nome = (c: Copia) => `esportsceo-copia-${new Date(c.quando).toISOString().slice(0, 10)}.json`;
  function confirmar() {
    const { c, o } = conf!; setConf(null); setAviso(null);
    if (o === 'apagar') { apagarCopia(c.chave); return; }
    const r = confereCarreira(textoDaCopia(c.chave) ?? '');
    if (!('ok' in r)) setAviso('Essa cópia não abre. Você ainda pode baixá-la.');
    else if (!trocarCarreira(r.ok)) setAviso('Não coube uma cópia da carreira atual. Nada foi trocado.');
  }
  return (
    <div className="copias">
      <b>Cópias guardadas</b>
      {l.map(c => (
        <div key={c.chave} className="copia">
          <span>{MOTIVO[c.motivo] ?? 'Cópia'}<small>{new Date(c.quando).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</small></span>
          {conf?.c.chave === c.chave
            ? <><button className={'btn sm ' + (conf.o === 'apagar' ? 'danger' : 'primary')} onClick={confirmar}>{conf.o === 'apagar' ? 'Apagar de vez' : 'Confirmar'}</button><button className="btn ghost sm" onClick={() => setConf(null)}>Cancelar</button></>
            : <>{c.motivo === 'anterior' && <button className="btn sm" onClick={() => setConf({ c, o: 'abrir' })}>Restaurar</button>}
              <button className="btn ghost sm" onClick={() => baixarTexto(textoDaCopia(c.chave) ?? '', nome(c))}>Baixar</button>
              <button className="btn ghost sm" onClick={() => setConf({ c, o: 'apagar' })}>Apagar</button></>}
        </div>
      ))}
      {aviso && <p className="mut" role="status">{aviso}</p>}
    </div>
  );
}

/** tela inicial: o save que estava aqui não abriu */
export function AvisoNaoAbriu() {
  if (!naoAbriu) return null;
  return <div className="aviso-placa aviso-antigo" role="alert"><span className="placa-ico"><TriangleAlert size={22} /></span><p>{naoAbriu === 'antigo'
    ? 'O save deste navegador é de uma versão anterior do jogo e não abre mais nesta. Ele foi guardado: você pode baixar o arquivo em "Cópias guardadas", logo abaixo.'
    : 'O save deste navegador está danificado e não abriu. Nada foi apagado: ele está em "Cópias guardadas", logo abaixo, e você pode baixar o arquivo. Se tiver uma carreira exportada, importe-a.'}</p></div>;
}

/** aviso fixo enquanto o jogo não estiver salvando */
export function AvisoSave() {
  const p = useProblema();
  if (!p) return null;
  return (
    <div className="aviso-save" role="alert"><div className="aviso-placa">
      <span className="placa-ico"><TriangleAlert size={22} /></span>
      {p === 'cheio'
        ? <><p><b>O jogo não está salvando.</b> O espaço deste navegador acabou ou está bloqueado. Exporte a carreira antes de fechar e apague cópias antigas em Organização.</p>
          {getState() && <button className="btn sm" onClick={baixarCarreira}>Exportar carreira</button>}</>
        : <><p><b>Esta aba parou de salvar.</b> O jogo foi salvo em outra aba depois desta. Para não perder nada, continue pela versão mais nova.</p>
          <button className="btn primary sm" onClick={abrirSalva}>Abrir a mais nova</button>
          {getState() && <button className="btn ghost sm" onClick={baixarCarreira}>Baixar a desta aba</button>}</>}
    </div></div>
  );
}

/** se uma tela quebrar, o jogador não fica com a página em branco e o último save bom não é tocado */
export class GuardaErro extends Component<{ children: ReactNode }, { erro: string | null }> {
  state = { erro: null as string | null };
  static getDerivedStateFromError(e: unknown) { return { erro: e instanceof Error ? e.message : String(e) }; }
  componentDidCatch() { suspenderSalvamento(); }
  render() {
    if (this.state.erro === null) return this.props.children;
    const salvo = textoSalvo();
    return (
      <div className="setup"><div className="setup-card erro-tela">
        <span className="placa-ico"><TriangleAlert size={28} /></span>
        <h1>O jogo encontrou um erro</h1>
        <p>Sua carreira não foi apagada. O último save está guardado e não será alterado por esta tela.</p>
        <div className="row">
          <button className="btn primary" onClick={() => location.reload()}>Recarregar o jogo</button>
          {salvo && <button className="btn" onClick={() => baixarTexto(salvo, 'esportsceo-ultimo-save.json')}>Exportar o último save</button>}
          {getState() && <button className="btn ghost" onClick={baixarCarreira}>Exportar como estava agora</button>}
        </div>
        <div className="setup-volta" onClick={() => setTimeout(() => { if (getState() && textoSalvo() !== salvo) this.setState({ erro: null }); }, 50)}>
          <p className="mut">Se recarregar não resolver, restaure uma cópia ou importe um arquivo.</p>
          <ImportarCarreira /><CopiasGuardadas />
        </div>
        <p className="erro-det"><small>Detalhe técnico</small><code>{this.state.erro}</code></p>
      </div></div>
    );
  }
}
