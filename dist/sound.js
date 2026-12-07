// Sons mecânicos locais, sintetizados; nenhum arquivo ou serviço externo.
export class MechanicalAudio {
  constructor() {
    this.enabled = true;
    try {
      this.enabled = localStorage.getItem('painel-industrial-sounds') !== 'off';
    } catch {}
    this.context = null;
  }
  save() {
    try {
      localStorage.setItem('painel-industrial-sounds', this.enabled ? 'on' : 'off');
    } catch {}
  }
  unlock() {
    if (!this.enabled) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      this.context ??= new Audio();
      if (this.context.state === 'suspended') this.context.resume().catch(() => {});
    } catch {}
  }
  play(kind) {
    if (!this.enabled) return;
    this.unlock();
    const c = this.context;
    if (!c || c.state !== 'running') return;
    try {
      const configs = {
        pickup: [0.035, 950, 0.035],
        snap: [0.12, 1800, 0.12],
        press: [0.075, 1100, 0.09],
        retention: [0.1, 500, 0.06],
        tighten: [0.17, 2400, 0.08],
        cut: [0.08, 3300, 0.1],
        strip: [0.14, 1700, 0.05],
        label: [0.12, 3200, 0.035],
      };
      const [duration, frequency, volume] = configs[kind] || configs.press,
        now = c.currentTime;
      const burst = (offset, level) => {
        const n = Math.ceil(c.sampleRate * duration),
          buffer = c.createBuffer(1, n, c.sampleRate),
          samples = buffer.getChannelData(0);
        for (let i = 0; i < n; i++) samples[i] = (Math.random() * 2 - 1) * Math.exp((-i / n) * 7);
        const source = c.createBufferSource(),
          filter = c.createBiquadFilter(),
          gain = c.createGain();
        source.buffer = buffer;
        filter.type = 'bandpass';
        filter.frequency.value = frequency;
        filter.Q.value = 0.7;
        gain.gain.setValueAtTime(volume * level, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + duration);
        source.connect(filter);
        filter.connect(gain);
        gain.connect(c.destination);
        source.start(now + offset);
        source.onended = () => {
          source.disconnect();
          filter.disconnect();
          gain.disconnect();
        };
      };
      burst(0, 1);
      if (['snap', 'tighten', 'press'].includes(kind)) burst(kind === 'tighten' ? 0.085 : 0.035, 0.65);
    } catch {}
  }
}
