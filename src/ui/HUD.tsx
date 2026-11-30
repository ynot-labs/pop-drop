import React, { useEffect, useState } from 'react';
import {
  Bomb,
  Coins,
  Eye,
  Flame,
  Gift,
  Palette,
  Shield,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  Grid2x2,
} from 'lucide-react';
import { getToyById, XRAY_CARD_COST } from '../data/series01';
import { soundSynth } from '../audio/SoundSynth';
import { platformAdapter } from '../social/PlatformAdapter';
import { useGameStore } from '../store/useGameStore';

interface HUDProps {
  onTriggerRaidTest: () => void;
}

export const HUD: React.FC<HUDProps> = ({ onTriggerRaidTest }) => {
  const tokens = useGameStore((s) => s.tokens);
  const lastTokenRegenAt = useGameStore((s) => s.lastTokenRegenAt);
  const dailyAdClaims = useGameStore((s) => s.dailyAdClaims);
  const paintCoins = useGameStore((s) => s.paintCoins);
  const xrayCards = useGameStore((s) => s.xrayCards);
  const inventory = useGameStore((s) => s.inventory);
  const equippedToyId = useGameStore((s) => s.equippedToyId);
  const pendingBoxes = useGameStore((s) => s.pendingBoxes);
  const goldenBox = useGameStore((s) => s.goldenBox);
  const combo = useGameStore((s) => s.combo);
  const fever = useGameStore((s) => s.fever);
  const sideRailsUntil = useGameStore((s) => s.sideRailsUntil);
  const soundMuted = useGameStore((s) => s.soundMuted);
  const totalBoxesDropped = useGameStore((s) => s.totalBoxesDropped);
  const totalPulls = useGameStore((s) => s.totalPulls);
  const toasts = useGameStore((s) => s.toasts);

  const openNextPendingBox = useGameStore((s) => s.openNextPendingBox);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const activateSideRails = useGameStore((s) => s.activateSideRails);
  const claimAdTokens = useGameStore((s) => s.claimAdTokens);
  const buyXrayCard = useGameStore((s) => s.buyXrayCard);
  const pushToast = useGameStore((s) => s.pushToast);

  const [now, setNow] = useState(() => Date.now());
  const [adBusy, setAdBusy] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);

  const uniqueOwned = Object.keys(inventory).length;
  const equippedToy = getToyById(equippedToyId);
  const equippedEntry = inventory[equippedToyId];
  const passiveUnlocked = Boolean(equippedEntry && equippedEntry.level >= 3);

  const sideRailsRemaining = Math.max(0, Math.ceil((sideRailsUntil - now) / 1000));
  const regenSecsLeft =
    tokens < 30 ? Math.max(1, Math.ceil((120_000 - ((now - lastTokenRegenAt) % 120_000)) / 1000)) : 0;

  const handleAdTokens = async () => {
    if (adBusy) return;
    if (dailyAdClaims >= 5) {
      pushToast('今日广告补币次数已达上限 (5/5)', 'info');
      return;
    }
    soundSynth.playUiTap();
    setAdBusy(true);
    pushToast('📺 正在播放激励奖励...', 'info');
    const res = await platformAdapter.showRewardedAd('tokens_refill');
    setAdBusy(false);
    if (res.rewarded && claimAdTokens()) {
      soundSynth.playCoinCollect();
      pushToast('🪙 激励奖励到账！+15 投放币', 'gold');
    }
  };

  const handleSideRails = async () => {
    if (adBusy || sideRailsRemaining > 0) return;
    soundSynth.playUiTap();
    setAdBusy(true);
    pushToast('🛡️ 正在激活防滑漏挡板...', 'mint');
    const res = await platformAdapter.showRewardedAd('side_rails');
    setAdBusy(false);
    if (res.rewarded) {
      activateSideRails(30);
      soundSynth.playBoxPop();
      pushToast('🛡️ 防滑漏挡板已升起！(持续 30 秒)', 'mint');
    }
  };

  const handleBuyXray = () => {
    soundSynth.playUiTap();
    if (buyXrayCard()) {
      soundSynth.playCoinCollect();
      pushToast('🔍 已兑换 1 张透视称重卡！摇盒时可使用', 'mint');
    } else {
      pushToast(`需要 ${XRAY_CARD_COST} 涂装币兑换透视称重卡`, 'pink');
    }
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-4">
      {/* TOP BAR */}
      <div className="flex items-start justify-between gap-2">
        {/* Left: Tokens & Paint Coins */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div className="glass-panel flex items-center gap-2 rounded-full px-3 py-1.5 shadow-pill">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-orange-400 text-white shadow-inner">
              <Coins className="h-4 w-4" />
            </div>
            <div className="leading-tight">
              <div className="flex items-baseline gap-1">
                <span className="text-base font-extrabold text-[#2F243A] tabular-nums">{tokens}</span>
                <span className="text-[10px] font-bold text-[#7C6599]">/30</span>
              </div>
              {tokens < 30 && (
                <div className="text-[10px] font-semibold text-[#9D7BB8] tabular-nums">
                  +1 in {Math.floor(regenSecsLeft / 60)}:{String(regenSecsLeft % 60).padStart(2, '0')}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={handleAdTokens}
              disabled={adBusy}
              className="ml-0.5 rounded-full bg-gradient-to-r from-[#FF6B9D] to-[#FF9F68] px-2 py-1 text-[11px] font-extrabold text-white shadow-sm transition active:scale-95 disabled:opacity-60"
              title="激励广告免费领 +15 投放币"
            >
              +15
            </button>
          </div>

          <div className="glass-panel flex items-center gap-1.5 rounded-full px-3 py-1.5 shadow-pill">
            <Palette className="h-4 w-4 text-[#9D4EDD]" />
            <span className="text-sm font-extrabold text-[#2F243A] tabular-nums">{paintCoins}</span>
          </div>
        </div>

        {/* Right: Collection Showcase, Social Case, Mute */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => {
              soundSynth.playUiTap();
              setActiveModal('showcase');
            }}
            className="glass-panel flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 text-xs font-extrabold text-[#2F243A] shadow-pill transition hover:bg-white/90 active:scale-95"
          >
            <Grid2x2 className="h-4 w-4 text-[#FF5D8F]" />
            <span>娃柜</span>
            <span className="rounded-full bg-[#FFE4EE] px-1.5 py-0.5 text-[11px] font-black text-[#D92662] tabular-nums">
              {uniqueOwned}/14
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundSynth.playUiTap();
              setActiveModal('social');
            }}
            className="glass-panel relative flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-extrabold text-[#2F243A] shadow-pill transition hover:bg-white/90 active:scale-95"
          >
            <Users className="h-4 w-4 text-[#7C3AED]" />
            <span className="hidden sm:inline">端整盒</span>
            {goldenBox && (
              <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 animate-ping rounded-full bg-amber-400" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              toggleMute();
            }}
            className="glass-panel flex h-9 w-9 items-center justify-center rounded-full text-[#5B4573] shadow-pill transition hover:bg-white/90 active:scale-95"
            aria-label="音效开关"
          >
            {soundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* CENTER-TOP FLOATING COMBO / FEVER + TOAST STACK (non-overlapping) */}
      <div className="pointer-events-none mt-1 flex flex-col items-center gap-1.5">
        {(combo > 0 || fever > 0) && (
          <div className="glass-panel flex items-center gap-2 rounded-full px-3 py-1 shadow-pill">
            <Flame className="h-3.5 w-3.5 text-[#FF5D8F]" />
            <div className="h-2 w-24 overflow-hidden rounded-full bg-[#EFE4F6]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#FF6B9D] via-[#FFB703] to-[#72EFDD] transition-all duration-300"
                style={{ width: `${Math.min(100, fever)}%` }}
              />
            </div>
            {combo > 0 && (
              <span className="text-xs font-black text-[#FF477E]">COMBO x{combo}</span>
            )}
          </div>
        )}

        <div className="flex flex-col items-center gap-1">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`animate-popIn rounded-full px-3.5 py-1 text-xs font-bold shadow-pill backdrop-blur-md ${
                t.tone === 'gold'
                  ? 'bg-amber-400/90 text-[#451A03]'
                  : t.tone === 'pink'
                    ? 'bg-[#FF5D8F]/90 text-white'
                    : t.tone === 'mint'
                      ? 'bg-[#10B981]/90 text-white'
                      : 'bg-white/85 text-[#2F243A]'
              }`}
            >
              {t.text}
            </div>
          ))}
        </div>
      </div>

      {/* MIDDLE RIGHT COMPACT POWER-UP RAIL */}
      <div className="pointer-events-none my-auto flex justify-end">
        <div className="pointer-events-auto flex flex-col gap-2">
          <button
            type="button"
            onClick={handleSideRails}
            className={`glass-panel flex flex-col items-center rounded-2xl px-2.5 py-2 text-[10px] font-extrabold shadow-pill transition active:scale-95 ${
              sideRailsRemaining > 0
                ? 'border-[#2EC4B6] bg-[#E6FFFA]/90 text-[#0F766E]'
                : 'text-[#3C2C52] hover:bg-white/90'
            }`}
          >
            <Shield className={`h-4 w-4 ${sideRailsRemaining > 0 ? 'text-[#0D9488]' : 'text-[#2EC4B6]'}`} />
            <span className="mt-0.5 leading-tight">
              {sideRailsRemaining > 0 ? `${sideRailsRemaining}s` : '防滑挡板'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleBuyXray}
            className="glass-panel flex flex-col items-center rounded-2xl px-2.5 py-2 text-[10px] font-extrabold text-[#3C2C52] shadow-pill transition hover:bg-white/90 active:scale-95"
            title={`透视称重卡 (${XRAY_CARD_COST} 涂装币兑换)`}
          >
            <Eye className="h-4 w-4 text-[#7C3AED]" />
            <span className="mt-0.5 leading-tight">透视×{xrayCards}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundSynth.playUiTap();
              onTriggerRaidTest();
            }}
            className="glass-panel flex flex-col items-center rounded-2xl px-2.5 py-2 text-[10px] font-extrabold text-[#3C2C52] shadow-pill transition hover:bg-white/90 active:scale-95"
            title="空投好友捣蛋炸弹娃"
          >
            <Bomb className="h-4 w-4 text-[#FF477E]" />
            <span className="mt-0.5 leading-tight">捣蛋娃</span>
          </button>
        </div>
      </div>

      {/* BOTTOM BAR: Equipped Active Toy + Glowing Blind Box Unbox Tray */}
      <div className="flex flex-col items-center gap-2">
        {totalBoxesDropped === 0 && totalPulls === 0 && (
          <div className="glass-panel rounded-full px-4 py-1 text-[11px] font-bold text-[#5B4573] shadow-sm">
            👆 左右拖动瞄准，松手投放公仔 · 撞击同款触发合成冲击波！
          </div>
        )}

        <div className="flex w-full max-w-xl items-end justify-between gap-2">
          {/* Equipped Toy Pill */}
          <button
            type="button"
            onClick={() => {
              soundSynth.playUiTap();
              setActiveModal('showcase');
            }}
            className="glass-panel pointer-events-auto flex min-w-0 max-w-[58%] items-center gap-2 rounded-2xl px-2.5 py-2 text-left shadow-glass transition hover:bg-white/90 active:scale-95 sm:max-w-none sm:gap-2.5 sm:px-3"
          >
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-white shadow-inner sm:h-10 sm:w-10"
              style={{
                background: `linear-gradient(135deg, ${equippedToy.baseColor}, ${equippedToy.accentColor})`,
              }}
            >
              <span className="text-xs font-black text-[#2F243A]">{equippedToy.rarity}</span>
            </div>
            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-1">
                <span className="truncate text-xs font-extrabold text-[#2F243A]">
                  {equippedToy.name}
                </span>
                <span className="shrink-0 rounded bg-[#F3E8FF] px-1 py-0.5 text-[10px] font-bold text-[#7C3AED]">
                  Lv.{equippedEntry?.level ?? 1}
                </span>
              </div>
              <div className="mt-0.5 truncate text-[10px] font-semibold text-[#7C6599]">
                {passiveUnlocked ? `⚡ ${equippedToy.passiveTitle}` : `Lv.3 解锁：${equippedToy.passiveTitle}`}
              </div>
            </div>
          </button>

          {/* Right: Golden Super Box + Pending Blind Box Unbox Tray */}
          <div className="pointer-events-auto flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-2">
            {goldenBox && (
              <button
                type="button"
                onClick={() => {
                  soundSynth.playUiTap();
                  setActiveModal('social');
                }}
                className="flex items-center gap-1 whitespace-nowrap rounded-xl bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 px-2.5 py-1.5 text-[11px] font-black text-[#451A03] shadow-pop transition hover:brightness-105 active:scale-95 sm:rounded-2xl sm:py-2.5 sm:text-xs"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>黄金盒 +{goldenBox.luckBoost}%</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                soundSynth.playUiTap();
                if (pendingBoxes.length > 0) {
                  openNextPendingBox();
                } else {
                  pushToast('把台面上的盲盒推落前崖，即可在这里摇盒开拆！', 'info');
                }
              }}
              className={`relative flex items-center gap-1.5 whitespace-nowrap rounded-2xl px-3.5 py-2.5 text-xs font-black shadow-glass transition active:scale-95 ${
                pendingBoxes.length > 0
                  ? 'animate-bounce bg-gradient-to-r from-[#FF5D8F] via-[#FF758F] to-[#B5179E] text-white shadow-pop'
                  : 'glass-panel text-[#6D5885]'
              }`}
            >
              <Gift className="h-4 w-4 shrink-0" />
              <span>{pendingBoxes.length > 0 ? `拆盲盒 (${pendingBoxes.length})` : '待拆 0'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
