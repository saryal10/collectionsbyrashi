import React from 'react';
import { encodeCode128Optimal } from '../utils/barcode';

interface BarcodeSvgProps {
  value: string;
  height?: number;
  showText?: boolean;
  className?: string;
}

export const BarcodeSvg: React.FC<BarcodeSvgProps> = ({
  value,
  height = 44,
  showText = true,
  className = '',
}) => {
  const encoded = encodeCode128Optimal(value);

  return (
    <div className={`inline-flex flex-col items-center ${className}`}>
      <svg
        viewBox={`0 0 ${encoded.totalModules} ${height}`}
        style={{ width: `${encoded.totalModules * 2}px`, maxWidth: '100%' }}
        className="h-auto block"
        shapeRendering="crispEdges"
        role="img"
        aria-label={`Code 128 barcode ${encoded.value}`}
      >
        <rect
          x={0}
          y={0}
          width={encoded.totalModules}
          height={height}
          fill="#FFFFFF"
        />
        {encoded.bars.map((bar, idx) => (
          <rect
            key={`${bar.x}-${idx}`}
            x={bar.x}
            y={0}
            width={bar.width}
            height={height}
            fill="#000000"
          />
        ))}
      </svg>
      {showText && (
        <span className="mt-1 font-mono text-[11px] tracking-widest text-[#44403C] tabular-nums">
          {encoded.value}
        </span>
      )}
    </div>
  );
};
