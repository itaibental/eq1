export interface EQBand {
  id: number;
  frequency: number;
  gain: number; // -12 to +12 dB
  Q: number;
  type: 'lowshelf' | 'peaking' | 'highshelf';
}

export interface AudioSettings {
  bands: EQBand[];
  masterGain: number;
  reverbWet: number; // 0 to 1
  distortionAmount: number; // 0 to 100
  compressorThreshold: number; // -60 to 0 dB
  compressorRatio: number; // 1 to 20
}

export const DEFAULT_BANDS: EQBand[] = [
  { id: 0, frequency: 60, gain: 0, Q: 1, type: 'lowshelf' },
  { id: 1, frequency: 170, gain: 0, Q: 1, type: 'peaking' },
  { id: 2, frequency: 310, gain: 0, Q: 1, type: 'peaking' },
  { id: 3, frequency: 600, gain: 0, Q: 1, type: 'peaking' },
  { id: 4, frequency: 1000, gain: 0, Q: 1, type: 'peaking' },
  { id: 5, frequency: 3000, gain: 0, Q: 1, type: 'peaking' },
  { id: 6, frequency: 6000, gain: 0, Q: 1, type: 'peaking' },
  { id: 7, frequency: 12000, gain: 0, Q: 1, type: 'peaking' },
  { id: 8, frequency: 14000, gain: 0, Q: 1, type: 'peaking' },
  { id: 9, frequency: 16000, gain: 0, Q: 1, type: 'highshelf' },
];

export interface AIPresetResponse {
  name: string;
  description: string;
  bands: number[]; // Array of 10 gain values
  reverb: number;
  distortion: number;
  pitch: number; // 0.5 to 2.0
  compressorThreshold: number;
  compressorRatio: number;
}
