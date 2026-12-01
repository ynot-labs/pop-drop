import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Package, Shield, Sparkles } from 'lucide-react';
import {
  MACHINES_CONFIG,
  PART_META,
  PART_ORDER,
  SOCIAL_EVENTS_BALANCE,
  type PartKey,
  type SweepBadgeId,
} from '../data/balance';
import { FTUE_DROP_OVERRIDES } from '../data/ftueScript';
import { createStudioEnvMap } from '../engine/StudioScene';
import { MachineBuilder } from '../engine/MachineBuilder';
import { soundSynth } from '../audio/SoundSynth';
import { platformAdapter } from '../social/PlatformAdapter';
import { useGameStore, type ActiveSocialEvent } from '../store/useGameStore';

/**
 * Generates a fair weighted 12-parcel outcome sequence that resolves in 4–8 taps
 * with rising suspense (never a flat instant win on tap 3).
 */
function buildFairSweepSequence(): SweepBadgeId[] {
  const tiers = SOCIAL_EVENTS_BALANCE.warehouseSweep.tiers;
  const r = Math.random();
  let acc = 0;
  let winner: SweepBadgeId = 'sticker';
  for (const t of tiers) {
    acc += t.weight;
    if (r <= acc) {
      winner = t.id;
      break;
    }
  }
  const others = tiers.map((t) => t.id).filter((id) => id !== winner);
  // Build 4..7 suspense taps containing 2 of winner + 1-2 of each other, then winner on final tap
  const pre: SweepBadgeId[] = [winner, winner, others[0], others[1]];
  if (Math.random() < 0.65) pre.push(others[0]);
  if (Math.random() < 0.45) pre.push(others[1]);
  for (let i = pre.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pre[i], pre[j]] = [pre[j], pre[i]];
  }
  return [...pre, winner];
}

const GraffitiPrankView: React.FC<{ event: ActiveSocialEvent }> = ({ event }) => {
  const addBuildCoins = useGameStore((s) => s.addBuildCoins);
  const appendSocialLog = useGameStore((s) => s.appendSocialLog);
  const closeSocialEvent = useGameStore((s) => s.closeSocialEvent);
  const pushToast = useGameStore((s) => s.pushToast);
  const eraScale = useGameStore((s) => s.getEraScale());

  const stageRef = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<'aim' | 'flying' | 'resolved'>('aim');
  const [selectedPart, setSelectedPart] = useState<PartKey | null>(null);
  const [wasBlocked, setWasBlocked] = useState(false);
  const [rewardCoins, setRewardCoins] = useState(0);

  const isTargetShielded = useMemo(() => {
    if (event.forcedUnshielded) return false;
    return event.target.defaultShielded || Math.random() < SOCIAL_EVENTS_BALANCE.graffiti.aiShieldRate;
  }, [event.uid, event.forcedUnshielded, event.target.defaultShielded]);

  // Live 3D preview of the target shopkeeper's machine
  useEffect(() => {
    const container = stageRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setSize(container.clientWidth, container.clientHeight, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const env = createStudioEnvMap(renderer, 'cream');
    scene.environment = env;

    const camera = new THREE.PerspectiveCamera(
      40,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      60,
    );
    camera.position.set(0, 6.2, 10.6);
    camera.lookAt(0, 1.4, -0.8);

    scene.add(new THREE.HemisphereLight('#FFFDF8', '#D8B4FE', 1.0));
    const key = new THREE.DirectionalLight('#FFFFFF', 1.45);
    key.position.set(4, 9, 7);
    scene.add(key);

    const graffitiState: Record<PartKey, { by: string; color: string; sticker: string; at: number } | null> = {
      pusherBar: null,
      sideRails: null,
      dropRail: null,
      backWall: null,
      topSign: null,
    };
    if (phase === 'resolved' && !wasBlocked && selectedPart) {
      graffitiState[selectedPart] = {
        by: '我',
        color: '#FF5D8F',
        sticker: '到此一游🎨',
        at: Date.now(),
      };
    }

    const built = MachineBuilder.build(event.target.machineId, event.target.parts, graffitiState);
    scene.add(built.root);

    // Translucent Acrylic Shield Dome (flashes on bounce!)
    let shieldDome: THREE.Mesh | null = null;
    if (phase === 'resolved' && wasBlocked) {
      shieldDome = new THREE.Mesh(
        new THREE.SphereGeometry(4.4, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
        new THREE.MeshStandardMaterial({
          color: '#72EFDD',
          emissive: '#2EC4B6',
          emissiveIntensity: 0.75,
          transparent: true,
          opacity: 0.38,
          roughness: 0.08,
        }),
      );
      shieldDome.position.set(0, 0.2, -0.6);
      scene.add(shieldDome);
    }

    let raf = 0;
    const t0 = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const t = (now - t0) / 1000;
      built.root.rotation.y = Math.sin(t * 0.85) * 0.16;
      if (shieldDome) {
        shieldDome.scale.setScalar(1 + Math.sin(t * 14) * 0.04);
      }
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      env.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [event.target, phase, wasBlocked, selectedPart]);

  const handleLaunchPaintball = (part: PartKey) => {
    if (phase !== 'aim') return;
    soundSynth.playDropRelease();
    platformAdapter.haptic('medium');
    setSelectedPart(part);
    setPhase('flying');

    setTimeout(() => {
      const blocked = isTargetShielded;
      const base = blocked
        ? SOCIAL_EVENTS_BALANCE.graffiti.shieldedCoinBase
        : SOCIAL_EVENTS_BALANCE.graffiti.unshieldedCoinBase;
      const payout = Math.round(base * eraScale * event.multiplierSnapshot);

      setWasBlocked(blocked);
      setRewardCoins(payout);
      setPhase('resolved');
      addBuildCoins(payout);

      if (blocked) {
        soundSynth.playPlasticClack(7, true);
        appendSocialLog(
          `🛡️ 拜访「${event.target.name}」的机台，颜料球被防尘亚克力罩滑稽弹飞！获得 +${payout.toLocaleString()} 建设金`,
          event.target.id,
        );
      } else {
        soundSynth.playMergeChime(3, 2);
        appendSocialLog(
          `🎨 在「${event.target.name}」的【${PART_META[part].name}】贴满到此一游涂鸦！获得 +${payout.toLocaleString()} 建设金`,
          event.target.id,
        );
      }
    }, 480);
  };

  const targetMachineCfg = MACHINES_CONFIG[event.target.machineId];

  return (
    <div className="glass-dark animate-popIn flex w-full max-w-lg flex-col overflow-hidden rounded-3xl p-4 text-white">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-2xl text-xl shadow ring-2 ring-white/50"
            style={{ backgroundColor: event.target.avatarBg }}
          >
            {event.target.avatarUrl ? (
              <img
                src={event.target.avatarUrl}
                alt={event.target.name}
                className="h-full w-full object-cover"
              />
            ) : (
              event.target.avatarEmoji
            )}
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-black">{event.target.name}</span>
              <span className="rounded-full bg-pink-500/30 px-2 py-0.5 text-[10px] font-bold text-pink-200">
                {targetMachineCfg.name}
              </span>
            </div>
            <div className="text-[11px] text-purple-200">{event.target.tagline}</div>
          </div>
        </div>
        <span className="rounded-full bg-amber-400/25 px-2.5 py-1 text-xs font-black text-amber-200">
          {event.multiplierSnapshot}x 倍率
        </span>
      </div>

      {/* 3D Target Machine Viewport */}
      <div ref={stageRef} className="relative my-3 h-52 w-full overflow-hidden rounded-2xl bg-black/25">
        {phase === 'flying' && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="animate-bounce text-5xl">🎨💥</div>
          </div>
        )}
        {phase === 'resolved' && (
          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex justify-center">
            <div
              className={`rounded-2xl px-4 py-1.5 text-xs font-black shadow-lg ${
                wasBlocked ? 'bg-teal-400 text-teal-950' : 'bg-[#FF5D8F] text-white'
              }`}
            >
              {wasBlocked
                ? '🛡️ 咚！防尘亚克力罩把颜料球滑稽弹飞啦！'
                : '🎨 啪叽！搞怪“到此一游”贴纸贴得严严实实！'}
            </div>
          </div>
        )}
      </div>

      {/* Target Part Reticle Buttons or Result Card */}
      {phase !== 'resolved' ? (
        <div className="space-y-2">
          <div className="text-center text-xs font-bold text-pink-200">
            🎯 选一个机台部件发射 Q 弹颜料球，赢取大额建设金！
          </div>
          <div className="grid grid-cols-3 gap-2">
            {PART_ORDER.map((pk) => {
              const meta = PART_META[pk];
              const lv = event.target.parts[pk];
              return (
                <button
                  key={pk}
                  type="button"
                  disabled={phase !== 'aim'}
                  onClick={() => handleLaunchPaintball(pk)}
                  className="flex flex-col items-center rounded-2xl border border-pink-300/40 bg-white/10 px-2 py-2.5 text-center transition hover:bg-pink-500/30 active:scale-95 disabled:opacity-50"
                >
                  <span className="text-lg">{meta.icon}</span>
                  <span className="mt-0.5 text-[11px] font-black">{meta.name}</span>
                  <span className="text-[10px] text-amber-200">Lv.{lv}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-3 text-center">
          <div className="rounded-2xl bg-white/10 p-3">
            <div className="text-xs font-bold text-purple-200">
              {wasBlocked ? '防尘罩保底参与奖励' : '涂鸦恶作剧完美命中奖励'}
            </div>
            <div className="mt-1 text-2xl font-black text-amber-300">
              +{rewardCoins.toLocaleString()} 建设金
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              soundSynth.playUiTap();
              closeSocialEvent();
              pushToast(`🎨 涂鸦串门完成！入账 +${rewardCoins.toLocaleString()} 建设金`, 'gold');
            }}
            className="w-full rounded-2xl bg-gradient-to-r from-[#FF5D8F] to-[#FF9F68] py-3 text-sm font-black text-white shadow-pop active:scale-95"
          >
            开心收下，返回我的推台！
          </button>
        </div>
      )}
    </div>
  );
};

const WarehouseSweepView: React.FC<{ event: ActiveSocialEvent }> = ({ event }) => {
  const addBuildCoins = useGameStore((s) => s.addBuildCoins);
  const grantTokens = useGameStore((s) => s.grantTokens);
  const appendSocialLog = useGameStore((s) => s.appendSocialLog);
  const closeSocialEvent = useGameStore((s) => s.closeSocialEvent);
  const pushToast = useGameStore((s) => s.pushToast);
  const eraScale = useGameStore((s) => s.getEraScale());

  const sequence = useMemo<SweepBadgeId[]>(() => {
    if (event.scriptedSweep) {
      return [...FTUE_DROP_OVERRIDES.firstSweepOverride.scriptedTapSequence];
    }
    return buildFairSweepSequence();
  }, [event.uid, event.scriptedSweep]);

  const [openedMap, setOpenedMap] = useState<Record<number, SweepBadgeId>>({});
  const [tapIdx, setTapIdx] = useState(0);
  const [winnerId, setWinnerId] = useState<SweepBadgeId | null>(null);

  const badgeCounts: Record<SweepBadgeId, number> = {
    sticker: 0,
    holoCard: 0,
    hiddenCrown: 0,
  };
  Object.values(openedMap).forEach((b) => {
    badgeCounts[b]++;
  });

  const handlePokeParcel = (parcelIdx: number) => {
    if (winnerId || openedMap[parcelIdx]) return;
    soundSynth.playFoilTear();
    platformAdapter.haptic('light');

    const badge = sequence[Math.min(tapIdx, sequence.length - 1)];
    const nextOpened = { ...openedMap, [parcelIdx]: badge };
    setOpenedMap(nextOpened);
    setTapIdx((i) => i + 1);

    const nextCount = badgeCounts[badge] + 1;
    if (nextCount >= 3) {
      setWinnerId(badge);
      const tier = SOCIAL_EVENTS_BALANCE.warehouseSweep.tiers.find((t) => t.id === badge)!;
      const coins = Math.round(tier.coinBase * eraScale * event.multiplierSnapshot);
      addBuildCoins(coins);

      // IMPORTANT: +5 Drop Tokens jackpot is FIXED (NOT multiplied by drop multiplier)
      if (tier.bonusTokens > 0) {
        grantTokens(tier.bonusTokens);
      }

      soundSynth.playRarityFanfare(badge === 'hiddenCrown' ? 'UR' : badge === 'holoCard' ? 'SR' : 'R');
      platformAdapter.haptic('heavy');
      appendSocialLog(
        `📦 在「${event.target.name}」的快递补货仓凑齐 3×${tier.label}！获得 +${coins.toLocaleString()} 建设金${
          tier.bonusTokens > 0 ? ` & +${tier.bonusTokens} 兑换币` : ''
        }`,
        event.target.id,
      );
    }
  };

  const winnerTier = winnerId
    ? SOCIAL_EVENTS_BALANCE.warehouseSweep.tiers.find((t) => t.id === winnerId) ?? null
    : null;
  const winnerCoins = winnerTier
    ? Math.round(winnerTier.coinBase * eraScale * event.multiplierSnapshot)
    : 0;

  return (
    <div className="glass-dark animate-popIn flex w-full max-w-lg flex-col gap-3 rounded-3xl p-4 text-white">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-2xl text-xl shadow ring-2 ring-white/50"
            style={{ backgroundColor: event.target.avatarBg }}
          >
            {event.target.avatarUrl ? (
              <img
                src={event.target.avatarUrl}
                alt={event.target.name}
                className="h-full w-full object-cover"
              />
            ) : (
              event.target.avatarEmoji
            )}
          </div>
          <div>
            <div className="text-sm font-black">📦 {event.target.name} · 潮玩快递补货仓</div>
            <div className="text-[11px] text-amber-200">
              戳开快递纸箱，凑齐 3 个相同徽章带走补货大奖！
            </div>
          </div>
        </div>
        <span className="rounded-full bg-amber-400/25 px-2.5 py-1 text-xs font-black text-amber-200">
          {event.multiplierSnapshot}x
        </span>
      </div>

      {/* Match-3 Progress Bar */}
      <div className="grid grid-cols-3 gap-2">
        {SOCIAL_EVENTS_BALANCE.warehouseSweep.tiers.map((tier) => {
          const cnt = badgeCounts[tier.id];
          const isWin = winnerId === tier.id;
          return (
            <div
              key={tier.id}
              className={`rounded-2xl border px-2 py-1.5 text-center transition ${
                isWin
                  ? 'border-amber-300 bg-amber-400/30 shadow-lg'
                  : 'border-white/15 bg-white/10'
              }`}
            >
              <div className="text-xs font-black">
                {tier.emoji} {tier.label}
              </div>
              <div className="mt-1 flex justify-center gap-1">
                {[0, 1, 2].map((dot) => (
                  <span
                    key={dot}
                    className={`h-2 w-2 rounded-full ${
                      dot < cnt ? 'bg-amber-300' : 'bg-white/20'
                    }`}
                  />
                ))}
              </div>
              <div className="mt-0.5 text-[10px] text-purple-200">
                +{Math.round(tier.coinBase * eraScale * event.multiplierSnapshot).toLocaleString()}金
                {tier.bonusTokens > 0 ? ` +${tier.bonusTokens}币` : ''}
              </div>
            </div>
          );
        })}
      </div>

      {/* 12 Stacked Express Cardboard Parcels (3x4 Grid) */}
      <div className="grid grid-cols-4 gap-2">
        {Array.from({ length: SOCIAL_EVENTS_BALANCE.warehouseSweep.parcelCount }).map((_, idx) => {
          const revealed = openedMap[idx];
          const tierMeta = revealed
            ? SOCIAL_EVENTS_BALANCE.warehouseSweep.tiers.find((t) => t.id === revealed)
            : null;
          return (
            <button
              key={idx}
              type="button"
              disabled={Boolean(revealed) || Boolean(winnerId)}
              onClick={() => handlePokeParcel(idx)}
              className={`flex h-16 flex-col items-center justify-center rounded-2xl border-2 transition ${
                revealed
                  ? 'border-amber-300/80 bg-white/90 text-[#2F243A]'
                  : 'border-amber-200/40 bg-gradient-to-br from-[#D4A373] to-[#B07D52] text-amber-50 shadow-inner hover:scale-[1.04] active:scale-95'
              }`}
            >
              {tierMeta ? (
                <>
                  <span className="text-xl leading-none">{tierMeta.emoji}</span>
                  <span className="mt-0.5 text-[9px] font-black">{tierMeta.label}</span>
                </>
              ) : (
                <>
                  <Package className="h-5 w-5 text-amber-100" />
                  <span className="mt-0.5 text-[9px] font-extrabold">快递箱#{idx + 1}</span>
                </>
              )}
            </button>
          );
        })}
      </div>

      {/* Compliant Mirror Pool Notice */}
      <div className="flex items-center justify-center gap-1 text-[10px] text-emerald-200/90">
        <Shield className="h-3 w-3" />
        <span>奖励源自系统补货仓镜像奖池，绝不扣除好友真实库存</span>
      </div>

      {winnerTier && (
        <div className="animate-popIn space-y-2.5 rounded-2xl bg-gradient-to-r from-amber-400/25 via-pink-500/25 to-violet-500/25 p-3 text-center ring-1 ring-amber-300/60">
          <div className="flex items-center justify-center gap-1.5 text-sm font-black text-amber-200">
            <Sparkles className="h-4 w-4" />
            凑齐 3× {winnerTier.label}！大扫货大丰收！
          </div>
          <div className="text-lg font-black text-white">
            +{winnerCoins.toLocaleString()} 建设金
            {winnerTier.bonusTokens > 0 && (
              <span className="ml-2 rounded-full bg-amber-300 px-2.5 py-0.5 text-xs font-black text-amber-950">
                彩蛋 +{winnerTier.bonusTokens} 兑换币
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              soundSynth.playUiTap();
              closeSocialEvent();
              pushToast(
                `📦 补货仓大扫货入账 +${winnerCoins.toLocaleString()} 建设金${
                  winnerTier.bonusTokens > 0 ? ` & +${winnerTier.bonusTokens} 兑换币` : ''
                }`,
                'gold',
              );
            }}
            className="w-full rounded-2xl bg-gradient-to-r from-amber-400 to-pink-500 py-2.5 text-sm font-black text-white shadow-pop active:scale-95"
          >
            满载而归，返回推台！
          </button>
        </div>
      )}
    </div>
  );
};

export const SocialEventsOverlay: React.FC = () => {
  const activeSocialEvent = useGameStore((s) => s.activeSocialEvent);
  if (!activeSocialEvent) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#1A102B]/82 p-3 backdrop-blur-lg">
      {activeSocialEvent.type === 'graffiti' ? (
        <GraffitiPrankView event={activeSocialEvent} />
      ) : (
        <WarehouseSweepView event={activeSocialEvent} />
      )}
    </div>
  );
};
