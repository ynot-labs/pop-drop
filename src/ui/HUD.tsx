import React, { useEffect, useState } from 'react';
import {
  Coins,
  Flame,
  Gift,
  Grid2x2,
  Hammer,
  Shield,
  Sparkles,
  SprayCan,
  Users,
  Volume2,
  VolumeX,
  Wallet,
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

  // Progressive FTUE HUD Unlocks (Doc Section 6.1)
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
    ftueStep !== 'FTUE_COMPLETE' ? FTUE_BUBBLES[ftueStep] : null;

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
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2 sm:p-3.5">
      {/* TOP BAR: Responsive 2-row on narrow mobile (<640px), 3-column on desktop */}
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-2">
        {/* Top Row (Mobile: Left Currencies + Right Icons; Desktop: Left column) */}
        <div className="flex w-full items-start justify-between gap-1.5 sm:w-auto">
          {/* Left: Drop Tokens (Stamina) + Build Coins + Shields */}
          <div className="pointer-events-auto flex min-w-0 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {/* Drop Tokens */}
              <div className="glass-panel flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-1 shadow-pill sm:px-2.5">
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-orange-400 text-white">
                  <Coins className="h-3.5 w-3.5" />
                </div>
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
              <div className="glass-panel flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-1.5 shadow-pill sm:px-2.5">
                <Wallet className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]" />
                <span className="text-xs font-black text-[#2F243A] tabular-nums">
                  {buildCoins.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Shields + Machine Era Tag */}
            <div className="flex items-center gap-1.5">
              {showShieldAndFever && (
                <div className="glass-panel flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-extrabold text-[#0F766E] shadow-sm">
                  <Shield className="h-3 w-3 shrink-0 text-[#2EC4B6]" />
                  <span>防尘罩 {shields}/3</span>
                </div>
              )}
              <span className="glass-panel whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-extrabold text-[#6D5885]">
                {activeMachineId} · {machineCfg.eraScale}x
              </span>
            </div>
          </div>

          {/* Mobile-only Right Icons (keeps everything cleanly inside 390px!) */}
          <div className="pointer-events-auto flex shrink-0 items-center gap-1 sm:hidden">
            {showShowcaseBtn && (
              <button
                type="button"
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

        {/* Center: 2-Slot Random Drop Chip Queue (Current + Next) */}
        <div className="glass-panel pointer-events-auto mx-auto flex shrink-0 items-center gap-1.5 rounded-2xl px-2.5 py-1 shadow-pill sm:mx-0 sm:py-1.5">
          <div className="flex items-center gap-1.5 sm:flex-col sm:gap-0">
            <span className="text-[9px] font-extrabold text-[#7C6599]">当前</span>
            <div
              className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white text-sm shadow sm:mt-0.5 sm:h-8 sm:w-8"
              style={{
                background: `radial-gradient(circle at 35% 30%, #FFFFFF, ${currStyle.baseHex} 45%, ${currStyle.accentHex})`,
              }}
              title={`${currStyle.name} Lv.${currentChip.tier}`}
            >
              <span>{currStyle.symbol}</span>
            </div>
            <span className="text-[9px] font-black text-[#FF5D8F]">Lv.{currentChip.tier}</span>
          </div>

          <div className="h-6 w-px bg-purple-200/70 sm:h-7" />

          <div className="flex items-center gap-1 opacity-85 sm:flex-col sm:gap-0">
            <span className="text-[9px] font-bold text-[#8A7B9E]">下一发</span>
            <div
              className="flex h-6 w-6 items-center justify-center rounded-full border border-white text-xs shadow-inner sm:mt-0.5 sm:h-7 sm:w-7"
              style={{
                background: `radial-gradient(circle at 35% 30%, #FFFFFF, ${nextStyle.baseHex} 45%, ${nextStyle.accentHex})`,
              }}
            >
              <span>{nextStyle.symbol}</span>
            </div>
            <span className="text-[9px] font-bold text-[#7C6599]">Lv.{nextChip.tier}</span>
          </div>
        </div>

        {/* Desktop-only Right Icons */}
        <div className="pointer-events-auto hidden shrink-0 items-center gap-1.5 sm:flex">
          {showShowcaseBtn && (
            <button
              type="button"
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
              title="社交中心（端整盒 & 邻里串门）"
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

      {/* CENTER-TOP: Fever Meter, Graffiti Cleanup Alert & Toasts */}
      <div className="pointer-events-none mt-1 flex flex-col items-center gap-1.5">
        {(showShieldAndFever || combo > 0) && (
          <div className="glass-panel flex items-center gap-2 rounded-full px-3 py-1 shadow-pill">
            <Flame className={`h-3.5 w-3.5 ${feverLeftSec > 0 ? 'animate-bounce text-amber-500' : 'text-[#FF5D8F]'}`} />
            <div className="h-2 w-24 overflow-hidden rounded-full bg-[#EFE4F6]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#FF6B9D] via-[#FFB703] to-[#72EFDD] transition-all duration-300"
                style={{ width: `${Math.min(100, fever)}%` }}
              />
            </div>
            {feverLeftSec > 0 ? (
              <span className="text-[11px] font-black text-amber-600">狂热 {feverLeftSec}s!</span>
            ) : combo > 0 ? (
              <span className="text-[11px] font-black text-[#FF477E]">COMBO x{combo}</span>
            ) : (
              <span className="text-[10px] font-bold text-[#7C6599] tabular-nums">{Math.round(fever)}%</span>
            )}
          </div>
        )}

        {/* Event-Driven Self-Machine Graffiti Cleanup Shortcut */}
        {graffitiParts.length > 0 && (
          <button
            type="button"
            onClick={() => {
              soundSynth.playUiTap();
              setActiveModal('builder');
            }}
            className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-amber-400 px-3.5 py-1 text-xs font-black text-amber-950 shadow-pop active:scale-95"
          >
            <SprayCan className="h-3.5 w-3.5" />
            <span>有 {graffitiParts.length} 个部件被贴了搞怪涂鸦！点此一键擦干净</span>
          </button>
        )}

        <div className="flex flex-col items-center gap-1">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`animate-popIn rounded-full px-3.5 py-1 text-xs font-bold shadow-pill backdrop-blur-md ${
                t.tone === 'gold'
                  ? 'bg-amber-400/92 text-[#451A03]'
                  : t.tone === 'pink'
                    ? 'bg-[#FF5D8F]/92 text-white'
                    : t.tone === 'mint'
                      ? 'bg-[#10B981]/92 text-white'
                      : 'bg-white/88 text-[#2F243A]'
              }`}
            >
              {t.text}
            </div>
          ))}
        </div>
      </div>

      {/* BOTTOM BAR: FTUE Bubble + Machine Builder + Multiplier + Pulsing Unbox Tray */}
      <div className="flex flex-col items-center gap-2">
        {activeBubble && (
          <div className="glass-panel animate-popIn flex items-center gap-1.5 rounded-full border-[#FF8FAB]/70 px-3.5 py-1.5 text-center text-[11px] font-extrabold text-[#4A205C] shadow-pop">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#FF5D8F]" />
            <span>{activeBubble.bubbleText}</span>
          </div>
        )}

        <div className="flex w-full max-w-xl items-end justify-between gap-2">
          {/* Bottom-Left: Machine Builder Button (Progressive Unlock) */}
          <div className="pointer-events-auto flex items-center gap-1.5">
            {showBuildBtn ? (
              <button
                type="button"
                onClick={() => {
                  soundSynth.playUiTap();
                  setActiveModal('builder');
                }}
                className={`glass-panel relative flex items-center gap-2 whitespace-nowrap rounded-2xl px-3.5 py-2.5 text-xs font-black text-[#2F243A] shadow-glass transition active:scale-95 ${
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

            {/* 1x / 2x / 3x Drop Multiplier Toggle */}
            {showMultiplierBtn && (
              <button
                type="button"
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
                title="切换投掷倍率 (≥10币解锁2x，≥25币解锁3x)"
              >
                {multiplier}x
              </button>
            )}
          </div>

          {/* Bottom-Right: Non-Interrupting Pulsing Blind Box Unbox Tray */}
          <div className="pointer-events-auto flex shrink-0 items-center">
            {showUnboxTray && (
              <button
                type="button"
                onClick={() => {
                  soundSynth.playUiTap();
                  if (pendingBoxes.length > 0) {
                    openNextPendingBox();
                  } else {
                    pushToast('用合成冲击波把台面上的重型实体盲盒推落前崖即可拆盒！', 'info');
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
    </div>
  );
};
