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
      pushToast(
        `⚡ 【${PART_META[part].name}】升级至 Lv.${res.newLevel}：${PART_META[part].tierNames[res.newLevel]}！`,
        'gold',
      );
      if (res.machineCompleted) {
        setActiveModal('none');
      }
    } else {
      soundSynth.playUiTap();
      pushToast('建设金还差一点，推落合成块或串门涂鸦可快速赚建设金！', 'pink');
    }
  };

  const handleClean = (part: PartKey) => {
    if (cleanPartGraffiti(part)) {
      soundSynth.playBoxPop();
      pushToast(`✨ 【${PART_META[part].name}】已一键擦干净，焕然一新！`, 'mint');
    }
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-end justify-center bg-[#1A102B]/65 p-2 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={() => setActiveModal('none')}
    >
      <div
        className="glass-panel flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl text-[#2F243A]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/60 px-4 py-3">
          <div className="flex items-center gap-2">
            <Hammer className="h-5 w-5 text-[#FF5D8F]" />
            <div>
              <h2 className="text-base font-black leading-tight">
                机台建造与主题切换 · {cfg.name}
              </h2>
              <p className="text-[11px] font-semibold text-[#7C6599]">
                建设金余额：{buildCoins.toLocaleString()} · 竣工进度 {totalLevels}/15 级
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              soundSynth.playUiTap();
              setActiveModal('none');
            }}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/80 text-[#5B4573]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 4-Machine Map Selector */}
        <div className="grid grid-cols-4 gap-1.5 bg-white/45 p-2.5">
          {MACHINE_ORDER.map((mId) => {
            const m = MACHINES_CONFIG[mId];
            const unlocked = unlockedMachines.includes(mId);
            const isActive = activeMachineId === mId;
            const mLv = PART_ORDER.reduce((sum, pk) => sum + machines[mId].parts[pk], 0);
            return (
              <button
                key={mId}
                type="button"
                onClick={() => {
                  soundSynth.playUiTap();
                  if (!unlocked) {
                    pushToast(`将前一台机台 5 部件升满 15 级即可解锁【${m.name}】！`, 'info');
                    return;
                  }
                  switchMachine(mId);
                }}
                className={`flex flex-col items-center rounded-2xl border-2 px-1.5 py-2 text-center transition ${
                  isActive
                    ? 'border-[#FF5D8F] bg-white shadow-sm'
                    : unlocked
                      ? 'border-transparent bg-white/70 hover:bg-white'
                      : 'border-transparent bg-black/5 opacity-60'
                }`}
              >
                <div className="flex items-center gap-1 text-[10px] font-black text-[#7C3AED]">
                  {unlocked ? mId : <Lock className="h-3 w-3" />}
                  <span>{m.eraScale}x</span>
                </div>
                <div className="mt-0.5 line-clamp-1 text-[11px] font-black">{m.name}</div>
                <div className="text-[9px] font-bold text-[#7C6599]">{mLv}/15</div>
              </button>
            );
          })}
        </div>

        {/* Completion Milestone Banner */}
        <div className="mx-3 mt-2.5 flex items-center justify-between rounded-2xl bg-gradient-to-r from-[#FFF1F5] to-[#EDE9FE] px-3 py-2 text-xs">
          <div>
            <div className="font-black text-[#2F243A]">{cfg.subtitle}</div>
            <div className="text-[11px] text-[#6D5885]">
              全满 15 级竣工奖励：+{cfg.completionReward.tokens} 兑换币 + {cfg.completionReward.bonusBoxes} 实体盲盒
            </div>
          </div>
          {prog.completed && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2.5 py-1 text-[10px] font-black text-white">
              <CheckCircle2 className="h-3.5 w-3.5" />
              已竣工
            </span>
          )}
        </div>

        {/* 5 Visible 3D Parts Upgrade List */}
        <div className="nice-scroll flex-1 space-y-2 overflow-y-auto p-3">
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
                className={`flex items-center justify-between gap-2.5 rounded-2xl border-2 p-3 transition ${
                  highlightFtue
                    ? 'border-[#FF5D8F] bg-pink-50/90 shadow-pop'
                    : graffitiMark
                      ? 'border-amber-400 bg-amber-50/90'
                      : 'border-white/70 bg-white/80'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FFE4EE] to-[#E9D8FD] text-xl shadow-inner">
                    {meta.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-black">{meta.name}</span>
                      <span className="rounded-full bg-[#F3E8FF] px-1.5 py-0.5 text-[10px] font-extrabold text-[#7C3AED]">
                        Lv.{lv}/3
                      </span>
                    </div>
                    <div className="truncate text-[11px] font-semibold text-[#6D5885]">
                      {graffitiMark
                        ? `🎨 被「${graffitiMark.by}」贴了「${graffitiMark.sticker}」涂鸦`
                        : meta.tierNames[lv]}
                    </div>
                    <div className="mt-1 flex gap-1">
                      {[1, 2, 3].map((step) => (
                        <span
                          key={step}
                          className={`h-1.5 w-7 rounded-full ${
                            step <= lv ? 'bg-gradient-to-r from-[#FF5D8F] to-[#FF9F68]' : 'bg-purple-200/70'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {graffitiMark ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleClean(pk)}
                        className="flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-black text-white shadow active:scale-95"
                      >
                        <SprayCan className="h-3.5 w-3.5" />
                        擦干净 ({cleanCost})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveModal('none');
                          triggerSocialEvent('graffiti');
                        }}
                        className="rounded-xl bg-pink-100 px-2.5 py-2 text-xs font-extrabold text-pink-700"
                      >
                        去回礼
                      </button>
                    </>
                  ) : isMax ? (
                    <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-100 px-3 py-2 text-xs font-black text-emerald-700">
                      <Sparkles className="h-3.5 w-3.5" />
                      已满级
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleUpgrade(pk)}
                      disabled={!canAfford}
                      className={`rounded-xl px-3.5 py-2 text-xs font-black transition active:scale-95 ${
                        canAfford
                          ? 'bg-gradient-to-r from-[#FF5D8F] to-[#FF9F68] text-white shadow-pop'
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
