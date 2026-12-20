import { memo, useEffect, useRef, useState } from 'react';
import { RadarDot } from '../types/game';

interface MinimapRadarProps {
  playerPos: { x: number; y: number; z: number };
  camYaw: number;
  radarDots: RadarDot[];
  mapName: string;
}

const RADAR_SIZE = 128;

export const MinimapRadar = memo(function MinimapRadar({ playerPos, camYaw, radarDots, mapName }: MinimapRadarProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [continentalZoom, setContinentalZoom] = useState(false);
  const radarRadiusM = continentalZoom ? 880 : 75;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pxSize = RADAR_SIZE * dpr;
    if (canvas.width !== pxSize || canvas.height !== pxSize) {
      canvas.width = pxSize;
      canvas.height = pxSize;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, RADAR_SIZE, RADAR_SIZE);

    const cx = RADAR_SIZE * 0.5;
    const cy = RADAR_SIZE * 0.5;
    const r = cx - 4;
    const scale = r / radarRadiusM;

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    const bg = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    bg.addColorStop(0, '#1f1a14');
    bg.addColorStop(0.7, '#15120e');
    bg.addColorStop(1, '#0d0b09');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, RADAR_SIZE, RADAR_SIZE);

    // Range rings
    ctx.strokeStyle = 'rgba(156, 131, 80, 0.22)';
    ctx.lineWidth = 1;
    const rings = continentalZoom ? [300, 650] : [28, 56];
    rings.forEach((meters) => {
      ctx.beginPath();
      ctx.arc(cx, cy, meters * scale, 0, Math.PI * 2);
      ctx.stroke();
    });

    ctx.beginPath();
    ctx.moveTo(cx - r, cy);
    ctx.lineTo(cx + r, cy);
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx, cy + r);
    ctx.stroke();

    // Camera look-cone wedge (North-up)
    const fwdX = -Math.sin(camYaw);
    const fwdY = -Math.cos(camYaw);
    const lookAngle = Math.atan2(fwdY, fwdX);
    const fovHalf = 0.46;

    const coneGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, r * 0.85);
    coneGrad.addColorStop(0, 'rgba(243, 213, 138, 0.30)');
    coneGrad.addColorStop(1, 'rgba(243, 213, 138, 0.02)');
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r * 0.85, lookAngle - fovHalf, lookAngle + fovHalf);
    ctx.closePath();
    ctx.fill();

    // Entity blips
    for (let i = 0; i < radarDots.length; i++) {
      const dot = radarDots[i];
      let dx = (dot.x - playerPos.x) * scale;
      let dy = (dot.z - playerPos.z) * scale;
      const dist = Math.hypot(dx, dy);
      const maxDotR = r - 5;
      if (dist > maxDotR) {
        const k = maxDotR / dist;
        dx *= k;
        dy *= k;
      }

      const px = cx + dx;
      const py = cy + dy;

      if (dot.kind === 'boss') {
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#7c2d12';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(px, py - 4.5);
        ctx.lineTo(px + 4.5, py);
        ctx.lineTo(px, py + 4.5);
        ctx.lineTo(px - 4.5, py);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle =
          dot.kind === 'ally' ? '#38bdf8' : dot.kind === 'rival' ? '#f43f5e' : '#fb923c';
        ctx.beginPath();
        ctx.arc(px, py, dot.kind === 'rival' ? 2.8 : 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Center focus chevron
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(lookAngle + Math.PI * 0.5);
    ctx.fillStyle = '#f3d58a';
    ctx.strokeStyle = '#1f160d';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, -5.5);
    ctx.lineTo(4, 4.5);
    ctx.lineTo(0, 2);
    ctx.lineTo(-4, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();

    // Outer bronze bezel ring
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.strokeStyle = '#9c8350';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#f3d58a';
    ctx.font = '700 9px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('B', cx, 11);
    ctx.restore();
  }, [playerPos.x, playerPos.z, camYaw, radarDots, radarRadiusM, continentalZoom]);

  return (
    <button
      type="button"
      onClick={() => setContinentalZoom((z) => !z)}
      title="Nhấn để chuyển tầm Radar Cận Chiến (75m) / Toàn Đại Lục (880m)"
      className="pointer-events-auto cursor-pointer sro-panel rounded-lg px-2.5 py-2 flex flex-col items-center gap-1.5 text-left"
    >
      <div className="w-full flex items-center justify-between text-[10px] text-[#d5c39c] gap-2">
        <span className="truncate max-w-[82px] font-semibold text-[#f3d58a]">{mapName}</span>
        <span className="font-mono-tabular text-[#b9aa8a]">
          {continentalZoom ? '880m' : '75m'} · {playerPos.x},{playerPos.z}
        </span>
      </div>
      <canvas
        ref={canvasRef}
        style={{ width: RADAR_SIZE, height: RADAR_SIZE }}
        className="block rounded-full"
        aria-label="Radar chiến trường"
      />
      <div className="flex items-center gap-2.5 text-[10px] text-[#b9aa8a]">
        <span className="inline-flex items-center gap-1">
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-sky-400" />
          Ta
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-rose-500" />
          Địch
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-orange-400" />
          Quái
        </span>
      </div>
    </button>
  );
});
