// Estado global do jogo: o motor muda o objeto e a interface é avisada.
// Regra do salvamento: nunca perder uma carreira. Quem não mudou nada não grava; se o save guardado
// não é o que esta aba leu ou gravou por último, outra aba gravou depois e ele não é sobrescrito.
import { useSyncExternalStore } from 'react';
import type { State } from './engine/types';
import { compressToUTF16 } from 'lz-string';
import { lerCarreira } from './carreira';

const KEY = 'esportsceo-v2';
const COPIA = 'esportsceo-copia-'; // cópias guardadas: esportsceo-copia-<quando>-<motivo>
const MAX_ANTERIORES = 3;

export type Problema = 'cheio' | 'outra-aba' | null;
export type MotivoCopia = 'anterior' | 'ilegivel' | 'antigo';
export interface Copia { chave: string; quando: number; motivo: MotivoCopia }

let ultimo: string | null = null; // texto que esta aba leu ou gravou por último
let sujo = false;                 // há mudança ainda não gravada
let suspenso = false;             // tela de erro aberta: não grava por cima do último save bom
let problema: Problema = null;
/** o save que estava aqui não abriu nesta sessão (foi guardado à parte) */
export let naoAbriu: MotivoCopia | null = null;
let versao = 0;
const ouvintes = new Set<() => void>();
let state: State | null = load();

function load(): State | null {
  let raw: string | null = null;
  try { raw = localStorage.getItem(KEY); } catch { return null; }
  ultimo = raw;
  if (!raw) return null;
  const r = lerCarreira(raw);
  if ('ok' in r) return r.ok;
  naoAbriu = r.erro === 'antigo' ? 'antigo' : 'ilegivel';
  if (!guardarCopia(raw, naoAbriu)) problema = 'cheio';
  return null;
}

// ---------- cópias guardadas ----------
function chaves(): string[] { const r: string[] = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith(COPIA)) r.push(k); } return r; }
export function copias(): Copia[] {
  try {
    return chaves().map(chave => { const [q, m] = chave.slice(COPIA.length).split('-'); return { chave, quando: +q, motivo: m as MotivoCopia }; }).sort((a, b) => b.quando - a.quando);
  } catch { return []; }
}
function guardarCopia(raw: string, motivo: MotivoCopia): boolean {
  try {
    const l = copias();
    if (l.some(c => localStorage.getItem(c.chave) === raw)) return true;
    let q = Date.now();
    while (l.some(c => c.quando === q)) q++;
    localStorage.setItem(`${COPIA}${q}-${motivo}`, raw);
    // só as "anteriores" têm limite; a que não abriu fica até o jogador apagar
    for (const c of l.filter(c => c.motivo === 'anterior').slice(MAX_ANTERIORES - 1)) localStorage.removeItem(c.chave);
    return true;
  } catch { return false; }
}
export function textoDaCopia(chave: string): string | null { try { return localStorage.getItem(chave); } catch { return null; } }
export function apagarCopia(chave: string) { try { localStorage.removeItem(chave); } catch { /* nada a fazer */ } if (problema === 'cheio') { sujo = true; salvarAgora(); } versao++; avisa(); }
/** o último save gravado, para a tela de erro */
export function textoSalvo(): string | null { return textoDaCopia(KEY); }

/** troca a carreira aberta; a que estava salva fica guardada como cópia. false = não coube, nada mudou */
export function trocarCarreira(nova: State | null): boolean {
  if (sujo && !suspenso) salvarAgora();
  let atual: string | null = null;
  try { atual = localStorage.getItem(KEY); } catch { return false; }
  if (atual && !naoAbriu && !guardarCopia(atual, 'anterior')) { problema = 'cheio'; versao++; avisa(); return false; }
  // carreira em memória que não chegou ao disco também é guardada
  if (sujo && state && !suspenso && !guardarCopia(compressToUTF16(JSON.stringify(state)), 'anterior')) return false;
  ultimo = atual; suspenso = false; problema = null; naoAbriu = null; state = nova; sujo = true;
  salvarAgora(); versao++; avisa();
  return true;
}
/** larga o que está nesta aba e abre o que está salvo (a outra aba estava mais à frente) */
export function abrirSalva() { sujo = false; suspenso = false; problema = null; naoAbriu = null; state = load(); versao++; avisa(); }
export function suspenderSalvamento() { suspenso = true; if (timer) clearTimeout(timer); timer = null; }

/** texto do save atual, para exportar em arquivo */
export function paraTexto(): string | null { return state ? JSON.stringify(state) : null; }

// ---------- gravação ----------
let timer: ReturnType<typeof setTimeout> | null = null;
let desde = 0;       // quando apareceu a primeira mudança não gravada
let pedido = 0;      // número do último save pedido ao trabalhador
let mudanca = 0;     // conta as mudanças
let trab: Worker | null | undefined;

/** o save guardado foi trocado por outra aba? (se sumiu, não há o que proteger) */
function outraAba(): boolean { const g = localStorage.getItem(KEY); return g !== null && g !== ultimo; }
function poeProblema(p: Problema) { if (p !== problema) { problema = p; versao++; avisa(); } }
function grava(txt: string | null): boolean {
  if (suspenso) return false;
  try {
    if (outraAba()) { poeProblema('outra-aba'); return false; }
    // o que está guardado não abriu: só grava por cima se a cópia dele existir
    if (naoAbriu && ultimo && !guardarCopia(ultimo, naoAbriu)) { poeProblema('cheio'); return false; }
    if (txt === null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, txt);
    ultimo = txt; naoAbriu = null; poeProblema(null);
    return true;
  } catch { poeProblema('cheio'); return false; }
}
function trabalhador(): Worker | null {
  if (trab !== undefined) return trab;
  try {
    const w = new Worker(new URL('./salvar.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<{ n: number; txt: string }>) => {
      if (e.data.n !== pedido || !sujo) return; // já saiu um save mais novo
      if (grava(e.data.txt) && noPedido === mudanca) sujo = false;
    };
    w.onerror = () => { trab = null; salvarAgora(); };
    trab = w;
  } catch { trab = null; }
  return trab;
}
let noPedido = 0;
function salvar() {
  sujo = true; mudanca++;
  if (suspenso) return;
  const agora = Date.now();
  if (timer) clearTimeout(timer); else desde = agora;
  // espera uma pausa de 0,4 s, mas no avanço contínuo grava ao menos a cada 5 s
  timer = setTimeout(() => {
    timer = null;
    const w = state && trabalhador();
    if (!w) { salvarAgora(); return; }
    noPedido = mudanca;
    w.postMessage({ n: ++pedido, txt: JSON.stringify(state) });
  }, Math.max(0, Math.min(400, desde + 5000 - agora)));
}
/** grava já, sem esperar (fechar a aba, trocar de carreira) */
export function salvarAgora() {
  if (timer) clearTimeout(timer);
  timer = null; pedido++;
  if (!sujo || suspenso) return;
  if (grava(state ? compressToUTF16(JSON.stringify(state)) : null)) sujo = false;
}

export function getState(): State | null { return state; }
export function getProblema(): Problema { return problema; }
export function setState(s: State | null) { state = s; mudou(); }
/** roda uma ação do motor e avisa a interface */
export function act<T>(fn: (s: State) => T): T {
  const r = fn(state!);
  mudou();
  return r;
}
function avisa() { ouvintes.forEach(f => f()); }
export function mudou() { versao++; salvar(); avisa(); }

const assina = (cb: () => void) => { ouvintes.add(cb); return () => { ouvintes.delete(cb); }; };
export function useGame(): State | null {
  useSyncExternalStore(assina, () => versao);
  return state;
}
export function useProblema(): Problema { useSyncExternalStore(assina, () => versao); return problema; }

window.addEventListener('beforeunload', salvarAgora);
window.addEventListener('pagehide', salvarAgora);
globalThis.document?.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') salvarAgora(); });
// outra aba gravou: avisa na hora, antes de o jogador avançar aqui à toa
window.addEventListener('storage', e => { if (e.key === KEY && e.newValue !== null && e.newValue !== ultimo && state) poeProblema('outra-aba'); });
