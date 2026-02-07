import React, { useState, useEffect, useRef } from 'react';
import { HelpCircle } from 'lucide-react';

interface KnobProps {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  label?: string;
  unit?: string;
  size?: number;
  color?: string;
  formatValue?: (value: number) => string;
  onHelp?: () => void;
}

const Knob: React.FC<KnobProps> = ({ 
  value, 
  min, 
  max, 
  onChange, 
  label, 
  unit = '', 
  size = 64,
  color = '#3b82f6',
  formatValue,
  onHelp
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const startY = useRef<number>(0);
  const startValue = useRef<number>(0);
  const knobRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleMove = (clientY: number) => {
      if (!isDragging) return;
      
      const sensitivity = 0.5; 
      const deltaY = startY.current - clientY;
      const range = max - min;
      const deltaValue = (deltaY / 200) * range; // 200px drag for full range
      
      let newValue = startValue.current + deltaValue;
      newValue = Math.max(min, Math.min(max, newValue));
      
      onChange(newValue);
    };

    const handleMouseMove = (e: MouseEvent) => {
      e.preventDefault();
      handleMove(e.clientY);
    };

    const handleTouchMove = (e: TouchEvent) => {
      // Prevent scrolling while dragging the knob
      if (e.cancelable) e.preventDefault();
      handleMove(e.touches[0].clientY);
    };

    const handleEnd = () => {
      setIsDragging(false);
      document.body.style.cursor = 'default';
    };

    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleEnd);
      window.addEventListener('touchmove', handleTouchMove, { passive: false });
      window.addEventListener('touchend', handleEnd);
      document.body.style.cursor = 'ns-resize';
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleEnd);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleEnd);
    };
  }, [isDragging, max, min, onChange]);

  const handleStart = (clientY: number) => {
    setIsDragging(true);
    startY.current = clientY;
    startValue.current = value;
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    handleStart(e.clientY);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    handleStart(e.touches[0].clientY);
  };

  // Calculations for visual rotation
  // Map value (min-max) to angle (-135 to 135 degrees)
  const percent = (value - min) / (max - min);
  const angle = -135 + percent * 270;

  // SVG parameters
  const center = size / 2;
  const radius = size / 2 - 4;
  const strokeWidth = 3;
  const circumference = 2 * Math.PI * radius;
  // Arc length for 270 degrees is 0.75 * circumference
  const arcLength = circumference * 0.75;
  const dashOffset = arcLength * (1 - percent);

  // Rotate entire svg to start at bottom left
  const rotationOffset = 135; 

  const displayValue = formatValue ? formatValue(value) : Math.round(value);

  return (
    <div className="flex flex-col items-center gap-2 select-none group relative">
      <div 
        ref={knobRef}
        className="relative cursor-pointer touch-none"
        style={{ width: size, height: size }}
        onMouseDown={handleMouseDown}
        onTouchStart={handleTouchStart}
      >
        {/* Background Track */}
        <svg width={size} height={size} className="transform rotate-90" style={{transform: `rotate(${rotationOffset}deg)`}}>
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="transparent"
            stroke="#1f2937"
            strokeWidth={strokeWidth}
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeLinecap="round"
          />
          {/* Active Value Track */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="transparent"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            className="transition-colors duration-200"
          />
        </svg>

        {/* Knob Body (Rotate this) */}
        <div 
          className="absolute inset-0 flex items-center justify-center pointer-events-none"
          style={{ transform: `rotate(${angle}deg)` }}
        >
          <div className="w-1 h-3 bg-white absolute top-1 rounded-full shadow-md shadow-black/50" />
        </div>

        {/* Value Display (Always visible now) */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
           <span className="text-[10px] font-mono text-gray-200 font-medium drop-shadow-md bg-gray-900/50 rounded px-1">
             {displayValue}{unit}
           </span>
        </div>
      </div>
      
      {label && (
        <div className="flex items-center gap-1">
            <span className="text-xs font-medium text-gray-400 uppercase tracking-wider">
            {label}
            </span>
            {onHelp && (
                <button 
                    onClick={(e) => { e.stopPropagation(); onHelp(); }}
                    className="text-gray-600 hover:text-blue-400 transition"
                    title="מידע נוסף"
                >
                    <HelpCircle size={12} />
                </button>
            )}
        </div>
      )}
      
      {/* For frequency knobs that don't pass a label prop but are in a container */}
      {!label && onHelp && (
           <button 
           onClick={(e) => { e.stopPropagation(); onHelp(); }}
           className="absolute -bottom-5 text-gray-600 hover:text-blue-400 transition"
           title="מידע נוסף"
       >
           <HelpCircle size={12} />
       </button>
      )}
    </div>
  );
};

export default Knob;