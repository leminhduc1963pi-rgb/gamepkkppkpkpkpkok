import React, { useRef, useState } from 'react';
import { Shield, Sparkles, Sword, Wind, Zap } from 'lucide-react';
import type { GameEngine } from '../engine/GameEngine';

interface VirtualTouchOverlayProps {
  visible: boolean;
  engine: GameEngine | null;
}

function emitSyntheticKey(code: string, key: string, down: boolean) {
  window.dispatchEvent(
    new KeyboardEvent(down ? 'keydown' : 'keyup', {
      code,
      key,
      bubbles: true,
    }),
  );
}

export const VirtualTouchOverlay: React.FC<VirtualTouchOverlayProps> = ({ visible, engine }) => {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activeDirsRef = useRef({ w: false, s: false, a: false, d: false });
  const padRef = useRef<HTMLDivElement | null>(null);

  if (!visible) return null;

  const updateStickFromPointer = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamp = dist > maxR ? maxR / dist : 1;
    const nx = dx * clamp;
    const ny = dy * clamp;
    setKnob({ x: nx, y: ny });

    const next = {
      w: ny < -14,
      s: ny > 14,
      a: nx < -14,
      d: nx > 14,
    };
    const prev = activeDirsRef.current;
    if (next.w !== prev.w) emitSyntheticKey('KeyW', 'w', next.w);
    if (next.s !== prev.s) emitSyntheticKey('KeyS', 's', next.s);
    if (next.a !== prev.a) emitSyntheticKey('KeyA', 'a', next.a);
    if (next.d !== prev.d) emitSyntheticKey('KeyD', 'd', next.d);
    activeDirsRef.current = next;
  };

  const resetStick = () => {
    setKnob({ x: 0, y: 0 });
    const prev = activeDirsRef.current;
    if (prev.w) emitSyntheticKey('KeyW', 'w', false);
    if (prev.s) emitSyntheticKey('KeyS', 's', false);
    if (prev.a) emitSyntheticKey('KeyA', 'a', false);
    if (prev.d) emitSyntheticKey('KeyD', 'd', false);
    activeDirsRef.current = { w: false, s: false, a: false, d: false };
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-30 flex items-end justify-between px-4 md:px-8">
      {/* Left Virtual Thumbstick */}
      <div
        ref={padRef}
        onPointerDown={(e) => {
          (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
          updateStickFromPointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.buttons === 0 && e.pressure === 0) return;
          updateStickFromPointer(e.clientX, e.clientY);
        }}
        onPointerUp={resetStick}
        onPointerCancel={resetStick}
        className="pointer-events-auto relative w-28 h-28 rounded-full border-2 border-[#c8a55b]/65 bg-[#0e0b08]/70 backdrop-blur-sm touch-none flex items-center justify-center shadow-2xl"
        aria-label="Cần điều khiển di chuyển cảm ứng"
      >
        <div
          className="w-11 h-11 rounded-full bg-[#c8a55b]/90 border border-[#fff2cc] shadow-lg"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* Right Action Cluster */}
      <div className="pointer-events-auto grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => engine?.triggerQuickIndex(0)}
          className="w-12 h-12 rounded-full border border-orange-400/70 bg-[#2b1710]/85 text-orange-200 flex flex-col items-center justify-center text-[10px] font-bold active:scale-95"
        >
          <Sparkles className="w-4 h-4" />
          <span>S1</span>
        </button>
        <button
          type="button"
          onClick={() => engine?.triggerQuickIndex(1)}
          className="w-12 h-12 rounded-full border border-sky-400/70 bg-[#102030]/85 text-sky-200 flex flex-col items-center justify-center text-[10px] font-bold active:scale-95"
        >
          <Zap className="w-4 h-4" />
          <span>S2</span>
        </button>
        <button
          type="button"
          onClick={() => engine?.triggerAerialFlip('triple_sky_flip')}
          className="w-12 h-12 rounded-full border border-amber-400/70 bg-[#2a1f10]/85 text-amber-200 flex flex-col items-center justify-center text-[10px] font-bold active:scale-95"
        >
          <Wind className="w-4 h-4" />
          <span>Lộn</span>
        </button>

        <button
          type="button"
          onClick={() => engine?.tryDodge()}
          className="w-12 h-12 rounded-full border border-[#8a7243] bg-[#1a1510]/85 text-[#efe6cf] flex flex-col items-center justify-center text-[10px] font-bold active:scale-95"
        >
          <Shield className="w-4 h-4" />
          <span>Né</span>
        </button>
        <button
          type="button"
          onPointerDown={() => emitSyntheticKey('Space', ' ', true)}
          onPointerUp={() => emitSyntheticKey('Space', ' ', false)}
          className="w-12 h-12 rounded-full border border-emerald-400/60 bg-[#10261c]/85 text-emerald-200 flex flex-col items-center justify-center text-[10px] font-bold active:scale-95"
        >
          <span>Nhảy</span>
        </button>
        <button
          type="button"
          onClick={() => engine?.triggerPrimaryAttack()}
          className="w-14 h-14 rounded-full border-2 border-[#f3d58a] bg-[#8f291c]/90 text-[#fff4d6] flex flex-col items-center justify-center text-xs font-extrabold shadow-xl active:scale-95"
        >
          <Sword className="w-5 h-5" />
          <span>Đánh</span>
        </button>
      </div>
    </div>
  );
};
