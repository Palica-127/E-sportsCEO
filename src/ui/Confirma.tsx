// Janela de confirmação do jogo (no lugar da janela padrão do navegador).
// Uso: if (!await confirmar({ titulo, texto, ok })) return;
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { CircleHelp, TriangleAlert } from 'lucide-react';

interface Pergunta { titulo: string; texto: string; ok: string; perigo?: boolean }
type Aberta = Pergunta & { responde: (sim: boolean) => void };
let abrir: ((p: Aberta) => void) | null = null;

export function confirmar(p: Pergunta): Promise<boolean> {
  return new Promise(responde => { if (abrir) abrir({ ...p, responde }); else responde(false); });
}

/** fica montada uma vez só, na raiz do jogo */
export function Confirma() {
  const [p, setP] = useState<Aberta | null>(null);
  const cancelar = useRef<HTMLButtonElement>(null);
  useEffect(() => { abrir = x => setP(ant => { ant?.responde(false); return x; }); return () => { abrir = null; }; }, []);
  useEffect(() => {
    if (!p) return;
    const antes = document.activeElement as HTMLElement | null;
    cancelar.current?.focus();
    return () => antes?.focus?.();
  }, [p]);
  if (!p) return null;
  const fecha = (sim: boolean) => { setP(null); p.responde(sim); };
  const tecla = (e: KeyboardEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); fecha(false); }
    if (e.key !== 'Tab') return;
    // Tab circula só entre os botões da janela
    const b = [...e.currentTarget.querySelectorAll('button')], i = b.indexOf(document.activeElement as HTMLButtonElement);
    e.preventDefault(); b[(i + (e.shiftKey ? b.length - 1 : 1)) % b.length]?.focus();
  };
  const Ico = p.perigo ? TriangleAlert : CircleHelp;
  return (
    <div className="overlay sobre" onKeyDown={tecla} onClick={e => e.target === e.currentTarget && fecha(false)}>
      <div className={'modal confirma ' + (p.perigo ? 'perigo' : '')} role="alertdialog" aria-modal="true" tabIndex={-1} aria-labelledby="conf-t" aria-describedby="conf-p">
        <span className="placa-ico"><Ico size={26} strokeWidth={2} /></span>
        <div><h2 id="conf-t">{p.titulo}</h2><p id="conf-p">{p.texto}</p></div>
        <div className="modal-f"><button ref={cancelar} className="btn ghost" onClick={() => fecha(false)}>Cancelar</button><button className={'btn ' + (p.perigo ? 'danger' : 'primary')} onClick={() => fecha(true)}>{p.ok}</button></div>
      </div>
    </div>
  );
}
