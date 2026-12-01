import React, { useEffect, useState } from 'react';
import {
  Flame,
  Gift,
  Grid2x2,
  Hammer,
  Sparkles,
  SprayCan,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CHIP_COLORS,
  ECONOMY_AND_COLLECTION,
  MACHINES_CONFIG,
  PART_ORDER,
} from '../data/balance';
import { FTUE_BUBBLES, FTUE_HUD_UNLOCKS } from '../data/ftueScript';
import { soundSynth } from '../audio/SoundSynth';
import { platformAdapter } from '../social/PlatformAdapter';
import { useGameStore } from '../store/useGameStore';

export const HUD: React.FC = () => {
  const tokens = useGameStore((s) => s.tokens);
  const lastTokenRegenAt = useGameStore((s) => s.lastTokenRegenAt);
  const multiplier = useGameStore((s) => s.multiplier);
  const buildCoins = useGameStore((s) => s.buildCoins);
  const dailyAdClaims = useGameStore((s) => s.dailyAdClaims);
  const shields = useGameStore((s) => s.shields);
  const currentChip = useGameStore((s) => s.currentChip);
  const nextChip = useGameStore((s) => s.nextChip);
  const activeMachineId = useGameStore((s) => s.activeMachineId);
  const machines = useGameStore((s) => s.machines);
  const inventory = useGameStore((s) => s.inventory);
  const pendingBoxes = useGameStore((s) => s.pendingBoxes);
  const combo = useGameStore((s) => s.combo);
  const fever = useGameStore((s) => s.fever);
  const feverUntil = useGameStore((s) => s.feverUntil);
  const ftueStep = useGameStore((s) => s.ftueStep);
  const totalDrops = useGameStore((s) => s.totalDrops);
  const totalPulls = useGameStore((s) => s.totalPulls);
  const totalBoxesCollected = useGameStore((s) => s.totalBoxesCollected);
  const soundMuted = useGameStore((s) => s.soundMuted);
  const toasts = useGameStore((s) => s.toasts);
  const floatingPops = useGameStore((s) => s.floatingPops);
  const activeModal = useGameStore((s) => s.activeModal);

  const cycleMultiplier = useGameStore((s) => s.cycleMultiplier);
  const openNextPendingBox = useGameStore((s) => s.openNextPendingBox);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const claimAdTokens = useGameStore((s) => s.claimAdTokens);
  const pushToast = useGameStore((s) => s.pushToast);

  const [now, setNow] = useState(() => Date.now());
  const [adBusy, setAdBusy] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);

  const uniqueOwned = Object.keys(inventory).length;
  const machineCfg = MACHINES_CONFIG[activeMachineId];
  const machineProg = machines[activeMachineId];
  const totalPartLv = PART_ORDER.reduce((sum, pk) => sum + machineProg.parts[pk], 0);
  const graffitiParts = PART_ORDER.filter((pk) => Boolean(machineProg.graffiti[pk]));
  const hasAffordableUpgrade = PART_ORDER.some((pk) => {
    const lv = machineProg.parts[pk];
    return lv < 3 && !machineProg.graffiti[pk] && buildCoins >= machineCfg.partCosts[pk][lv];
  });

  // Progressive FTUE HUD Unlocks
  const ftueDone = ftueStep === 'FTUE_COMPLETE';
  const showUnboxTray =
    ftueDone || totalDrops >= FTUE_HUD_UNLOCKS.unboxTrayAtDrop || pendingBoxes.length > 0 || totalBoxesCollected > 0;
  const showShowcaseBtn =
    ftueDone || totalPulls >= FTUE_HUD_UNLOCKS.showcaseBtnAfterUnbox || uniqueOwned > 0;
  const showBuildBtn =
    ftueDone || buildCoins >= FTUE_HUD_UNLOCKS.buildBtnAtCoins || totalPartLv > 0 || graffitiParts.length > 0;
  const showShieldAndFever =
    ftueDone || totalDrops >= FTUE_HUD_UNLOCKS.shieldAndFeverAtDrop || shields > 0 || fever > 0;
  const showMultiplierBtn =
    ftueDone || totalDrops >= FTUE_HUD_UNLOCKS.multiplierBtnAtDrop || ftueStep === 'FTUE_08_SHIELD_DEFENSE_DEMO';

  const feverLeftSec = Math.max(0, Math.ceil((feverUntil - now) / 1000));
  const regenSecsLeft =
    tokens < ECONOMY_AND_COLLECTION.tokens.regenCap
      ? Math.max(
          1,
          Math.ceil(
            (ECONOMY_AND_COLLECTION.tokens.regenIntervalSec * 1000 -
              ((now - lastTokenRegenAt) % (ECONOMY_AND_COLLECTION.tokens.regenIntervalSec * 1000))) /
              1000,
          ),
        )
      : 0;

  const currStyle = CHIP_COLORS[currentChip.colorIndex];
  const nextStyle = CHIP_COLORS[nextChip.colorIndex];

  const activeBubble =
    ftueStep === 'FTUE_04_FIRST_GRAFFITI' ||
    ftueStep === 'FTUE_05_FIRST_SHIELD' ||
    ftueStep === 'FTUE_06_FIRST_SWEEP'
      ? FTUE_BUBBLES[ftueStep]
      : null;
  const latestToast = toasts.length > 0 ? toasts[toasts.length - 1] : null;

  const handleAdTokens = async () => {
    if (adBusy) return;
    if (dailyAdClaims >= ECONOMY_AND_COLLECTION.tokens.adRefillDailyLimit) {
      pushToast('今日补币奖励已领满 (5/5)', 'info');
      return;
    }
    soundSynth.playUiTap();
    setAdBusy(true);
    pushToast('📺 正在领取激励补币...', 'info');
    const res = await platformAdapter.showRewardedAd('tokens_refill');
    setAdBusy(false);
    if (res.rewarded && claimAdTokens()) {
      soundSynth.playCoinCollect();
      pushToast('🪙 激励奖励到账！+15 兑换币', 'gold');
    }
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2 sm:p-3">
      {/* TOP EDGE CLUSTER ONLY — 100% CLEAR CENTER PLAYFIELD */}
      <div className="flex flex-col gap-1">
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-2">
          {/* Top Row Left Currencies (+ Mobile Right Icons) */}
          <div className="flex w-full items-start justify-between gap-1.5 sm:w-auto">
            <div className="pointer-events-auto flex min-w-0 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {/* Drop Tokens */}
                <div className="glass-panel flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-1 shadow-pill sm:px-2.5">
                  <img
                    src="./assets/icon_token.jpg"
                    alt="兑换币"
                    className="h-6 w-6 shrink-0 rounded-full object-cover shadow-sm ring-1 ring-white"
                  />
                  <div className="leading-tight">
                    <div className="flex items-baseline gap-0.5">
                      <span className="text-sm font-black text-[#2F243A] tabular-nums">{tokens}</span>
                      <span className="text-[10px] font-bold text-[#7C6599]">/30</span>
                    </div>
                    {tokens < 30 && (
                      <div className="text-[9px] font-bold text-[#9D7BB8] tabular-nums">
                        +1 {Math.floor(regenSecsLeft / 60)}:{String(regenSecsLeft % 60).padStart(2, '0')}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleAdTokens}
                    disabled={adBusy}
                    className="rounded-full bg-gradient-to-r from-[#FF5D8F] to-[#FF9F68] px-1.5 py-0.5 text-[10px] font-black text-white shadow-sm active:scale-95 disabled:opacity-60"
                  >
                    +15
                  </button>
                </div>

                {/* Build Coins */}
                <div className="glass-panel flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-1 shadow-pill sm:px-2.5">
                  <img
                    src="./assets/icon_buildcoin.jpg"
                    alt="建设金"
                    className="h-5 w-5 shrink-0 rounded-full object-cover shadow-sm ring-1 ring-white"
                  />
                  <span className="text-xs font-black text-[#2F243A] tabular-nums">
                    {buildCoins.toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Slim Top Fever Bar + Shields + Era Tag tucked right below tokens/coins */}
              <div className="flex items-center gap-1.5">
                {showShieldAndFever && (
                  <>
                    <div className="glass-panel flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-extrabold text-[#0F766E] shadow-sm">
                      <img
                        src="./assets/icon_shield.jpg"
                        alt="防尘罩"
                        className="h-4 w-4 shrink-0 rounded-full object-cover"
                      />
                      <span>{shields}/3</span>
                    </div>
                    <div className="glass-panel flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 shadow-sm">
                      <Flame
                        className={`h-3 w-3 shrink-0 ${
                          feverLeftSec > 0 ? 'animate-bounce text-amber-500' : 'text-[#FF5D8F]'
                        }`}
                      />
                      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[#EFE4F6]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#FF6B9D] via-[#FFB703] to-[#72EFDD] transition-all duration-300"
                          style={{ width: `${Math.min(100, fever)}%` }}
                        />
                      </div>
                      <span className="text-[9px] font-black text-[#6D5885] tabular-nums">
                        {feverLeftSec > 0 ? `2x·${feverLeftSec}s` : combo > 1 ? `x${combo}` : `${Math.round(fever)}%`}
                      </span>
                    </div>
                  </>
                )}
                <span className="glass-panel whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-extrabold text-[#6D5885]">
                  {activeMachineId}·{machineCfg.eraScale}x
                </span>
              </div>
            </div>

            {/* Mobile Right Icons */}
            <div className="pointer-events-auto flex shrink-0 items-center gap-1 sm:hidden">
              {showShowcaseBtn && (
                <button
                  type="button"
                  data-ftue-target="showcaseBtn"
                  onClick={() => {
                    soundSynth.playUiTap();
                    setActiveModal('showcase');
                  }}
                  className={`glass-panel flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-1.5 text-[11px] font-extrabold text-[#2F243A] shadow-pill active:scale-95 ${
                    ftueStep === 'FTUE_07_FIRST_FEVER_AND_SR' ? 'ring-2 ring-[#FF5D8F]' : ''
                  }`}
                >
                  <Grid2x2 className="h-3.5 w-3.5 shrink-0 text-[#FF5D8F]" />
                  <span className="rounded-full bg-[#FFE4EE] px-1.5 py-0.5 text-[10px] font-black text-[#D92662] tabular-nums">
                    {uniqueOwned}/14
                  </span>
                </button>
              )}

              {showShowcaseBtn && (
                <button
                  type="button"
                  onClick={() => {
                    soundSynth.playUiTap();
                    setActiveModal('social');
                  }}
                  className="glass-panel flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#7C3AED] shadow-pill active:scale-95"
                  title="社交中心"
                >
                  <Users className="h-4 w-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => toggleMute()}
                className="glass-panel flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#5B4573] shadow-pill active:scale-95"
                aria-label="音效开关"
              >
                {soundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Top-Center Compact Current / Next Chip Queue (Bespoke Glossy Candy Emblem Art) */}
          <div className="glass-panel pointer-events-auto mx-auto flex shrink-0 items-center gap-1.5 rounded-2xl px-2.5 py-1 shadow-pill sm:mx-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[9px] font-extrabold text-[#7C6599]">当前</span>
              <img
                src={currStyle.iconUrl}
                alt={currStyle.name}
                className="h-7 w-7 rounded-full border-2 border-white object-cover shadow"
              />
              <span className="text-[9px] font-black text-[#FF5D8F]">Lv.{currentChip.tier}</span>
            </div>

            <div className="h-5 w-px bg-purple-200/70" />

            <div className="flex items-center gap-1 opacity-85">
              <span className="text-[9px] font-bold text-[#8A7B9E]">下发</span>
              <img
                src={nextStyle.iconUrl}
                alt={nextStyle.name}
                className="h-6 w-6 rounded-full border border-white object-cover shadow-inner"
              />
              <span className="text-[9px] font-bold text-[#7C6599]">Lv.{nextChip.tier}</span>
            </div>
          </div>

          {/* Desktop Right Icons */}
          <div className="pointer-events-auto hidden shrink-0 items-center gap-1.5 sm:flex">
            {showShowcaseBtn && (
              <button
                type="button"
                data-ftue-target="showcaseBtn"
                onClick={() => {
                  soundSynth.playUiTap();
                  setActiveModal('showcase');
                }}
                className={`glass-panel flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-extrabold text-[#2F243A] shadow-pill transition active:scale-95 ${
                  ftueStep === 'FTUE_07_FIRST_FEVER_AND_SR' ? 'ring-2 ring-[#FF5D8F]' : ''
                }`}
              >
                <Grid2x2 className="h-3.5 w-3.5 text-[#FF5D8F]" />
                <span>娃柜</span>
                <span className="rounded-full bg-[#FFE4EE] px-1.5 py-0.5 text-[10px] font-black text-[#D92662] tabular-nums">
                  {uniqueOwned}/14
                </span>
              </button>
            )}

            {showShowcaseBtn && (
              <button
                type="button"
                onClick={() => {
                  soundSynth.playUiTap();
                  setActiveModal('social');
                }}
                className="glass-panel flex h-8 w-8 items-center justify-center rounded-full text-[#7C3AED] shadow-pill active:scale-95"
                title="社交中心"
              >
                <Users className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => toggleMute()}
              className="glass-panel flex h-8 w-8 items-center justify-center rounded-full text-[#5B4573] shadow-pill active:scale-95"
              aria-label="音效开关"
            >
              {soundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Ultra-slim Top Edge Alert Strip (never over the middle of the pusher deck) */}
        <div className="flex flex-col items-center gap-1">
          {graffitiParts.length > 0 && activeModal === 'none' && (
            <button
              type="button"
              onClick={() => {
                soundSynth.playUiTap();
                setActiveModal('builder');
              }}
              className="pointer-events-auto flex items-center gap-1 rounded-full bg-amber-400/95 px-3 py-0.5 text-[11px] font-black text-amber-950 shadow-sm active:scale-95"
            >
              <SprayCan className="h-3 w-3" />
              <span>{graffitiParts.length} 处涂鸦 · 点此一键擦干净</span>
            </button>
          )}

          {latestToast && (
            <div
              key={latestToast.id}
              className={`rounded-full px-3 py-0.5 text-[11px] font-bold shadow-sm backdrop-blur-md ${
                latestToast.tone === 'gold'
                  ? 'bg-amber-400/90 text-[#451A03]'
                  : latestToast.tone === 'pink'
                    ? 'bg-[#FF5D8F]/90 text-white'
                    : latestToast.tone === 'mint'
                      ? 'bg-[#10B981]/90 text-white'
                      : 'bg-white/85 text-[#2F243A]'
              }`}
            >
              {latestToast.text}
            </div>
          )}
        </div>
      </div>

      {/* LIGHTWEIGHT FLOATING COIN NUMBERS NEAR BOTTOM COLLECTOR LIP (0.8s fade, pointer-events-none) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-20 h-16 overflow-visible">
        {floatingPops.map((pop) => (
          <span
            key={pop.id}
            style={{ left: `${pop.xPercent}%` }}
            className={`floating-coin-pop absolute bottom-0 whitespace-nowrap text-base font-black ${
              pop.tone === 'pink'
                ? 'text-[#FF5D8F]'
                : pop.tone === 'mint'
                  ? 'text-[#34D399]'
                  : 'text-[#FDE047]'
            }`}
          >
            {pop.text}
          </span>
        ))}
      </div>

      {/* BOTTOM EDGE BAR (Hidden while 42vh MachineUpgradeDrawer occupies bottom half) */}
      {activeModal !== 'builder' && (
        <div className="flex flex-col items-center gap-1.5">
          {activeBubble && (
            <div className="glass-panel flex items-center gap-1.5 rounded-full border-[#FF8FAB]/70 px-3 py-1 text-center text-[11px] font-extrabold text-[#4A205C] shadow-sm">
              <Sparkles className="h-3 w-3 shrink-0 text-[#FF5D8F]" />
              <span>{activeBubble.bubbleText}</span>
            </div>
          )}

          <div className="flex w-full max-w-xl items-end justify-between gap-2">
            {/* Bottom-Left: Machine Builder + Multiplier */}
            <div className="pointer-events-auto flex items-center gap-1.5">
              {showBuildBtn ? (
                <button
                  type="button"
                  data-ftue-target="buildBtn"
                  onClick={() => {
                    soundSynth.playUiTap();
                    setActiveModal('builder');
                  }}
                  className={`glass-panel relative flex items-center gap-1.5 whitespace-nowrap rounded-2xl px-3.5 py-2.5 text-xs font-black text-[#2F243A] shadow-glass transition active:scale-95 ${
                    ftueStep === 'FTUE_03_FIRST_UPGRADE' ? 'animate-bounce ring-2 ring-[#FF5D8F]' : ''
                  }`}
                >
                  <Hammer className="h-4 w-4 text-[#FF5D8F]" />
                  <span>机台建造 {totalPartLv}/15</span>
                  {(hasAffordableUpgrade || graffitiParts.length > 0) && (
                    <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-[#FF477E] ring-2 ring-white" />
                  )}
                </button>
              ) : (
                <div className="glass-panel rounded-2xl px-3 py-2 text-[11px] font-bold text-[#7C6599]">
                  {machineCfg.name}
                </div>
              )}

              {showMultiplierBtn && (
                <button
                  type="button"
                  data-ftue-target="multiplierBtn"
                  onClick={() => {
                    soundSynth.playUiTap();
                    cycleMultiplier();
                  }}
                  className={`flex items-center justify-center rounded-2xl px-3 py-2.5 text-xs font-black shadow-glass transition active:scale-95 ${
                    multiplier === 3
                      ? 'bg-gradient-to-r from-violet-500 to-pink-500 text-white'
                      : multiplier === 2
                        ? 'bg-gradient-to-r from-amber-300 to-orange-400 text-[#451A03]'
                        : 'glass-panel text-[#2F243A]'
                  }`}
                >
                  {multiplier}x
                </button>
              )}
            </div>

            {/* Bottom-Right: Pulsing Blind Box Unbox Tray */}
            <div className="pointer-events-auto flex shrink-0 items-center">
              {showUnboxTray && (
                <button
                  type="button"
                  data-ftue-target="unboxTray"
                  onClick={() => {
                    soundSynth.playUiTap();
                    if (pendingBoxes.length > 0) {
                      openNextPendingBox();
                    } else {
                      pushToast('用合成冲击波把重型实体盲盒推落前崖即可摇盒！', 'info');
                    }
                  }}
                  className={`flex items-center gap-1.5 whitespace-nowrap rounded-2xl px-4 py-2.5 text-xs font-black shadow-glass transition active:scale-95 ${
                    pendingBoxes.length > 0
                      ? 'animate-bounce bg-gradient-to-r from-[#FF5D8F] via-[#FF758F] to-[#B5179E] text-white shadow-pop'
                      : 'glass-panel text-[#6D5885]'
                  }`}
                >
                  <Gift className="h-4 w-4 shrink-0" />
                  <span>{pendingBoxes.length > 0 ? `摇盒开拆 (${pendingBoxes.length})` : '盲盒托盘 0'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
