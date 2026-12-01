import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';

interface TargetRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Layer B: Commercial-grade 2D Interactive FTUE Onboarding Overlay
 * - Drop 0 / Drop 1: Non-blocking animated sliding+tapping hand over drop lane + Boss Box callout
 * - First Unbox / First Upgrade: Real Spotlight Cutout (`box-shadow`) locking focus onto exact target button
 *   with automatic relay from `机台建造` -> `推板机关 · 升级` inside the 42vh drawer!
 */
export const FtueOverlay: React.FC = () => {
  const ftueStep = useGameStore((s) => s.ftueStep);
  const activeModal = useGameStore((s) => s.activeModal);
  const activeUnbox = useGameStore((s) => s.activeUnbox);
  const activeSocialEvent = useGameStore((s) => s.activeSocialEvent);
  const pendingBoxes = useGameStore((s) => s.pendingBoxes);
  const advanceFtueStep = useGameStore((s) => s.advanceFtueStep);

  const [rect, setRect] = useState<TargetRect | null>(null);

  // Resolve active DOM selector for spotlight / soft pointer steps
  const targetKey: string | null = (() => {
    if (ftueStep === 'FTUE_02_TAP_FIRST_UNBOX' && pendingBoxes.length > 0 && !activeUnbox) {
      return 'unboxTray';
    }
    if (ftueStep === 'FTUE_03_FIRST_UPGRADE') {
      return activeModal === 'builder' ? 'buildPusherLv1' : 'buildBtn';
    }
    if (ftueStep === 'FTUE_07_FIRST_FEVER_AND_SR' && activeModal === 'none') {
      return 'showcaseBtn';
    }
    if (ftueStep === 'FTUE_08_SHIELD_DEFENSE_DEMO' && activeModal === 'none') {
      return 'multiplierBtn';
    }
    return null;
  })();

  const isBlockingSpotlight =
    !activeUnbox &&
    !activeSocialEvent &&
    ((ftueStep === 'FTUE_02_TAP_FIRST_UNBOX' && pendingBoxes.length > 0) ||
      ftueStep === 'FTUE_03_FIRST_UPGRADE');

  // Continuously measure target button position (tracks responsive resize / drawer opening)
  useEffect(() => {
    if (!targetKey) {
      setRect(null);
      return;
    }

    const measure = () => {
      const el = document.querySelector(`[data-ftue-target="${targetKey}"]`);
      if (!el) {
        setRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) {
        setRect(null);
        return;
      }
      setRect({ left: r.left, top: r.top, width: r.width, height: r.height });
    };

    measure();
    const id = window.setInterval(measure, 120);
    window.addEventListener('resize', measure);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('resize', measure);
    };
  }, [targetKey, activeModal, pendingBoxes.length]);

  if (ftueStep === 'FTUE_COMPLETE' || activeUnbox || activeSocialEvent) {
    return null;
  }

  // 1. DROP 0 & DROP 1: Non-Blocking Spatial Hand Guide directly over drop zone!
  if (
    activeModal === 'none' &&
    (ftueStep === 'FTUE_00_AIM_FIRST_DROP' || ftueStep === 'FTUE_01_SECOND_MERGE_FOR_BOX')
  ) {
    const isDrop0 = ftueStep === 'FTUE_00_AIM_FIRST_DROP';
    return (
      <div className="pointer-events-none fixed inset-0 z-20">
        {/* Subtle Skip FTUE button */}
        <button
          type="button"
          onClick={() => advanceFtueStep('FTUE_COMPLETE')}
          className="pointer-events-auto fixed right-2.5 top-12 rounded-full bg-white/75 px-2.5 py-1 text-[10px] font-bold text-[#7C6599] shadow-sm backdrop-blur-sm hover:bg-white"
        >
          跳过引导
        </button>

        {/* Animated Hand Cursor + Ripple over Upper Drop Lane */}
        <div
          className="fixed flex flex-col items-center"
          style={{
            left: isDrop0 ? '50%' : '40%',
            top: '27%',
            transform: 'translate(-50%, -50%)',
          }}
        >
          <div className="relative flex h-12 w-12 items-center justify-center">
            <span className="ftue-ripple absolute h-10 w-10 rounded-full border-2 border-[#FF5D8F]" />
            <span className="ftue-hand-slide text-3xl drop-shadow-md">👆</span>
          </div>
          <div className="mt-1 whitespace-nowrap rounded-full bg-[#2F243A]/90 px-3.5 py-1 text-xs font-black text-white shadow-lg ring-2 ring-[#FF8FAB]/70">
            {isDrop0
              ? '点这里或左右拖动，投下第 1 块草莓块！'
              : '瞄准左侧薄荷块，再来一发合成冲击波！'}
          </div>
        </div>

        {/* Front Boss Blind-Box Visual Callout */}
        {isDrop0 && (
          <div className="fixed bottom-[17%] left-1/2 -translate-x-1/2">
            <div className="animate-bounce whitespace-nowrap rounded-full bg-amber-400/95 px-3 py-1 text-[11px] font-black text-amber-950 shadow-md">
              🎁 目标：用合成冲击波把重型盲盒推下前崖！
            </div>
          </div>
        )}
      </div>
    );
  }

  // 2. BLOCKING SPOTLIGHT CUTOUT (First Unbox + First Upgrade 2-step relay)
  if (isBlockingSpotlight && rect) {
    const pad = 6;
    const holeLeft = Math.max(2, rect.left - pad);
    const holeTop = Math.max(2, rect.top - pad);
    const holeW = rect.width + pad * 2;
    const holeH = rect.height + pad * 2;

    const bubbleAbove = holeTop > 130;
    const centerX = Math.min(
      window.innerWidth - 150,
      Math.max(150, holeLeft + holeW / 2),
    );

    const caption =
      targetKey === 'unboxTray'
        ? '首个重型盲盒到手！点这里摇盒拆袋 ✨'
        : targetKey === 'buildPusherLv1'
          ? '点这里升级推板，看上方 3D 机台实时亮灯 ⚡'
          : '建设金够 250 啦！点这里给推板装发光灯带 ⚡';

    return (
      <div className="pointer-events-none fixed inset-0 z-[35]">
        {/* 4 click-blocking scrim panels around the cutout so ONLY the target button is clickable */}
        <div
          className="pointer-events-auto fixed left-0 right-0 top-0"
          style={{ height: holeTop }}
        />
        <div
          className="pointer-events-auto fixed bottom-0 left-0 right-0"
          style={{ top: holeTop + holeH }}
        />
        <div
          className="pointer-events-auto fixed left-0"
          style={{ top: holeTop, height: holeH, width: holeLeft }}
        />
        <div
          className="pointer-events-auto fixed right-0"
          style={{ top: holeTop, height: holeH, left: holeLeft + holeW }}
        />

        {/* Visual Spotlight Cutout Ring (pointer-events-none so clicks reach the real button!) */}
        <div
          className="pointer-events-none fixed rounded-2xl ring-4 ring-[#FF5D8F] transition-all duration-200"
          style={{
            left: holeLeft,
            top: holeTop,
            width: holeW,
            height: holeH,
            boxShadow: '0 0 0 9999px rgba(18, 10, 36, 0.52)',
          }}
        />

        {/* Bouncing Hand Pointer + Guidance Bubble */}
        <div
          className="pointer-events-none fixed flex flex-col items-center gap-1"
          style={{
            left: centerX,
            top: bubbleAbove ? holeTop - 74 : holeTop + holeH + 10,
            transform: 'translateX(-50%)',
          }}
        >
          {!bubbleAbove && <span className="animate-bounce text-2xl">👆</span>}
          <div className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-3.5 py-1.5 text-xs font-black text-[#2F243A] shadow-2xl ring-2 ring-[#FF5D8F]">
            <Sparkles className="h-3.5 w-3.5 text-[#FF5D8F]" />
            <span>{caption}</span>
          </div>
          {bubbleAbove && <span className="animate-bounce text-2xl">👇</span>}
        </div>

        {/* Skip button always accessible below top-right HUD icons */}
        <button
          type="button"
          onClick={() => advanceFtueStep('FTUE_COMPLETE')}
          className="pointer-events-auto fixed right-3 top-14 rounded-full bg-white/90 px-3 py-1 text-[11px] font-bold text-[#5B4573] shadow-lg"
        >
          跳过引导
        </button>
      </div>
    );
  }

  // 3. NON-BLOCKING SOFT POINTER (Showcase SR or Multiplier 2x)
  if (!isBlockingSpotlight && rect && targetKey) {
    const text =
      targetKey === 'showcaseBtn'
        ? '💎 抽中稀有半透果冻！点这里 360° 赏娃'
        : '⚡ 点这里切换 2x 倍率，扫货收益翻倍！';
    const above = rect.top > 120;
    return (
      <div
        className="pointer-events-none fixed z-[25] flex flex-col items-center gap-0.5"
        style={{
          left: Math.min(window.innerWidth - 135, Math.max(135, rect.left + rect.width / 2)),
          top: above ? rect.top - 52 : rect.top + rect.height + 6,
          transform: 'translateX(-50%)',
        }}
      >
        {!above && <span className="animate-bounce text-lg">👆</span>}
        <div className="whitespace-nowrap rounded-full bg-[#2F243A]/90 px-3 py-1 text-[11px] font-black text-white shadow-lg ring-2 ring-[#FF8FAB]">
          {text}
        </div>
        {above && <span className="animate-bounce text-lg">👇</span>}
      </div>
    );
  }

  return null;
};
