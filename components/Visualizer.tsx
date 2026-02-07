import React, { useRef, useEffect, useState } from 'react';
import { EQBand } from '../types';

interface VisualizerProps {
  analyser: AnalyserNode | null;
  bands: EQBand[];
  onBandChange: (id: number, gain: number, frequency: number) => void;
  width?: number;
  height?: number;
}

const Visualizer: React.FC<VisualizerProps> = ({ analyser, bands, onBandChange, width = 1000, height = 400 }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [draggedBandId, setDraggedBandId] = useState<number | null>(null);
  const [hoveredBandId, setHoveredBandId] = useState<number | null>(null);

  // Constants for scale
  const minF = 20;
  const maxF = 20000;
  const minLog = Math.log(minF);
  const maxLog = Math.log(maxF);

  // Convert Frequency to X coordinate (Logarithmic)
  const freqToX = (freq: number) => {
    const scale = (Math.log(freq) - minLog) / (maxLog - minLog);
    return scale * width;
  };

  // Convert X to Frequency
  const xToFreq = (x: number) => {
    const scale = x / width;
    const logFreq = scale * (maxLog - minLog) + minLog;
    return Math.exp(logFreq);
  };

  // Convert Gain to Y coordinate
  const gainToY = (gain: number) => {
    // Range -12 to +12 dB
    const minG = -12;
    const maxG = 12;
    const range = maxG - minG;
    const percent = (gain - minG) / range;
    return height - (percent * height);
  };

  // Convert Y coordinate to Gain
  const yToGain = (y: number) => {
    const minG = -12;
    const maxG = 12;
    const range = maxG - minG;
    const percent = (height - y) / height;
    return Math.max(-12, Math.min(12, (percent * range) + minG));
  };

  // Get scaled coordinates
  const getCoords = (clientX: number, clientY: number) => {
    if (!canvasRef.current) return { x: 0, y: 0 };
    const rect = canvasRef.current.getBoundingClientRect();
    const scaleX = width / rect.width;
    const scaleY = height / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY
    };
  };

  // Interaction handlers
  const handleStart = (clientX: number, clientY: number) => {
    const { x, y } = getCoords(clientX, clientY);

    // Check hit test on band points
    let hitId: number | null = null;
    let minDistance = 30; // Hit radius (increased for easier touch)

    bands.forEach(band => {
        const bx = freqToX(band.frequency);
        const by = gainToY(band.gain);
        const dist = Math.hypot(x - bx, y - by);
        if (dist < minDistance) {
            hitId = band.id;
            minDistance = dist;
        }
    });

    if (hitId !== null) {
        setDraggedBandId(hitId);
        document.body.style.cursor = 'grabbing';
    }
  };

  const handleMove = (clientX: number, clientY: number) => {
    const { x, y } = getCoords(clientX, clientY);

    if (draggedBandId !== null) {
        // Dragging
        const newGain = yToGain(y);
        let newFreq = xToFreq(x);
        
        // Clamp frequency to 20-20k
        newFreq = Math.max(20, Math.min(20000, newFreq));

        onBandChange(draggedBandId, newGain, newFreq);
    } else {
        // Hover detection
        let hitId: number | null = null;
        let minDistance = 30;
        bands.forEach(band => {
            const bx = freqToX(band.frequency);
            const by = gainToY(band.gain);
            const dist = Math.hypot(x - bx, y - by);
            if (dist < minDistance) {
                hitId = band.id;
                minDistance = dist;
            }
        });
        setHoveredBandId(hitId);
        if (canvasRef.current) {
             canvasRef.current.style.cursor = hitId !== null ? 'grab' : 'crosshair';
        }
    }
  };

  const handleEnd = () => {
    setDraggedBandId(null);
    document.body.style.cursor = 'default';
  };

  // Mouse Events
  const onMouseDown = (e: React.MouseEvent) => {
      e.preventDefault();
      handleStart(e.clientX, e.clientY);
  };
  const onMouseMove = (e: React.MouseEvent) => {
      e.preventDefault();
      handleMove(e.clientX, e.clientY);
  };
  const onMouseUp = () => handleEnd();
  const onMouseLeave = () => {
      handleEnd();
      setHoveredBandId(null);
  };

  // Touch Events
  const onTouchStart = (e: React.TouchEvent) => {
      e.preventDefault(); // Prevent scrolling
      const touch = e.touches[0];
      handleStart(touch.clientX, touch.clientY);
  };
  const onTouchMove = (e: React.TouchEvent) => {
      e.preventDefault();
      const touch = e.touches[0];
      handleMove(touch.clientX, touch.clientY);
  };
  const onTouchEnd = (e: React.TouchEvent) => handleEnd();

  // Animation Loop
  useEffect(() => {
    let animationId: number;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bufferLength = analyser ? analyser.frequencyBinCount : 0;
    const dataArray = new Uint8Array(bufferLength);

    const draw = () => {
      animationId = requestAnimationFrame(draw);
      
      // Clear
      ctx.clearRect(0, 0, width, height);
      
      // Background Grid
      ctx.strokeStyle = '#1f2937';
      ctx.lineWidth = 1;
      ctx.beginPath();
      // Draw horizontal lines
      [12, 6, 0, -6, -12].forEach(db => {
          const y = gainToY(db);
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
          ctx.fillStyle = '#4b5563';
          ctx.font = '10px Inter';
          ctx.fillText(`${db}dB`, 5, y - 2);
      });
      // Draw vertical lines for freq (100, 1k, 10k)
      [100, 1000, 10000].forEach(f => {
          const x = freqToX(f);
          ctx.moveTo(x, 0);
          ctx.lineTo(x, height);
          ctx.fillText(f >= 1000 ? `${f/1000}k` : `${f}`, x + 5, height - 5);
      });
      ctx.stroke();

      // 1. Draw Spectrum (Filled Area)
      if (analyser) {
        analyser.getByteFrequencyData(dataArray);
        
        ctx.fillStyle = 'rgba(16, 185, 129, 0.15)'; // Greenish tint
        ctx.beginPath();
        ctx.moveTo(0, height);
        
        // Map spectrum data (linear bins) to log scale display
        // We iterate over pixels x=0 to width
        
        const spectrumPath = new Path2D();
        spectrumPath.moveTo(0, height);

        for (let x = 0; x < width; x+=2) {
            const f = xToFreq(x);
            // find index in dataArray
            // freq = i * sampleRate / fftSize
            // i = freq * fftSize / sampleRate
            const i = Math.floor(f * 2048 / 44100); 
            // dataArray length is 1024 (fftSize/2)
            
            let v = 0;
            if (i < bufferLength) {
                v = dataArray[i] / 255.0;
            }
            const y = height - (v * height);
            spectrumPath.lineTo(x, y);
        }
        
        spectrumPath.lineTo(width, height);
        spectrumPath.closePath();
        
        ctx.fillStyle = 'rgba(16, 185, 129, 0.15)';
        ctx.fill(spectrumPath);
        
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.4)';
        ctx.lineWidth = 1;
        ctx.stroke(spectrumPath);
      }

      // 2. Draw EQ Curve
      ctx.strokeStyle = '#3b82f6'; // Blue for EQ curve
      ctx.lineWidth = 3;
      ctx.beginPath();
      
      // Sort bands by frequency for drawing the line correctly
      const sortedBands = [...bands].sort((a, b) => a.frequency - b.frequency);
      
      // Interpolation could be added here for a smoother curve, but lineTo is sufficient for visualization
      if (sortedBands.length > 0) {
          ctx.moveTo(0, gainToY(sortedBands[0].gain));
          
          // Draw curve
          for (let i = 0; i < sortedBands.length; i++) {
             const x = freqToX(sortedBands[i].frequency);
             const y = gainToY(sortedBands[i].gain);
             ctx.lineTo(x, y);
          }
          // Extend to end
          ctx.lineTo(width, gainToY(sortedBands[sortedBands.length-1].gain));
      }
      ctx.stroke();

      // 3. Draw Handles (Knob points)
      bands.forEach(band => {
          const x = freqToX(band.frequency);
          const y = gainToY(band.gain);
          
          const isHovered = hoveredBandId === band.id;
          const isDragged = draggedBandId === band.id;

          ctx.beginPath();
          ctx.arc(x, y, isHovered || isDragged ? 8 : 6, 0, 2 * Math.PI);
          ctx.fillStyle = isDragged ? '#ffffff' : '#3b82f6';
          ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 2;
          ctx.stroke();
          
          // Selection Ring
          if (isHovered || isDragged) {
            ctx.beginPath();
            ctx.arc(x, y, 14, 0, 2 * Math.PI);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
            ctx.lineWidth = 2;
            ctx.stroke();
            
            // Draw crosshair lines for better positioning context
            ctx.beginPath();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
            ctx.lineWidth = 1;
            ctx.moveTo(x, 0); ctx.lineTo(x, height); // Vertical
            ctx.moveTo(0, y); ctx.lineTo(width, y); // Horizontal
            ctx.stroke();
          }

          // Label
          if (isDragged || isHovered) {
             ctx.fillStyle = '#fff';
             ctx.font = 'bold 12px Inter';
             const labelX = x + 20 > width - 60 ? x - 90 : x + 20;
             const labelY = y < 40 ? y + 30 : y - 10;
             
             ctx.shadowColor = 'rgba(0,0,0,0.8)';
             ctx.shadowBlur = 4;
             ctx.fillText(`${Math.round(band.frequency)}Hz`, labelX, labelY);
             ctx.fillText(`${band.gain.toFixed(1)}dB`, labelX, labelY + 14);
             ctx.shadowBlur = 0;
          }
      });
    };

    draw();

    return () => cancelAnimationFrame(animationId);
  }, [analyser, bands, draggedBandId, hoveredBandId, width, height]);

  return (
    <div className="relative rounded-xl overflow-hidden bg-gray-900 border border-gray-800 shadow-2xl touch-none">
      <canvas 
        ref={canvasRef}
        width={width}
        height={height}
        className="w-full h-full block cursor-crosshair"
        style={{ touchAction: 'none' }}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseLeave}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      />
    </div>
  );
};

export default Visualizer;