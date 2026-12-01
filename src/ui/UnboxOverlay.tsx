import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Grid2x2,
  Hand,
  Scissors,
  Sparkles,
  X,
} from 'lucide-react';
import {
  getMaterialLabel,
  getShakeClue,
  getToyById,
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
  const inventory = useGameStore((s) => s.inventory);

  const rollBlindBox = useGameStore((s) => s.rollBlindBox);
  const commitUnboxedToy = useGameStore((s) => s.commitUnboxedToy);
  const closeUnbox = useGameStore((s) => s.closeUnbox);
  const openNextPendingBox = useGameStore((s) => s.openNextPendingBox);
  const setActiveModal = useGameStore((s) => s.setActiveModal);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const shakeImpulseRef = useRef({ vx: 0, vy: 0, rot: 0 });
  const dragOrbitRef = useRef({ active: false, lastX: 0, targetYaw: 0 });
  const phaseRef = useRef<UnboxPhase>('shake');
  const revealPopRef = useRef(0);

  const [phase, setPhase] = useState<UnboxPhase>('shake');
  const [shakeCount, setShakeCount] = useState(0);
  const [tearProgress, setTearProgress] = useState(0);
  const [commitResult, setCommitResult] = useState<{
    isNew: boolean;
    newMilestones: string[];
  } | null>(null);

  const rolledToy: ToyConfig | null = useMemo(() => {
    if (!activeUnbox) return null;
    const result = rollBlindBox({
      forceToyId: activeUnbox.preRolledToyId,
      guaranteedMinRarity: activeUnbox.guaranteedMinRarity,
    });
    return getToyById(result.toyId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeUnbox?.uid]);

  useEffect(() => {
    setPhase('shake');
    phaseRef.current = 'shake';
    setShakeCount(0);
    setTearProgress(0);
    setCommitResult(null);
    revealPopRef.current = 0;
  }, [activeUnbox?.uid]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // Dedicated 3D Studio Unbox Stage (Preserved from V1)
  useEffect(() => {
    if (!activeUnbox || !rolledToy || !stageRef.current) return;
    const container = stageRef.current;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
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

    scene.add(new THREE.HemisphereLight('#FFFDF8', '#D8B4FE', 1.0));
    const key = new THREE.DirectionalLight('#FFFFFF', 1.65);
    key.position.set(2.8, 5.2, 4.2);
    scene.add(key);
    const rim = new THREE.DirectionalLight(rolledToy.accentColor, 1.1);
    rim.position.set(-3.2, 2.5, -3.0);
    scene.add(rim);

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

    const boxMesh = createBlindBoxMesh(activeUnbox.type);
    boxMesh.scale.setScalar(1.38);
    boxMesh.position.set(0, 0.62, 0);
    scene.add(boxMesh);

    const toyMesh = createToyMesh(rolledToy, { scale: 1.48, castShadow: false });
    toyMesh.position.set(0, 0.02, 0);
    toyMesh.visible = false;
    scene.add(toyMesh);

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
  const ownedCount = Object.keys(inventory).length;
  const shakeAcousticMass =
    rolledToy.shakeWeightClass === 'ultra' || rolledToy.shakeWeightClass === 'heavy'
      ? 1.8
      : rolledToy.shakeWeightClass === 'medium' || rolledToy.shakeWeightClass === 'solid'
        ? 1.25
        : 0.95;

  const triggerShake = () => {
    soundSynth.unlock();
    soundSynth.playBoxShake(shakeAcousticMass, rolledToy.rarity);
    platformAdapter.haptic(clue.tier === 'heavy' ? 'heavy' : 'light');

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

  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-between bg-gradient-to-b from-[#1E1533]/90 via-[#2E1E4A]/92 to-[#1A132B]/96 p-4 text-white backdrop-blur-xl">
      {/* Header */}
      <div className="flex w-full max-w-lg items-center justify-between">
        <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-extrabold tracking-wide text-pink-200">
          {activeUnbox.type === 'ssr_bonus'
            ? '👑 里程碑限定礼盒 · 高概率 SR+'
            : '🎁 星糖漫游 Series 01 · 实体潮玩盲盒'}
        </span>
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

      {/* 3D Close-Up Stage */}
      <div
        ref={stageRef}
        onPointerDown={(e) => {
          dragOrbitRef.current.active = true;
          dragOrbitRef.current.lastX = e.clientX;
          if (phase === 'shake') triggerShake();
        }}
        onPointerMove={(e) => {
          if (!dragOrbitRef.current.active) return;
          const dx = e.clientX - dragOrbitRef.current.lastX;
          dragOrbitRef.current.lastX = e.clientX;
          dragOrbitRef.current.targetYaw += dx * 0.014;
          if (phase === 'shake' && Math.abs(dx) > 14) triggerShake();
        }}
        onPointerUp={() => {
          dragOrbitRef.current.active = false;
        }}
        onPointerLeave={() => {
          dragOrbitRef.current.active = false;
        }}
        className="relative my-2 h-[44vh] w-full max-w-lg cursor-grab touch-none active:cursor-grabbing"
      >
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

      {/* Bottom Controls */}
      <div className="w-full max-w-lg space-y-3 pb-2">
        {phase === 'shake' && (
          <div className="glass-dark animate-popIn space-y-3 rounded-3xl p-4">
            <div className="flex items-center justify-between text-sm font-extrabold text-pink-100">
              <span>① 物理摇盒 · 听声辨重</span>
              <span className="text-[11px] font-semibold text-purple-200">
                晃一晃听听动静，再一划撕开！
              </span>
            </div>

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
                拖动盒子或点击「摇一摇」，通过物理声学手感预判盒内稀有材质！
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={triggerShake}
                className={`relative flex items-center justify-center gap-2 rounded-2xl bg-white/15 py-3 text-sm font-extrabold text-white transition hover:bg-white/25 active:scale-95 ${
                  shakeCount === 0 ? 'ring-2 ring-amber-300' : ''
                }`}
              >
                {shakeCount === 0 && (
                  <span className="absolute -top-6 animate-bounce text-xl">👇</span>
                )}
                <Hand className="h-4 w-4 text-amber-300" />
                摇一摇 ({shakeCount})
              </button>
              <button
                type="button"
                onClick={() => {
                  soundSynth.playUiTap();
                  setPhase('tear');
                }}
                className={`relative flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#FF5D8F] to-[#FF9F68] py-3 text-sm font-black text-white shadow-pop transition active:scale-95 ${
                  shakeCount > 0 ? 'ring-2 ring-white' : ''
                }`}
              >
                {shakeCount > 0 && (
                  <span className="absolute -top-6 animate-bounce text-xl">👇</span>
                )}
                <Scissors className="h-4 w-4" />
                去撕袋开盒
              </button>
            </div>
          </div>
        )}

        {phase === 'tear' && (
          <div className="glass-dark animate-popIn space-y-3 rounded-3xl p-4">
            <div className="flex items-center justify-between">
              <div className="text-sm font-extrabold text-pink-100">② 一划撕袋 · 揭晓公仔</div>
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
                  if (val > tearProgress + 12) soundSynth.playUiTap();
                  setTearProgress(val);
                  if (val >= 92) completeTear();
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
                      NEW! 入驻娃柜
                    </span>
                  ) : (
                    <span className="rounded-full bg-amber-300 px-2 py-0.5 text-[11px] font-black text-amber-950">
                      重复 +1（可换娃/改娃）
                    </span>
                  )}
                </div>
                <p className="text-xs text-purple-200">
                  {rolledToy.enName} · 典藏净重 {rolledToy.displayGrams}g · 图鉴进度 {ownedCount}/14
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-white/10 p-2.5 text-xs text-white/85">
              ✨ 纯美学典藏手办（零局内数值污染）：已陈列至 3D 亚克力透明娃柜，重复款支持 1:1 换娃或改娃材质进阶！
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  soundSynth.playUiTap();
                  closeUnbox();
                  setActiveModal('showcase');
                }}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-white/15 py-2.5 text-xs font-black text-white hover:bg-white/25 active:scale-95"
              >
                <Grid2x2 className="h-4 w-4 text-pink-300" />
                去 3D 娃柜赏娃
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
                className="flex-1 rounded-2xl bg-gradient-to-r from-[#FF5D8F] to-[#B5179E] py-2.5 text-xs font-black text-white shadow-pop active:scale-95"
              >
                {pendingBoxes.length > 0 ? `拆下一盒 (${pendingBoxes.length})` : '收进娃柜，继续推台'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
