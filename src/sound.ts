/**
 * Sons do terminal, sintetizados com a Web Audio API (nenhum arquivo de áudio).
 * O contexto de áudio só nasce depois do primeiro clique ou tecla, como exigem os navegadores;
 * antes disso, play() não faz nada. Liga/desliga fica salvo em ia-visual:sound.
 */
import { KEYS, read, write } from './storage';

export type Sfx =
  | 'send'     // ação aceita
  | 'error'    // ação falhou
  | 'commit'   // resultado importante (ex.: resposta final do agente)
  | 'merge'    // acorde (ex.: várias fontes combinadas)
  | 'tick'     // ajuste fino (slider, seleção)
  | 'decode'   // título decodificando
  | 'step'     // trocou de passo ou de aula
  | 'tab'      // trocou de aba ou de visão
  | 'success'  // desafio concluído
  | 'open'     // abriu busca ou editor
  | 'power-on'
  | 'power-off'
  | 'key'       // tecla comum no terminal
  | 'key-space' // espaço
  | 'key-back'  // apagar
  | 'key-tab';  // autocompletar ou histórico

type Wave = OscillatorType;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let unlocked = false;
let enabled = read<boolean>(KEYS.sound, true);
const listeners = new Set<(on: boolean) => void>();
const lastAt: Partial<Record<Sfx, number>> = {};

function audio(): AudioContext | null {
  if (!unlocked) return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 6;
    master = ctx.createGain();
    master.gain.value = 0.32;
    master.connect(comp).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

if (typeof window !== 'undefined') {
  const unlock = () => {
    unlocked = true;
    audio();
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
}

interface ToneOpts { freq: number; to?: number; wave?: Wave; dur: number; gain?: number; at?: number; attack?: number; filter?: number }

function tone(a: AudioContext, { freq, to, wave = 'sine', dur, gain = 0.25, at = 0, attack = 0.004, filter }: ToneOpts) {
  const t = a.currentTime + at;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node: AudioNode = osc;
  if (filter) {
    const f = a.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = filter;
    node = node.connect(f);
  }
  node.connect(g).connect(master!);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

let noiseBuf: AudioBuffer | null = null;
function whoosh(a: AudioContext, { from, to, dur, gain = 0.12, at = 0 }: { from: number; to: number; dur: number; gain?: number; at?: number }) {
  if (!noiseBuf) {
    noiseBuf = a.createBuffer(1, a.sampleRate * 0.5, a.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = a.currentTime + at;
  const src = a.createBufferSource();
  src.buffer = noiseBuf;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 3;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master!);
  src.start(t);
  src.stop(t + dur + 0.02);
}

/** Estalo curto de tecla: ruído filtrado em alta + um bipe mínimo, com leve variação de altura. */
function click(a: AudioContext, { freq, gain, bright }: { freq: number; gain: number; bright: number }) {
  if (!noiseBuf) {
    noiseBuf = a.createBuffer(1, a.sampleRate * 0.5, a.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = a.currentTime;
  const src = a.createBufferSource();
  src.buffer = noiseBuf;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 1.4;
  f.frequency.value = bright;
  const g = a.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.022);
  src.connect(f).connect(g).connect(master!);
  src.start(t, Math.random() * 0.4);
  src.stop(t + 0.03);
  tone(a, { freq, wave: 'triangle', dur: 0.03, gain: gain * 0.35, attack: 0.002 });
}

const vary = (base: number, spread: number) => base * (1 + (Math.random() - 0.5) * spread);

const PATCHES: Record<Sfx, (a: AudioContext) => void> = {
  tick: (a) => tone(a, { freq: vary(3200, 0.08), wave: 'square', dur: 0.012, gain: 0.025, filter: 5000 }),
  decode: (a) => {
    for (let i = 0; i < 6; i++) tone(a, { freq: vary(1800 + i * 260, 0.15), wave: 'square', dur: 0.02, gain: 0.03, filter: 6000, at: i * 0.045 });
    tone(a, { freq: 2600, wave: 'sine', dur: 0.12, gain: 0.05, at: 0.28 });
  },
  key: (a) => click(a, { freq: vary(2100, 0.12), gain: 0.16, bright: vary(5200, 0.2) }),
  'key-space': (a) => click(a, { freq: vary(1300, 0.06), gain: 0.18, bright: 3000 }),
  'key-back': (a) => click(a, { freq: vary(900, 0.06), gain: 0.15, bright: 2200 }),
  'key-tab': (a) => {
    click(a, { freq: 1600, gain: 0.12, bright: 4200 });
    tone(a, { freq: 1600, to: 2400, wave: 'sine', dur: 0.07, gain: 0.07, at: 0.02 });
  },
  send: (a) => {
    tone(a, { freq: 1240, wave: 'triangle', dur: 0.05, gain: 0.12 });
    tone(a, { freq: 1860, wave: 'triangle', dur: 0.06, gain: 0.08, at: 0.045 });
  },
  error: (a) => {
    tone(a, { freq: 190, to: 140, wave: 'sawtooth', dur: 0.13, gain: 0.2, filter: 900 });
    tone(a, { freq: 190, to: 120, wave: 'sawtooth', dur: 0.16, gain: 0.2, filter: 900, at: 0.15 });
  },
  commit: (a) => {
    tone(a, { freq: 520, to: 1480, wave: 'sine', dur: 0.12, gain: 0.16 });
    tone(a, { freq: 1480, wave: 'sine', dur: 0.38, gain: 0.2, at: 0.11 });
    tone(a, { freq: 2960, wave: 'sine', dur: 0.2, gain: 0.05, at: 0.11 });
  },
  merge: (a) => {
    tone(a, { freq: 520, to: 1480, wave: 'sine', dur: 0.12, gain: 0.14 });
    tone(a, { freq: 1175, wave: 'sine', dur: 0.45, gain: 0.16, at: 0.11 });
    tone(a, { freq: 1480, wave: 'sine', dur: 0.45, gain: 0.16, at: 0.16 });
    tone(a, { freq: 1760, wave: 'sine', dur: 0.4, gain: 0.1, at: 0.21 });
  },
  step: (a) => {
    whoosh(a, { from: 700, to: 3200, dur: 0.18, gain: 0.1 });
    tone(a, { freq: 980, wave: 'triangle', dur: 0.06, gain: 0.08, at: 0.12 });
  },
  tab: (a) => tone(a, { freq: 2400, wave: 'square', dur: 0.018, gain: 0.04, filter: 4000 }),
  success: (a) => {
    [660, 880, 1320, 1760].forEach((f, i) => tone(a, { freq: f, wave: 'triangle', dur: 0.22, gain: 0.16, at: i * 0.08 }));
    tone(a, { freq: 2640, wave: 'sine', dur: 0.5, gain: 0.05, at: 0.32 });
  },
  open: (a) => tone(a, { freq: 700, to: 1100, wave: 'triangle', dur: 0.08, gain: 0.1 }),
  'power-on': (a) => {
    tone(a, { freq: 180, to: 900, wave: 'triangle', dur: 0.22, gain: 0.14 });
    tone(a, { freq: 1320, wave: 'sine', dur: 0.15, gain: 0.08, at: 0.2 });
  },
  'power-off': (a) => tone(a, { freq: 900, to: 160, wave: 'triangle', dur: 0.26, gain: 0.14 }),
};

/** Toca um efeito. Ignorado se o som está desligado ou se ainda não houve interação. */
export function play(sfx: Sfx) {
  if (!enabled) return;
  const a = audio();
  if (!a || !master) return;
  const now = performance.now();
  if (now - (lastAt[sfx] ?? 0) < (sfx.startsWith('key') || sfx === 'tick' ? 16 : 70)) return; // evita empilhar o mesmo som
  lastAt[sfx] = now;
  try { PATCHES[sfx](a); } catch { /* áudio indisponível */ }
}

export function soundOn() {
  return enabled;
}

export function setSound(on: boolean) {
  enabled = on;
  write(KEYS.sound, on);
  listeners.forEach((l) => l(on));
  if (on) {
    unlocked = true;
    play('power-on');
  }
}

export function onSoundChange(l: (on: boolean) => void) {
  listeners.add(l);
  return () => { listeners.delete(l); };
}
