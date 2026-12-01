import React from 'react';
import {
  CheckCircle2,
  Hammer,
  Lock,
  Sparkles,
  SprayCan,
  X,
} from 'lucide-react';
import {
  MACHINE_ORDER,
  MACHINES_CONFIG,
  PART_META,
  PART_ORDER,
  getPartCleanupCost,
  type PartKey,
} from '../data/balance';
import { soundSynth } from '../audio/SoundSynth';
import { useGameStore } from '../store/useGameStore';

/**
 * Compact Bottom-Half Drawer (max-height 42vh, transparent upper backdrop)
 * Keeps the upper 3D pusher cabinet 100% LIVE and visible so players immediately
 * watch upgraded 3D parts + confetti animate into place!
 */
export const MachineUpgradeDrawer: React.FC = () => {
  const activeModal = useGameStore((s) => s.activeModal);
  const activeMachineId = useGameStore((s) => s.activeMachineId);
  const unlockedMachines = useGameStore((s) => s.unlockedMachines);
  const machines = useGameStore((s) => s.machines);
  const buildCoins = useGameStore((s) => s.buildCoins);
  const ftueStep = useGameStore((s) => s.ftueStep);

  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const switchMachine = useGameStore((s) => s.switchMachine);
  const upgradeMachinePart = useGameStore((s) => s.upgradeMachinePart);
  const cleanPartGraffiti = useGameStore((s) => s.cleanPartGraffiti);
  const triggerSocialEvent = useGameStore((s) => s.triggerSocialEvent);
  const pushToast = useGameStore((s) => s.pushToast);

  if (activeModal !== 'builder') return null;

  const cfg = MACHINES_CONFIG[activeMachineId];
  const prog = machines[activeMachineId];
  const totalLevels = PART_ORDER.reduce((sum, pk) => sum + prog.parts[pk], 0);

  const handleUpgrade = (part: PartKey) => {
    const res = upgradeMachinePart(part);
    if (res.success) {
      soundSynth.playStarUp();
      pushToast(`⚡ 【${PART_META[part].name}】升级至 Lv.${res.newLevel}！`, 'gold');
      if (res.machineCompleted) {
        setActiveModal('none');
      }
    } else {
      soundSynth.playUiTap();
      pushToast('建设金还差一点，推落合成块可快速赚建设金！', 'pink');
    }
  };

  const handleClean = (part: PartKey) => {
    if (cleanPartGraffiti(part)) {
      soundSynth.playBoxPop();
      pushToast(`✨ 【${PART_META[part].name}】已一键擦干净！`, 'mint');
    }
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center p-2 sm:p-3">
      <div className="glass-panel pointer-events-auto flex max-h-[42vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl text-[#2F243A] shadow-2xl">
        {/* Compact Header + 4-Machine Switcher Strip */}
        <div className="flex items-center justify-between gap-2 border-b border-white/60 px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <Hammer className="h-4 w-4 shrink-0 text-[#FF5D8F]" />
            <span className="truncate text-xs font-black sm:text-sm">
              {cfg.name} · {totalLevels}/15
            </span>
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-900 tabular-nums">
              {buildCoins.toLocaleString()} 金
            </span>
            {prog.completed && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500 px-2 py-0.5 text-[9px] font-black text-white">
                <CheckCircle2 className="h-3 w-3" />
                竣工
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {MACHINE_ORDER.map((mId) => {
              const m = MACHINES_CONFIG[mId];
              const unlocked = unlockedMachines.includes(mId);
              const isActive = activeMachineId === mId;
              return (
                <button
                  key={mId}
                  type="button"
                  onClick={() => {
                    soundSynth.playUiTap();
                    if (!unlocked) {
                      pushToast(`满 15 级解锁【${m.name}】`, 'info');
                      return;
                    }
                    switchMachine(mId);
                  }}
                  className={`flex items-center gap-0.5 rounded-full px-2 py-1 text-[10px] font-black transition ${
                    isActive
                      ? 'bg-[#FF5D8F] text-white'
                      : unlocked
                        ? 'bg-white/80 text-[#5B4573]'
                        : 'bg-black/5 text-[#8A7B9E] opacity-60'
                  }`}
                >
                  {!unlocked && <Lock className="h-2.5 w-2.5" />}
                  {mId}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                soundSynth.playUiTap();
                setActiveModal('none');
              }}
              className="ml-1 flex h-7 w-7 items-center justify-center rounded-full bg-white/85 text-[#5B4573]"
              aria-label="关闭机台建造"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable 5 Visible 3D Parts Row List (Compact so upper 58%+ shows live 3D cabinet) */}
        <div className="nice-scroll flex-1 space-y-1.5 overflow-y-auto p-2.5">
          {PART_ORDER.map((pk) => {
            const meta = PART_META[pk];
            const lv = prog.parts[pk];
            const graffitiMark = prog.graffiti[pk];
            const isMax = lv >= 3;
            const nextCost = isMax ? 0 : cfg.partCosts[pk][lv];
            const canAfford = !isMax && !graffitiMark && buildCoins >= nextCost;
            const cleanCost = graffitiMark ? getPartCleanupCost(activeMachineId, pk, Math.max(1, lv)) : 0;
            const highlightFtue = ftueStep === 'FTUE_03_FIRST_UPGRADE' && pk === 'pusherBar' && lv === 0;

            return (
              <div
                key={pk}
                className={`flex items-center justify-between gap-2 rounded-2xl border px-2.5 py-2 transition ${
                  highlightFtue
                    ? 'border-[#FF5D8F] bg-pink-50/95 shadow-sm'
                    : graffitiMark
                      ? 'border-amber-400 bg-amber-50/90'
                      : 'border-white/75 bg-white/80'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#FFE4EE] to-[#E9D8FD] text-base">
                    {meta.icon}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-black">{meta.name}</span>
                      <span className="rounded bg-[#F3E8FF] px-1 py-0.5 text-[9px] font-extrabold text-[#7C3AED]">
                        Lv.{lv}/3
                      </span>
                      <div className="flex gap-0.5">
                        {[1, 2, 3].map((step) => (
                          <span
                            key={step}
                            className={`h-1.5 w-4 rounded-full ${
                              step <= lv ? 'bg-[#FF5D8F]' : 'bg-purple-200'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="truncate text-[10px] font-semibold text-[#6D5885]">
                      {graffitiMark
                        ? `🎨 「${graffitiMark.by}」贴了「${graffitiMark.sticker}」`
                        : meta.tierNames[lv]}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {graffitiMark ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleClean(pk)}
                        className="flex items-center gap-1 rounded-xl bg-emerald-500 px-2.5 py-1.5 text-[11px] font-black text-white active:scale-95"
                      >
                        <SprayCan className="h-3 w-3" />
                        擦干净({cleanCost})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveModal('none');
                          triggerSocialEvent('graffiti');
                        }}
                        className="rounded-xl bg-pink-100 px-2 py-1.5 text-[10px] font-extrabold text-pink-700"
                      >
                        回礼
                      </button>
                    </>
                  ) : isMax ? (
                    <span className="inline-flex items-center gap-0.5 rounded-xl bg-emerald-100 px-2.5 py-1.5 text-[11px] font-black text-emerald-700">
                      <Sparkles className="h-3 w-3" />
                      满级
                    </span>
                  ) : (
                    <button
                      type="button"
                      data-ftue-target={pk === 'pusherBar' && lv === 0 ? 'buildPusherLv1' : undefined}
                      onClick={() => handleUpgrade(pk)}
                      disabled={!canAfford}
                      className={`rounded-xl px-3 py-1.5 text-[11px] font-black transition active:scale-95 ${
                        canAfford
                          ? 'bg-gradient-to-r from-[#FF5D8F] to-[#FF9F68] text-white shadow-sm'
                          : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      升级 · {nextCost.toLocaleString()}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
