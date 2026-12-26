import React, { useMemo } from 'react';
import { generateQrMatrix } from '../utils/qrCode';

export default function QrCodeSvg({
  value,
  size = 96,
  quietZone = 3,
  className = ''
}) {
  const { pathData, viewBoxSize } = useMemo(() => {
    const { matrix, size: n } = generateQrMatrix(value || '');
    const vb = n + quietZone * 2;
    let d = '';
    for (let r = 0; r < n; r += 1) {
      for (let c = 0; c < n; c += 1) {
        if (matrix[r][c]) {
          d += `M${c + quietZone},${r + quietZone}h1v1h-1z`;
        }
      }
    }
    return { pathData: d, viewBoxSize: vb };
  }, [value, quietZone]);

  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
      shapeRendering="crispEdges"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`QR Code Tracking ${value}`}
    >
      <rect width={viewBoxSize} height={viewBoxSize} fill="#ffffff" />
      <path d={pathData} fill="#000000" />
    </svg>
  );
}
