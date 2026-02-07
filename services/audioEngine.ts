import { AudioSettings, EQBand } from '../types';

class AudioEngine {
  private context: AudioContext | null = null;
  private sourceNode: MediaElementAudioSourceNode | MediaStreamAudioSourceNode | null = null;
  private bandNodes: BiquadFilterNode[] = [];
  private masterGainNode: GainNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private dryGainNode: GainNode | null = null; // For dry signal in reverb mix
  private wetGainNode: GainNode | null = null; // For wet signal in reverb mix
  private distortionNode: WaveShaperNode | null = null;
  private compressorNode: DynamicsCompressorNode | null = null;
  
  public isInitialized = false;

  constructor() {}

  async init() {
    if (this.isInitialized) return;
    
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    this.context = new AudioContextClass();
    
    // Create Nodes
    this.masterGainNode = this.context.createGain();
    this.analyserNode = this.context.createAnalyser();
    this.analyserNode.fftSize = 2048;
    this.analyserNode.smoothingTimeConstant = 0.8;
    
    this.reverbNode = this.context.createConvolver();
    this.dryGainNode = this.context.createGain();
    this.wetGainNode = this.context.createGain();
    this.distortionNode = this.context.createWaveShaper();
    
    this.compressorNode = this.context.createDynamicsCompressor();
    this.compressorNode.knee.value = 30;
    this.compressorNode.attack.value = 0.003;
    this.compressorNode.release.value = 0.25;

    // Generate simple impulse response for reverb
    this.reverbNode.buffer = this.impulseResponse(2, 2, false);

    // Initial Distortion Curve
    this.distortionNode.curve = this.makeDistortionCurve(0);
    this.distortionNode.oversample = '4x';

    this.isInitialized = true;
  }

  // Connects a HTMLAudioElement source
  connectAudioElement(audioElement: HTMLAudioElement) {
    if (!this.context || !this.masterGainNode) return;
    
    if (this.sourceNode) {
      this.sourceNode.disconnect();
    }

    this.sourceNode = this.context.createMediaElementSource(audioElement);
    this.buildChain();
  }

  // Connects Microphone
  async connectMicrophone() {
    if (!this.context || !this.masterGainNode) return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (this.sourceNode) {
        this.sourceNode.disconnect();
      }
      this.sourceNode = this.context.createMediaStreamSource(stream);
      this.buildChain();
    } catch (err) {
      console.error("Error accessing microphone", err);
      throw err;
    }
  }

  private buildChain() {
    if (!this.context || !this.sourceNode || !this.masterGainNode || !this.analyserNode || !this.distortionNode || !this.reverbNode || !this.dryGainNode || !this.wetGainNode || !this.compressorNode) return;

    // Disconnect everything first (simplified)
    try { this.sourceNode.disconnect(); } catch(e) {}
    try { this.distortionNode.disconnect(); } catch(e) {}
    try { this.bandNodes.forEach(b => b.disconnect()); } catch(e) {}
    try { this.compressorNode.disconnect(); } catch(e) {}
    try { this.dryGainNode.disconnect(); } catch(e) {}
    try { this.reverbNode.disconnect(); } catch(e) {}
    try { this.wetGainNode.disconnect(); } catch(e) {}
    try { this.masterGainNode.disconnect(); } catch(e) {}
    
    // Chain: Source -> Distortion -> EQ Bands -> Compressor -> (Reverb Split) -> Master -> Analyser -> Dest
    
    let currentNode: AudioNode = this.sourceNode;

    // 1. Distortion
    currentNode.connect(this.distortionNode);
    currentNode = this.distortionNode;

    // 2. EQ Bands (Series)
    if (this.bandNodes.length > 0) {
      this.bandNodes.forEach(band => {
        currentNode.connect(band);
        currentNode = band;
      });
    }

    // 3. Compressor
    currentNode.connect(this.compressorNode);
    currentNode = this.compressorNode;

    // 4. Reverb (Parallel)
    currentNode.connect(this.dryGainNode);
    currentNode.connect(this.reverbNode);
    this.reverbNode.connect(this.wetGainNode);

    // 5. Connect both to Master
    this.dryGainNode.connect(this.masterGainNode);
    this.wetGainNode.connect(this.masterGainNode);

    // 6. Master -> Analyser -> Dest
    this.masterGainNode.connect(this.analyserNode);
    this.analyserNode.connect(this.context.destination);
  }

  updateSettings(settings: AudioSettings) {
    if (!this.context) return;

    const currentTime = this.context.currentTime;

    // Update EQ Bands
    if (this.bandNodes.length !== settings.bands.length) {
      this.bandNodes = settings.bands.map(band => {
        const node = this.context!.createBiquadFilter();
        node.type = band.type;
        node.frequency.value = band.frequency;
        node.Q.value = band.Q;
        node.gain.value = band.gain;
        return node;
      });
      if (this.sourceNode) this.buildChain();
    } else {
      settings.bands.forEach((band, index) => {
        const node = this.bandNodes[index];
        // Smooth transitions
        node.gain.setTargetAtTime(band.gain, currentTime, 0.1);
        node.frequency.setTargetAtTime(band.frequency, currentTime, 0.1);
      });
    }

    // Update Master Gain
    if (this.masterGainNode) {
      this.masterGainNode.gain.setTargetAtTime(settings.masterGain, currentTime, 0.1);
    }

    // Update Reverb Mix
    if (this.dryGainNode && this.wetGainNode) {
      this.wetGainNode.gain.setTargetAtTime(settings.reverbWet, currentTime, 0.1);
      this.dryGainNode.gain.setTargetAtTime(1 - settings.reverbWet, currentTime, 0.1);
    }

    // Update Distortion
    if (this.distortionNode) {
        this.distortionNode.curve = this.makeDistortionCurve(settings.distortionAmount);
    }

    // Update Compressor
    if (this.compressorNode) {
      this.compressorNode.threshold.setTargetAtTime(settings.compressorThreshold, currentTime, 0.1);
      this.compressorNode.ratio.setTargetAtTime(settings.compressorRatio, currentTime, 0.1);
    }
  }

  getAnalyserData(array: Uint8Array) {
    if (this.analyserNode) {
      this.analyserNode.getByteFrequencyData(array);
    }
  }

  resume() {
    if (this.context && this.context.state === 'suspended') {
      this.context.resume();
    }
  }

  // Utilities
  private impulseResponse(duration: number, decay: number, reverse: boolean) {
    if (!this.context) return this.context!.createBuffer(2, 2, 44100); 
    const sampleRate = this.context.sampleRate;
    const length = sampleRate * duration;
    const impulse = this.context.createBuffer(2, length, sampleRate);
    const left = impulse.getChannelData(0);
    const right = impulse.getChannelData(1);

    for (let i = 0; i < length; i++) {
      const n = reverse ? length - i : i;
      left[i] = (Math.random() * 2 - 1) * Math.pow(1 - n / length, decay);
      right[i] = (Math.random() * 2 - 1) * Math.pow(1 - n / length, decay);
    }
    return impulse;
  }

  private makeDistortionCurve(amount: number) {
    const k = typeof amount === 'number' ? amount : 50;
    const n_samples = 44100;
    const curve = new Float32Array(n_samples);
    const deg = Math.PI / 180;
    
    if (amount === 0) {
        for (let i = 0 ; i < n_samples; ++i ) {
            const x = (i * 2) / n_samples - 1;
            curve[i] = x;
        }
        return curve;
    }

    for (let i = 0; i < n_samples; ++i) {
      const x = (i * 2) / n_samples - 1;
      curve[i] = (3 + k) * x * 20 * deg / (Math.PI + k * Math.abs(x));
    }
    return curve;
  }
}

export const audioEngine = new AudioEngine();
