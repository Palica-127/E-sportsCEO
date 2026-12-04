// Casa 3D da tela Sede. O motor 3D (Three.js) só é baixado quando esta tela abre;
// se o navegador não tiver WebGL, mostra a planta antiga (fallback).
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { State } from '../../engine/types';
import type { Cena3D } from './cena';
import { montaSpec } from './spec';
import './casa3d.css';

function temWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2'));
  } catch { return false; }
}

export function Casa3D({ s, fallback }: { s: State; fallback: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const cena = useRef<Cena3D | null>(null);
  const [estado, setEstado] = useState<'carregando' | 'ok' | 'falhou'>(() => (temWebGL() ? 'carregando' : 'falhou'));
  const [andares, setAndares] = useState<string[]>([]);
  const [andar, setAndar] = useState(0);
  const [noite, setNoite] = useState(false);
  const [nomes, setNomes] = useState(true);

  const spec = montaSpec(s);
  const chave = JSON.stringify(spec);
  const specRef = useRef(spec);
  specRef.current = spec;

  useEffect(() => {
    if (!temWebGL()) return;
    let morto = false;
    const falhou = () => { cena.current?.destroi(); cena.current = null; if (!morto) setEstado('falhou'); };
    import('./cena').then(m => {
      if (morto || !host.current) return;
      try {
        const c = m.criaCena(host.current, specRef.current, falhou);
        cena.current = c;
        setAndares(c.andares); setAndar(c.andarAtual()); setEstado('ok');
      } catch (e) { console.warn('Casa 3D indisponível, usando a planta simples.', e); falhou(); }
    }).catch(e => { console.warn('Casa 3D não carregou, usando a planta simples.', e); falhou(); });
    return () => { morto = true; cena.current?.destroi(); cena.current = null; };
  }, []);

  // a sede mudou (obra, mudança, kit, elenco): remonta a casa mantendo a câmera
  useEffect(() => {
    const c = cena.current;
    if (!c) return;
    c.atualiza(specRef.current);
    setAndares(c.andares); setAndar(c.andarAtual());
  }, [chave]);

  if (estado === 'falhou') return <>{fallback}</>;

  const vai = (i: number) => { cena.current?.andar(i); setAndar(i); };
  const n = andares.length;
  return (
    <div className={'casa3d' + (noite ? ' noite' : '')} ref={host}>
      {estado === 'carregando' && <div className="c3-carrega"><i />Montando a casa em 3D…</div>}
      {estado === 'ok' && <>
        <div className="c3-ajuda">Arraste para girar · role para aproximar · botão direito move</div>
        <div className="c3-barra c3-andares">
          {n > 1 ? andares.map((nome, i) => <button key={nome} className={andar === i ? 'on' : ''} onClick={() => vai(i)}>{nome}</button>)
            : <button className={andar === 0 ? 'on' : ''} onClick={() => vai(0)}>Por dentro</button>}
          <button className={andar === n ? 'on' : ''} onClick={() => vai(n)}>Fachada</button>
        </div>
        <div className="c3-barra c3-opcoes">
          <button className={noite ? 'on' : ''} onClick={() => { cena.current?.noite(!noite); setNoite(!noite); }}>{noite ? 'Noite' : 'Dia'}</button>
          <button className={nomes ? 'on' : ''} onClick={() => { cena.current?.rotulos(!nomes); setNomes(!nomes); }}>Nomes</button>
        </div>
      </>}
    </div>
  );
}
