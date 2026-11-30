import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  CheckCircle2,
  Eye,
  Hand,
  Scissors,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import {
  getMaterialLabel,
  getShakeClue,
  getToyById,
  STAR_UP_COSTS,
  type ToyConfig,
} from '../data/series01';
import { createStudioEnvMap } from '../engine/StudioScene';
import { updateMaterialUniforms } from '../engine/MaterialLibrary';
import { createBlindBoxMesh, createToyMesh } from '../engine/ToyMeshFactory';
import { soundSynth } from '../audio/SoundSynth';
import { platformAdapter } from '../social/PlatformAdapter';
import { useGameStore } from '../store/useGameStore';

type UnboxPhase = 'shake' | 'tear' | 'reveal';

export const UnboxOverlay: React.FC = () => {
  const activeUnbox = useGameStore((s) => s.activeUnbox);
  const pendingBoxes = useGameStore((s) => s.pendingBoxes);
  const xrayCards = useGameStore((s) => s.xrayCards);
  const inventory = useGameStore((s) => s.inventory);
  const equippedToyId = useGameStore((s) => s.equippedToyId);

  const rollBlindBox = useGameStore((s) => s.rollBlindBox);
  const commitUnboxedToy = useGameStore((s) => s.commitUnboxedToy);
  const closeUnbox = useGameStore((s) => s.closeUnbox);
  const openNextPendingBox = useGameStore((s) => s.openNextPendingBox);
  const consumeXrayCard = useGameStore((s) => s.consumeXrayCard);
  const equipToy = useGameStore((s) => s.equipToy);
  const starUpToy = useGameStore((s) => s.starUpToy);
  const pushToast = useGameStore((s) => s.pushToast);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const boxGroupRef = useRef<THREE.Group | null>(null);
  const toyGroupRef = useRef<THREE.Group | null>(null);
  const shakeImpulseRef = useRef({ vx: 0, vy: 0, rot: 0 });
  const dragOrbitRef = useRef({ active: false, lastX: 0, targetYaw: 0 });
  const phaseRef = useRef<UnboxPhase>('shake');
  const revealPopRef = useRef(0);

  const [phase, setPhase] = useState<UnboxPhase>('shake');
  const [shakeCount, setShakeCount] = useState(0);
  const [xrayRevealed, setXrayRevealed] = useState(false);
  const [tearProgress, setTearProgress] = useState(0);
  const [commitResult, setCommitResult] = useState<{
    isNew: boolean;
    overflowCoins: number;
    newLevel: number;
  } | null>(null);

  // Deterministically roll the hidden toy once per activeUnbox.uid
  const rolledToy: ToyConfig | null = useMemo(() => {
    if (!activeUnbox) return null;
    const result = rollBlindBox({
      forceToyId: activeUnbox.preRolledToyId,
      luckBoost: activeUnbox.luckBoost,
    });
    return getToyById(result.toyId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeUnbox?.uid]);

  useEffect(() => {
    setPhase('shake');
    phaseRef.current = 'shake';
    setShakeCount(0);
    setXrayRevealed(false);
    setTearProgress(0);
    setCommitResult(null);
    revealPopRef.current = 0;
  }, [activeUnbox?.uid]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // Dedicated 3D Studio Unbox Stage
  useEffect(() => {
    if (!activeUnbox || !rolledToy || !stageRef.current) return;
    const container = stageRef.current;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setSize(container.clientWidth, container.clientHeight, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const envMap = createStudioEnvMap(
      renderer,
      rolledToy.rarity === 'UR' ? 'starlight' : rolledToy.rarity === 'SSR' ? 'cyber' : 'cream',
    );
    scene.environment = envMap;

    const camera = new THREE.PerspectiveCamera(
      38,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      40,
    );
    camera.position.set(0, 1.35, 3.85);
    camera.lookAt(0, 0.52, 0);

    // Studio Spotlight Rig
    scene.add(new THREE.HemisphereLight('#FFFDF8', '#D8B4FE', 1.0));
    const key = new THREE.DirectionalLight('#FFFFFF', 1.7);
    key.position.set(2.8, 5.2, 4.2);
    scene.add(key);

    const rim = new THREE.DirectionalLight(rolledToy.accentColor, 1.1);
    rim.position.set(-3.2, 2.5, -3.0);
    scene.add(rim);

    // Illuminated Acrylic Turntable Pedestal
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.08, 0.18, 36),
      new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        roughness: 0.16,
        metalness: 0.15,
        transparent: true,
        opacity: 0.85,
      }),
    );
    pedestal.position.y = -0.1;
    scene.add(pedestal);

    const ledRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.96, 0.032, 12, 40),
      new THREE.MeshStandardMaterial({
        color: rolledToy.accentColor,
        emissive: rolledToy.accentColor,
        emissiveIntensity: 0.9,
      }),
    );
    ledRing.rotation.x = Math.PI / 2;
    ledRing.position.y = -0.02;
    scene.add(ledRing);

    // Sealed 3D Blind Box
    const boxMesh = createBlindBoxMesh(activeUnbox.type);
    boxMesh.scale.setScalar(1.38);
    boxMesh.position.set(0, 0.62, 0);
    scene.add(boxMesh);
    boxGroupRef.current = boxMesh;

    // Hidden Revealed 3D Toy (starts invisible until tear completes)
    const toyMesh = createToyMesh(rolledToy, { scale: 1.48, castShadow: false });
    toyMesh.position.set(0, 0.02, 0);
    toyMesh.visible = false;
    scene.add(toyMesh);
    toyGroupRef.current = toyMesh;

    let raf = 0;
    const startMs = performance.now();

    const animate = (nowMs: number) => {
      raf = requestAnimationFrame(animate);
      const t = (nowMs - startMs) / 1000;
      updateMaterialUniforms(t);

      const imp = shakeImpulseRef.current;
      imp.vx *= 0.86;
      imp.vy *= 0.86;
      imp.rot *= 0.86;

      if (phaseRef.current !== 'reveal') {
        boxMesh.visible = true;
        toyMesh.visible = false;
        boxMesh.position.x = Math.sin(t * 32) * imp.vx;
        boxMesh.position.y = 0.62 + Math.sin(t * 2.4) * 0.04 + Math.cos(t * 28) * imp.vy;
        boxMesh.rotation.z = Math.sin(t * 30) * imp.rot;
        boxMesh.rotation.y = Math.sin(t * 0.9) * 0.25 + dragOrbitRef.current.targetYaw;
      } else {
        boxMesh.visible = false;
        toyMesh.visible = true;
        revealPopRef.current = Math.min(1, revealPopRef.current + 0.045);
        const p = revealPopRef.current;
        const spring = 1 + Math.sin(p * Math.PI * 1.4) * 0.24 * (1 - p);
        toyMesh.scale.setScalar(1.48 * Math.min(1.25, p * 1.15) * spring);
        toyMesh.position.y = 0.02 + Math.sin(t * 2.6) * 0.04;
        if (!dragOrbitRef.current.active) {
          dragOrbitRef.current.targetYaw += 0.011;
        }
        toyMesh.rotation.y = dragOrbitRef.current.targetYaw;
      }

      renderer.render(scene, camera);
    };

    raf = requestAnimationFrame(animate);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      envMap.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [activeUnbox, rolledToy]);

  if (!activeUnbox || !rolledToy) return null;

  const clue = getShakeClue(rolledToy);
  const currentEntry = inventory[rolledToy.id];
  const nextStarCost = currentEntry ? STAR_UP_COSTS[currentEntry.level] : undefined;
  const canStarUpNow = Boolean(
    currentEntry && nextStarCost && currentEntry.spares >= nextStarCost,
  );

  const triggerShake = () => {
    soundSynth.unlock();
    soundSynth.playBoxShake(rolledToy.mass, rolledToy.rarity);
    platformAdapter.haptic(clue.tier === 'heavy' ? 'heavy' : 'light');

    // Heavy SSR/UR vibrates tighter; light R jiggles wider
    const amp = clue.tier === 'heavy' ? 0.065 : clue.tier === 'medium' ? 0.13 : 0.21;
    shakeImpulseRef.current = { vx: amp, vy: amp * 0.65, rot: amp * 1.35 };
    setShakeCount((c) => c + 1);
  };

  const completeTear = () => {
    if (phase === 'reveal') return;
    setTearProgress(100);
    setPhase('reveal');
    soundSynth.playFoilTear();
    setTimeout(() => soundSynth.playBoxPop(), 160);
    setTimeout(() => soundSynth.playRarityFanfare(rolledToy.rarity), 260);
    platformAdapter.haptic('heavy');

    const res = commitUnboxedToy(rolledToy.id);
    setCommitResult(res);
  };

  const handleUseXray = () => {
    if (xrayRevealed) return;
    soundSynth.playUiTap();
    if (consumeXrayCard()) {
      setXrayRevealed(true);
      soundSynth.playCoinCollect();
    } else {
      pushToast('透视称重卡不足，可在主界面右侧用 15 涂装币兑换', 'pink');
    }
  };

  const handleStagePointerDown = (e: React.PointerEvent) => {
    dragOrbitRef.current.active = true;
    dragOrbitRef.current.lastX = e.clientX;
    if (phase === 'shake') {
      triggerShake();
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent) => {
    if (!dragOrbitRef.current.active) return;
    const dx = e.clientX - dragOrbitRef.current.lastX;
    dragOrbitRef.current.lastX = e.clientX;
    dragOrbitRef.current.targetYaw += dx * 0.014;
    if (phase === 'shake' && Math.abs(dx) > 14) {
      triggerShake();
    }
  };

  const handleStagePointerUp = () => {
    dragOrbitRef.current.active = false;
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-between bg-gradient-to-b from-[#1E1533]/90 via-[#2E1E4A]/92 to-[#1A132B]/96 p-4 text-white backdrop-blur-xl">
      {/* Header */}
      <div className="flex w-full max-w-lg items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-extrabold tracking-wide text-pink-200">
            {activeUnbox.type === 'golden'
              ? '🌟 黄金超级盒 · 欧气加成'
              : activeUnbox.type === 'ssr_bonus'
                ? '👑 端整盒团长隐藏奖励'
                : '🎁 星糖漫游 Series 01'}
          </span>
        </div>
        {phase === 'reveal' && (
          <button
            type="button"
            onClick={() => {
              soundSynth.playUiTap();
              closeUnbox();
            }}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
            aria-label="关闭拆盒"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* 3D Interactive Close-up Studio Canvas */}
      <div
        ref={stageRef}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerLeave={handleStagePointerUp}
        className="relative my-2 h-[44vh] w-full max-w-lg cursor-grab touch-none active:cursor-grabbing"
      >
        {/* Radial Spotlight Halo */}
        <div
          className="pointer-events-none absolute inset-0 rounded-full opacity-40 blur-3xl"
          style={{
            background:
              phase === 'reveal'
                ? `radial-gradient(circle, ${rolledToy.accentColor} 0%, transparent 68%)`
                : 'radial-gradient(circle, #FF9EBB 0%, transparent 68%)',
          }}
        />

        {phase === 'reveal' && (
          <div className="pointer-events-none absolute left-1/2 top-2 -translate-x-1/2 animate-popIn">
            <span
              className={`rarity-pill-${rolledToy.rarity} inline-flex items-center gap-1 rounded-full px-4 py-1 text-sm font-black shadow-lg`}
            >
              <Sparkles className="h-4 w-4" />
              {rolledToy.rarity} · {getMaterialLabel(rolledToy.materialTier)}
            </span>
          </div>
        )}
      </div>

      {/* Bottom Interactive Controls per Stage */}
      <div className="w-full max-w-lg space-y-3 pb-2">
        {phase === 'shake' && (
          <div className="glass-dark animate-popIn space-y-3 rounded-3xl p-4">
            <div className="flex items-center justify-between">
              <div className="text-sm font-extrabold text-pink-100">
                ① 物理摇盒 · 听声辨重
              </div>
              <button
                type="button"
                onClick={handleUseXray}
                disabled={xrayRevealed}
                className="flex items-center gap-1 rounded-full bg-violet-500/30 px-2.5 py-1 text-[11px] font-bold text-violet-200 ring-1 ring-violet-300/40 hover:bg-violet-500/45 disabled:opacity-60"
              >
                <Eye className="h-3.5 w-3.5" />
                {xrayRevealed ? '已透视' : `透视称重卡 (${xrayCards})`}
              </button>
            </div>

            {/* Tactile Shake Clue Box */}
            {shakeCount > 0 ? (
              <div
                className="rounded-2xl border p-3 transition-all"
                style={{
                  borderColor: `${clue.color}66`,
                  background: `${clue.color}20`,
                }}
              >
                <div className="text-sm font-black" style={{ color: clue.color }}>
                  「{clue.badge}」
                </div>
                <div className="mt-0.5 text-xs text-white/80">{clue.detail}</div>
              </div>
            ) : (
              <div className="rounded-2xl bg-white/10 p-3 text-xs text-white/75">
                拖动盒子或点击「摇一摇」，通过物理声学手感预判盒内稀有度！
              </div>
            )}

            {/* X-Ray Weight Card Result */}
            {xrayRevealed && (
              <div className="flex items-center justify-between rounded-2xl bg-cyan-400/15 px-3 py-2 text-xs text-cyan-100 ring-1 ring-cyan-300/40">
                <span>🔍 称重扫描：{rolledToy.mass.toFixed(2)} kg</span>
                <span>材质：{getMaterialLabel(rolledToy.materialTier)}</span>
                <span className="font-black text-amber-300">{rolledToy.rarity} 级</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={triggerShake}
                className="flex items-center justify-center gap-2 rounded-2xl bg-white/15 py-3 text-sm font-extrabold text-white transition hover:bg-white/25 active:scale-95"
              >
                <Hand className="h-4 w-4 text-amber-300" />
                摇一摇 ({shakeCount})
              </button>
              <button
                type="button"
                onClick={() => {
                  soundSynth.playUiTap();
                  setPhase('tear');
                }}
                className="flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#FF5D8F] to-[#FF9F68] py-3 text-sm font-black text-white shadow-pop transition active:scale-95"
              >
                <Scissors className="h-4 w-4" />
                去撕袋开盒
              </button>
            </div>
          </div>
        )}

        {phase === 'tear' && (
          <div className="glass-dark animate-popIn space-y-3 rounded-3xl p-4">
            <div className="flex items-center justify-between">
              <div className="text-sm font-extrabold text-pink-100">
                ② 一划撕袋 · 揭晓公仔
              </div>
              <button
                type="button"
                onClick={completeTear}
                className="text-xs font-bold text-pink-300 underline"
              >
                一键快撕
              </button>
            </div>

            <div className="relative rounded-2xl border-2 border-dashed border-pink-300/60 bg-white/10 p-3">
              <div className="mb-1.5 flex justify-between text-[11px] font-bold text-pink-200">
                <span>✂️ 向右滑动撕开防拆拉条</span>
                <span>{Math.round(tearProgress)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={tearProgress}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (val > tearProgress + 12) {
                    soundSynth.playUiTap();
                  }
                  setTearProgress(val);
                  if (val >= 92) {
                    completeTear();
                  }
                }}
                className="h-6 w-full cursor-pointer accent-[#FF5D8F]"
              />
            </div>
          </div>
        )}

        {phase === 'reveal' && (
          <div className="glass-dark animate-popIn space-y-3 rounded-3xl p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-black text-white">{rolledToy.name}</h2>
                  {commitResult?.isNew ? (
                    <span className="rounded-full bg-emerald-400 px-2 py-0.5 text-[11px] font-black text-emerald-950">
                      NEW!
                    </span>
                  ) : (
                    <span className="rounded-full bg-amber-300 px-2 py-0.5 text-[11px] font-black text-amber-950">
                      重复 +1
                    </span>
                  )}
                </div>
                <p className="text-xs text-purple-200">
                  {rolledToy.enName} · 质量 {rolledToy.mass.toFixed(2)} · 弹力 {rolledToy.restitution.toFixed(2)}
                </p>
              </div>
              <div className="flex items-center gap-0.5 text-amber-300">
                {Array.from({ length: currentEntry?.level ?? 1 }).map((_, i) => (
                  <Star key={i} className="h-4 w-4 fill-amber-300" />
                ))}
              </div>
            </div>

            {/* Star-Up Progress or Overflow Coins */}
            <div className="rounded-2xl bg-white/10 p-2.5 text-xs">
              <div className="flex items-center justify-between font-bold text-pink-100">
                <span>⚡ Lv.3 物理被动：{rolledToy.passiveTitle}</span>
                {commitResult && commitResult.overflowCoins > 0 ? (
                  <span className="text-amber-300">满星溢出 +{commitResult.overflowCoins} 涂装币</span>
                ) : nextStarCost ? (
                  <span className="text-purple-200">
                    升星碎片 {currentEntry?.spares ?? 0}/{nextStarCost}
                  </span>
                ) : (
                  <span className="text-amber-300">已满星 ★5</span>
                )}
              </div>
              <p className="mt-1 text-[11px] text-white/75">{rolledToy.passiveDesc}</p>
            </div>

            <div className="flex flex-wrap gap-2">
              {canStarUpNow && (
                <button
                  type="button"
                  onClick={() => {
                    const res = starUpToy(rolledToy.id);
                    if (res.success) {
                      soundSynth.playStarUp();
                      pushToast(
                        res.unlockedPassive
                          ? `⚡ ${rolledToy.name} 升至 Lv.3！解锁物理被动「${rolledToy.passiveTitle}」`
                          : `⭐ ${rolledToy.name} 升星至 Lv.${res.newLevel}！`,
                        'gold',
                      );
                    }
                  }}
                  className="flex-1 rounded-2xl bg-gradient-to-r from-amber-300 to-orange-400 py-2.5 text-xs font-black text-[#451A03] shadow transition active:scale-95"
                >
                  ⭐ 立即升星
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  equipToy(rolledToy.id);
                  soundSynth.playCoinCollect();
                  pushToast(`🚀 已设为出战公仔：${rolledToy.name}`, 'mint');
                }}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs font-black transition active:scale-95 ${
                  equippedToyId === rolledToy.id
                    ? 'bg-emerald-500/30 text-emerald-200 ring-1 ring-emerald-300/50'
                    : 'bg-white/15 text-white hover:bg-white/25'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                {equippedToyId === rolledToy.id ? '已出战' : '设为出战公仔'}
              </button>

              <button
                type="button"
                onClick={() => {
                  soundSynth.playUiTap();
                  closeUnbox();
                  if (pendingBoxes.length > 0) {
                    setTimeout(() => openNextPendingBox(), 60);
                  }
                }}
                className="flex-1 rounded-2xl bg-gradient-to-r from-[#FF5D8F] to-[#B5179E] py-2.5 text-xs font-black text-white shadow-pop transition active:scale-95"
              >
                {pendingBoxes.length > 0 ? `拆下一盒 (${pendingBoxes.length})` : '收进娃柜'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
