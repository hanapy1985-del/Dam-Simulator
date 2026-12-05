/**
 * Procedural Web Audio API synthesizer for dam spillway roar, turbine hum,
 * storm rain, and structural danger alarm. Zero external audio asset files.
 */
export class DamAudioEngine {
  private ctx: AudioContext | null = null;
  private waterGain: GainNode | null = null;
  private waterFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private turbineOsc: OscillatorNode | null = null;
  private turbineGain: GainNode | null = null;
  private alarmTimer = 0;
  private enabled = false;

  public setEnabled(enable: boolean): void {
    this.enabled = enable;
    if (enable && !this.ctx) {
      this.init();
    }
    if (this.ctx) {
      if (enable && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (!enable) {
        const now = this.ctx.currentTime;
        this.waterGain?.gain.setTargetAtTime(0, now, 0.08);
        this.rainGain?.gain.setTargetAtTime(0, now, 0.08);
        this.turbineGain?.gain.setTargetAtTime(0, now, 0.08);
      }
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private init(): void {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);

    // Brown/Pink-ish noise for natural rushing water
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.03 * white) / 1.03;
      lastOut = data[i];
      data[i] *= 3.2;
    }

    // Spillway roar source
    const waterSrc = this.ctx.createBufferSource();
    waterSrc.buffer = noiseBuffer;
    waterSrc.loop = true;

    this.waterFilter = this.ctx.createBiquadFilter();
    this.waterFilter.type = 'lowpass';
    this.waterFilter.frequency.value = 320;

    this.waterGain = this.ctx.createGain();
    this.waterGain.gain.value = 0;

    waterSrc.connect(this.waterFilter);
    this.waterFilter.connect(this.waterGain);
    this.waterGain.connect(this.ctx.destination);
    waterSrc.start();

    // Storm rain hiss source
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = noiseBuffer;
    rainSrc.loop = true;

    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'highpass';
    rainFilter.frequency.value = 1400;

    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;

    rainSrc.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.ctx.destination);
    rainSrc.start();

    // Turbine generator hum
    this.turbineOsc = this.ctx.createOscillator();
    this.turbineOsc.type = 'triangle';
    this.turbineOsc.frequency.value = 95;

    this.turbineGain = this.ctx.createGain();
    this.turbineGain.gain.value = 0;

    this.turbineOsc.connect(this.turbineGain);
    this.turbineGain.connect(this.ctx.destination);
    this.turbineOsc.start();
  }

  public update(
    dt: number,
    outflowNorm: number,
    powerNorm: number,
    rainIntensity: number,
    isDanger: boolean
  ): void {
    if (!this.enabled || !this.ctx) return;

    const now = this.ctx.currentTime;
    if (this.waterGain && this.waterFilter) {
      const targetVol = Math.min(0.28, outflowNorm * 0.25);
      this.waterGain.gain.setTargetAtTime(targetVol, now, 0.12);
      this.waterFilter.frequency.setTargetAtTime(260 + outflowNorm * 950, now, 0.12);
    }

    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(rainIntensity * 0.08, now, 0.2);
    }

    if (this.turbineGain && this.turbineOsc) {
      this.turbineGain.gain.setTargetAtTime(powerNorm * 0.032, now, 0.15);
      this.turbineOsc.frequency.setTargetAtTime(75 + powerNorm * 45, now, 0.2);
    }

    if (isDanger) {
      this.alarmTimer += dt;
      if (this.alarmTimer >= 1.6) {
        this.alarmTimer = 0;
        this.playWarningBeep();
      }
    } else {
      this.alarmTimer = 1.2;
    }
  }

  private playWarningBeep(): void {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.18);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
