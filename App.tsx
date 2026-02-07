import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  Play, 
  Pause, 
  Mic, 
  Upload, 
  Sparkles, 
  Volume2, 
  Activity, 
  Zap, 
  Waves,
  RefreshCw,
  Gauge,
  Music,
  HelpCircle,
  Circle,
  Square
} from 'lucide-react';
import { AudioSettings, DEFAULT_BANDS, EQBand } from './types';
import { audioEngine } from './services/audioEngine';
import { generateEQPreset } from './services/geminiService';
import Knob from './components/Knob';
import Visualizer from './components/Visualizer';
import InfoModal from './components/InfoModal';

// Dictionary for descriptions - Focused on Speech/Voice
const DESCRIPTIONS: Record<string, { title: string, desc: string }> = {
    // Frequencies
    '60': { title: '60Hz - Rumble (רעשי רקע נמוכים)', desc: 'בדיבור אנושי כמעט אין מידע חשוב בתדר זה. כאן נמצאים בעיקר רעשי מזגן, רעידות שולחן, ו"פופים" (Plosives) חזקים מהמיקרופון. מומלץ לרוב להנמיך כדי לנקות את ההקלטה.' },
    '170': { title: '170Hz - Body/Warmth (גוף וחום)', desc: 'הבסיס של הקול הגברי והנשי הנמוך. הגברה תוסיף "סמכותיות" ומלאות לקול (Radio Voice). הגברה מוגזמת תגרום לקול להישמע עמום ולא ברור (Muddy).' },
    '310': { title: '310Hz - Boxiness (קופסתיות)', desc: 'תדר בעייתי בהרבה חדרים לא מטופלים. יותר מדי מכאן גורם לדיבור להישמע כאילו הוא בוקע מתוך קופסת קרטון או חדר קטן. הנחתה עדינה כאן לרוב "פותחת" את הקול.' },
    '600': { title: '600Hz - Tone (גוון הקול)', desc: 'הגוף המרכזי של הקול. הגברה נותנת תחושת קרבה ומלאות, אך יותר מדי יישמע חלול (Hollow/Honky). חוסר בתדר זה יגרום לקול להישמע דק וחלש.' },
    '1000': { title: '1kHz - Nasality (נזאליות)', desc: 'משפיע על תחושת ה"אף" בקול. אם הדובר נשמע מצונן או מדבר מהאף, הנחתה כאן יכולה לעזור. זהו תחום חשוב למובנות הדיבור.' },
    '3000': { title: '3kHz - Presence (נוכחות ומובנות)', desc: 'התדר הקריטי ביותר להבנת המילים. אחראי על ה"קליק" של העיצורים (כמו ק\', ט\', פ\'). הגברה תוסיף חדות ותקרב את הדובר למאזין. חיוני לפודקאסטים ולקריינות.' },
    '6000': { title: '6kHz - Sibilance (הברות שורקות)', desc: 'כאן נמצאות האותיות השורקות (ס\', ש\', צ\', ז\'). הגברה תוסיף בהירות, אך יותר מדי יגרום לצליל צורם ודוקר באוזן ("S" חזקה מדי). שימוש ב-De-esser מטפל בתחום זה.' },
    '12000': { title: '12kHz - Air (אוויר)', desc: 'מוסיף תחושת יוקרה, "יקרות" ופתיחות להקלטה. נותן את הפירוט העדין של הנשימות והקצוות של המילים. להיזהר לא להגביר רעשי רקע (Hiss).' },
    '14000': { title: '14kHz - Brilliance (ברק)', desc: 'קצוות הקול. משפיע בעיקר על איכות ההקלטה הנתפסת ("Hi-Fi"). בהקלטות דיבור פשוטות לעיתים אין כאן מידע רב.' },
    '16000': { title: '16kHz - Super Air', desc: 'כמעט מחוץ לתחום השמיעה הרלוונטי לדיבור. הגברה כאן בעיקר תוסיף תחושת מרחב סטרילי, אך לרוב אינה נחוצה לדיבור סטנדרטי.' },
    
    // Effects
    'reverb': { title: 'Reverb (הדהוד)', desc: 'לדיבור: יש להשתמש במשורה. מעט ריוורב נותן תחושה טבעית של חדר ומונע סאונד "יבש" מדי. יותר מדי יפגע במובנות הדיבור ויגרום לדובר להישמע רחוק.' },
    'distortion': { title: 'Distortion / Saturation', desc: 'במינונים נמוכים מאוד, מוסיף "אופי" וחספוס רדיופוני (Exciter). במינונים גבוהים משמש לאפקטים מיוחדים (כמו קול בוקע ממכשיר קשר או טלפון ישן).' },
    'pitch': { title: 'Pitch / Speed', desc: 'שינוי מהירות וגובה הקול. שימושי לתיקון הקלטות איטיות או ליצירת אפקטים קומיים/מפחידים.' },
    
    // Compressor
    'threshold': { title: 'Threshold (סף)', desc: 'בדיבור: קריטי לאיזון עוצמות. כאשר הדובר לוחש ואז צועק, הקומפרסור מנמיך את הצעקות (מעבר לסף) כך שניתן להגביר את הכל ולשמוע גם את הלחישות בבירור.' },
    'ratio': { title: 'Ratio (יחס)', desc: 'כמה "חזק" לרסן את הקול כשהוא עובר את הסף. לדיבור נהוג להשתמש ביחס של 2:1 עד 4:1 לקבלת סאונד טבעי ומאוזן (Broadcast Standard).' }
};

const App: React.FC = () => {
  // State
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioSource, setAudioSource] = useState<'file' | 'mic' | 'demo' | null>(null);
  const [bands, setBands] = useState<EQBand[]>(DEFAULT_BANDS);
  const [masterGain, setMasterGain] = useState(0.8);
  const [reverbWet, setReverbWet] = useState(0.0);
  const [distortion, setDistortion] = useState(0);
  
  // New Effects
  const [pitch, setPitch] = useState(1.0); // 0.5 to 2.0
  const [compThreshold, setCompThreshold] = useState(0); // Default 0 (off)
  const [compRatio, setCompRatio] = useState(1); // Default 1:1 (off)

  // Recorder State
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  // AI State
  const [aiPrompt, setAiPrompt] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiMessage, setAiMessage] = useState<string | null>(null);

  // Info Modal State
  const [infoModalOpen, setInfoModalOpen] = useState(false);
  const [modalContent, setModalContent] = useState({ title: '', desc: '' });

  // Refs
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Init Audio Engine
  useEffect(() => {
    // Only init on user interaction usually, handled in handlePlay/etc
  }, []);

  // Update Engine when state changes
  useEffect(() => {
    if (!audioEngine.isInitialized) return;
    
    audioEngine.updateSettings({
      bands,
      masterGain,
      reverbWet,
      distortionAmount: distortion,
      compressorThreshold: compThreshold,
      compressorRatio: compRatio
    });

    // Handle Pitch for Audio Element
    if (audioRef.current) {
        audioRef.current.playbackRate = pitch;
        // preservesPitch = false enables "Vinyl" style pitch shifting (speed changes pitch)
        audioRef.current.preservesPitch = false; 
    }
  }, [bands, masterGain, reverbWet, distortion, pitch, compThreshold, compRatio]);

  // Handlers
  const handleInitAudio = async () => {
     await audioEngine.init();
     audioEngine.resume();
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await handleInitAudio();
      const url = URL.createObjectURL(file);
      if (audioRef.current) {
        audioRef.current.src = url;
        audioRef.current.play();
        audioEngine.connectAudioElement(audioRef.current);
        setIsPlaying(true);
        setAudioSource('file');
      }
    }
  };

  const handleMicSelect = async () => {
    await handleInitAudio();
    if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = "";
    }
    await audioEngine.connectMicrophone();
    setIsPlaying(true);
    setAudioSource('mic');
  };

  const handleRecordToggle = async () => {
    if (isRecording) {
        // Stop Recording
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            mediaRecorderRef.current.stop();
        }
        setIsRecording(false);
    } else {
        // Start Recording
        try {
            await handleInitAudio();
            // Stop current playback/mic
            if (audioRef.current) {
                audioRef.current.pause();
                setIsPlaying(false);
            }
            
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const recorder = new MediaRecorder(stream);
            mediaRecorderRef.current = recorder;
            chunksRef.current = [];

            recorder.ondataavailable = (e) => {
                if (e.data.size > 0) {
                    chunksRef.current.push(e.data);
                }
            };

            recorder.onstop = () => {
                // Stop all tracks to release microphone
                stream.getTracks().forEach(track => track.stop());

                const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
                const url = URL.createObjectURL(blob);
                
                if (audioRef.current) {
                    audioRef.current.src = url;
                    audioEngine.connectAudioElement(audioRef.current);
                    setAudioSource('file'); // Treat as file so pitch shifting works
                    setIsPlaying(true);
                    audioRef.current.play().catch(e => console.error("Playback failed", e));
                }
            };

            recorder.start();
            setIsRecording(true);

        } catch (err) {
            console.error("Microphone access error:", err);
            setAiMessage("Error accessing microphone for recording.");
        }
    }
  };

  const handlePlayPause = async () => {
    await handleInitAudio();
    if (audioSource === 'file' && audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
      setIsPlaying(!isPlaying);
    } else if (audioSource === 'mic') {
        setIsPlaying(!isPlaying);
    }
  };

  const updateBand = useCallback((id: number, gain: number, freq?: number) => {
    setBands(prev => prev.map(b => {
        if (b.id !== id) return b;
        return { 
            ...b, 
            gain,
            frequency: freq !== undefined ? freq : b.frequency
        };
    }));
  }, []);

  const handleAIGenerate = async () => {
    if (!aiPrompt.trim()) return;
    
    setIsGenerating(true);
    setAiMessage(null);
    
    try {
      const preset = await generateEQPreset(aiPrompt);
      if (preset) {
        const newBands = bands.map((b, i) => ({
          ...b,
          gain: preset.bands[i] || 0
        }));
        setBands(newBands);
        setReverbWet(preset.reverb);
        setDistortion(preset.distortion);
        setPitch(preset.pitch || 1.0);
        setCompThreshold(preset.compressorThreshold || -24);
        setCompRatio(preset.compressorRatio || 12);
        
        setAiMessage(`Applied: ${preset.name} - ${preset.description}`);
      } else {
        setAiMessage("Could not generate preset. Please try again.");
      }
    } catch (e) {
      setAiMessage("Error connecting to AI.");
    } finally {
      setIsGenerating(false);
    }
  };

  const resetEQ = () => {
    setBands(DEFAULT_BANDS);
    setReverbWet(0);
    setDistortion(0);
    setMasterGain(0.8);
    setPitch(1.0);
    setCompThreshold(0);
    setCompRatio(1);
    setAiMessage(null);
  };

  const openInfo = (key: string) => {
      if (DESCRIPTIONS[key]) {
          setModalContent(DESCRIPTIONS[key]);
          setInfoModalOpen(true);
      } else {
          // Fallback if key not found (approximate frequency)
          setModalContent({ 
              title: `${key}Hz`, 
              desc: 'תחום תדרים זה משפיע על גוון הקול באזור זה.' 
          });
          setInfoModalOpen(true);
      }
  };

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 flex flex-col items-center p-4 md:p-8 font-inter">
      
      <InfoModal 
        isOpen={infoModalOpen}
        onClose={() => setInfoModalOpen(false)}
        title={modalContent.title}
        description={modalContent.desc}
      />

      {/* Hidden Audio Element for File Playback */}
      <audio ref={audioRef} loop onEnded={() => setIsPlaying(false)} crossOrigin="anonymous" />
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleFileSelect} 
        accept="audio/*" 
        className="hidden" 
      />

      {/* Header */}
      <header className="w-full max-w-6xl flex flex-col md:flex-row justify-between items-center mb-8 gap-4">
        <div className="flex items-center gap-3">
            <div className="p-3 bg-blue-600 rounded-lg shadow-lg shadow-blue-500/30">
                <Activity className="w-8 h-8 text-white" />
            </div>
            <div>
                <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-emerald-400">
                SonicSculpt AI
                </h1>
                <p className="text-gray-500 text-sm">Professional Voice Equalizer</p>
            </div>
        </div>

        {/* Transport Controls */}
        <div className="flex items-center gap-2 bg-gray-900 p-2 rounded-xl border border-gray-800">
            <button 
                onClick={() => fileInputRef.current?.click()}
                className={`p-3 rounded-lg hover:bg-gray-800 transition ${audioSource === 'file' ? 'text-blue-400' : 'text-gray-400'}`}
                title="Upload File"
            >
                <Upload size={20} />
            </button>
            <button 
                onClick={handleMicSelect}
                className={`p-3 rounded-lg hover:bg-gray-800 transition ${audioSource === 'mic' ? 'text-red-500 animate-pulse' : 'text-gray-400'}`}
                title="Live Microphone Passthrough"
            >
                <Mic size={20} />
            </button>
            <button 
                onClick={handleRecordToggle}
                className={`p-3 rounded-lg hover:bg-gray-800 transition ${isRecording ? 'text-red-500 animate-pulse bg-red-900/20' : 'text-gray-400'}`}
                title={isRecording ? "Stop Recording" : "Record Clip & Play"}
            >
                {isRecording ? <Square size={20} fill="currentColor" /> : <Circle size={20} fill="currentColor" className="text-red-600" />}
            </button>

            <div className="w-px h-8 bg-gray-800 mx-2"></div>
            <button 
                onClick={handlePlayPause}
                className={`p-4 rounded-full transition shadow-lg ${isPlaying ? 'bg-yellow-500 hover:bg-yellow-400 text-black' : 'bg-green-600 hover:bg-green-500 text-white'}`}
            >
                {isPlaying ? <Pause fill="currentColor" /> : <Play fill="currentColor" className="ml-1" />}
            </button>
        </div>
      </header>

      {/* Main Work Area */}
      <main className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Visuals & EQ Graph (Takes 8 cols) */}
        <section className="lg:col-span-8 flex flex-col gap-6">
            
            {/* Visualizer Container */}
            <div className="relative w-full aspect-[2/1] lg:aspect-[2.5/1]">
                 <Visualizer 
                    analyser={audioEngine['analyserNode']} 
                    bands={bands} 
                    onBandChange={updateBand}
                    width={1000} 
                    height={400}
                 />
                 <div className="absolute top-4 left-4 bg-black/50 backdrop-blur px-3 py-1 rounded text-xs text-emerald-400 border border-emerald-900/50 pointer-events-none">
                    Real-time Spectrum & Parametric EQ (Drag Points)
                 </div>
                 {isRecording && (
                    <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center bg-black/70 p-6 rounded-xl backdrop-blur-md border border-red-500/50">
                        <div className="w-4 h-4 bg-red-500 rounded-full animate-ping mb-4"></div>
                        <span className="text-white font-bold text-lg">Recording...</span>
                        <span className="text-gray-400 text-sm mt-2">Click Stop to Process</span>
                    </div>
                 )}
            </div>

            {/* EQ Sliders / Knobs Bank */}
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
                <div className="flex justify-between items-center mb-6">
                    <h2 className="text-lg font-semibold flex items-center gap-2">
                        <Waves size={18} className="text-blue-400"/> Frequency Bands
                    </h2>
                    <button onClick={resetEQ} className="text-xs flex items-center gap-1 text-gray-500 hover:text-white transition">
                        <RefreshCw size={12} /> Reset
                    </button>
                </div>
                
                {/* Responsive Grid for knobs - LTR to match Spectrum Graph */}
                <div className="grid grid-cols-5 md:grid-cols-10 gap-y-6 gap-x-2 justify-items-center" dir="ltr">
                    {bands.map((band) => (
                        <div key={band.id} className="flex flex-col items-center gap-1">
                             <Knob 
                                key={band.id}
                                value={band.gain}
                                min={-12}
                                max={12}
                                onChange={(val) => updateBand(band.id, val)}
                                label=""
                                unit="dB"
                                size={50}
                                color="#10b981"
                                formatValue={(v) => (v > 0 ? '+' : '') + v.toFixed(1)}
                            />
                            <div className="flex flex-col items-center gap-0.5 -mt-1">
                                <span className="text-[10px] text-gray-500 font-mono">
                                    {band.frequency < 1000 
                                        ? Math.round(band.frequency) 
                                        : (band.frequency/1000).toFixed(1) + 'k'}
                                </span>
                                <button 
                                    onClick={() => openInfo(Math.round(band.frequency).toString())}
                                    className="text-gray-600 hover:text-blue-400 transition"
                                    title="מידע נוסף"
                                >
                                    <HelpCircle size={10} />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

        </section>

        {/* Right Column: AI, Global FX, Master (Takes 4 cols) */}
        <section className="lg:col-span-4 flex flex-col gap-6">
            
            {/* AI Generator Panel */}
            <div className="bg-gradient-to-b from-gray-800 to-gray-900 rounded-xl p-6 border border-gray-700 shadow-xl relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4 opacity-10">
                    <Sparkles size={100} />
                </div>
                
                <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-purple-300">
                    <Sparkles className="text-purple-400" /> AI Sound Sculptor
                </h2>
                
                <p className="text-sm text-gray-400 mb-4">
                    Describe the voice tone you want (e.g., "Crisp Podcast", "Old Radio", "Deep Voice").
                </p>
                
                <div className="space-y-3">
                    <textarea 
                        className="w-full bg-gray-950 border border-gray-700 rounded-lg p-3 text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none resize-none h-24"
                        placeholder="Enter description here..."
                        value={aiPrompt}
                        onChange={(e) => setAiPrompt(e.target.value)}
                        dir="auto"
                    />
                    
                    <button 
                        onClick={handleAIGenerate}
                        disabled={isGenerating}
                        className="w-full py-3 bg-purple-600 hover:bg-purple-500 disabled:bg-gray-700 rounded-lg font-medium transition flex justify-center items-center gap-2"
                    >
                        {isGenerating ? (
                            <>Processing...</>
                        ) : (
                            <>Generate Preset <Sparkles size={16}/></>
                        )}
                    </button>

                    {aiMessage && (
                        <div className={`text-xs p-2 rounded border ${aiMessage.includes("Error") ? "bg-red-900/30 border-red-800 text-red-200" : "bg-green-900/30 border-green-800 text-green-200"}`}>
                            {aiMessage}
                        </div>
                    )}
                </div>
            </div>

            {/* Effects Rack */}
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
                <h2 className="text-lg font-semibold mb-6 flex items-center gap-2 text-orange-400">
                    <Zap size={18} /> Effects Rack
                </h2>
                
                <div className="grid grid-cols-2 gap-x-4 gap-y-8 justify-items-center">
                    <Knob 
                        value={reverbWet * 100} 
                        min={0} 
                        max={100} 
                        onChange={(v) => setReverbWet(v / 100)} 
                        label="Reverb"
                        unit="%"
                        color="#f59e0b"
                        size={60}
                        onHelp={() => openInfo('reverb')}
                    />
                    <Knob 
                        value={distortion} 
                        min={0} 
                        max={100} 
                        onChange={setDistortion} 
                        label="Distortion" 
                        unit="%"
                        color="#ef4444"
                        size={60}
                        onHelp={() => openInfo('distortion')}
                    />
                     <Knob 
                        value={pitch} 
                        min={0.5} 
                        max={2.0} 
                        onChange={setPitch} 
                        label="Pitch / Speed" 
                        unit="x"
                        color="#ec4899"
                        size={60}
                        formatValue={(v) => v.toFixed(2)}
                        onHelp={() => openInfo('pitch')}
                    />
                     <div className="text-xs text-center text-gray-500 col-span-2 -mt-4 mb-2">
                        *Pitch available for files only
                     </div>
                </div>

                {/* Compressor Section */}
                <div className="mt-6 pt-6 border-t border-gray-800">
                    <h3 className="text-sm font-semibold mb-4 text-cyan-400 flex items-center gap-2">
                         <Gauge size={14} /> Dynamics (Compressor)
                    </h3>
                    <div className="grid grid-cols-2 gap-4 justify-items-center">
                        <Knob 
                            value={compThreshold} 
                            min={-60} 
                            max={0} 
                            onChange={setCompThreshold} 
                            label="Threshold" 
                            unit="dB"
                            color="#06b6d4"
                            size={50}
                            formatValue={(v) => Math.round(v).toString()}
                            onHelp={() => openInfo('threshold')}
                        />
                        <Knob 
                            value={compRatio} 
                            min={1} 
                            max={20} 
                            onChange={setCompRatio} 
                            label="Ratio" 
                            unit=":1"
                            color="#06b6d4"
                            size={50}
                            formatValue={(v) => v.toFixed(1)}
                            onHelp={() => openInfo('ratio')}
                        />
                    </div>
                </div>
            </div>

            {/* Master Section */}
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 mt-auto">
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-lg font-semibold flex items-center gap-2 text-white">
                        <Volume2 size={18} /> Master Output
                    </h2>
                    <span className="text-2xl font-mono text-blue-400">{Math.round(masterGain * 100)}%</span>
                </div>
                <input 
                    type="range" 
                    min="0" 
                    max="1.5" 
                    step="0.01" 
                    value={masterGain}
                    onChange={(e) => setMasterGain(parseFloat(e.target.value))}
                    className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
                />
            </div>

        </section>
      </main>
    </div>
  );
};

export default App;