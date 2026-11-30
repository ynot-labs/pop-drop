import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Camera,
  Check,
  Lock,
  Repeat,
  Share2,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import {
  getMaterialLabel,
  getToyById,
  SERIES_01_TOYS,
  SHOWCASE_THEMES,
  STAR_UP_COSTS,
  type ShowcaseThemeId,
} from '../data/series01';
import { createStudioEnvMap } from '../engine/StudioScene';
import { updateMaterialUniforms } from '../engine/MaterialLibrary';
import { createToyMesh } from '../engine/ToyMeshFactory';
import { soundSynth } from '../audio/SoundSynth';
import { platformAdapter } from '../social/PlatformAdapter';
import {
  buildViralUrl,
  downloadDataUrl,
  generateShowcasePoster,
  type ShowcasePayload,
} from '../social/ViralManager';
import { useGameStore } from '../store/useGameStore';

interface ShowcaseModalProps {
  visitorShowcase?: ShowcasePayload | null;
  onClearVisitorShowcase?: () => void;
}

export const ShowcaseModal: React.FC<ShowcaseModalProps> = ({
  visitorShowcase,
  onClearVisitorShowcase,
}) => {
  const activeModal = useGameStore((s) => s.activeModal);
  const inventory = useGameStore((s) => s.inventory);
  const equippedToyId = useGameStore((s) => s.equippedToyId);
  const showcaseTheme = useGameStore((s) => s.showcaseTheme);
  const unlockedThemes = useGameStore((s) => s.unlockedThemes);
  const paintCoins = useGameStore((s) => s.paintCoins);

  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const equipToy = useGameStore((s) => s.equipToy);
  const starUpToy = useGameStore((s) => s.starUpToy);
  const unlockTheme = useGameStore((s) => s.unlockTheme);
  const selectTheme = useGameStore((s) => s.selectTheme);
  const claimShareBonus = useGameStore((s) => s.claimShareBonus);
  const pushToast = useGameStore((s) => s.pushToast);

  const isVisitor = Boolean(visitorShowcase);
  const isOpen = activeModal === 'showcase' || isVisitor;

  const [selectedToyId, setSelectedToyId] = useState<string>(equippedToyId);
  const [posterUrl, setPosterUrl] = useState<string | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const orbitRef = useRef({ dragging: false, lastX: 0, yaw: 0.25, pitch: 0.14 });

  const activeThemeId: ShowcaseThemeId = visitorShowcase?.theme ?? showcaseTheme;
  const activeTheme = SHOWCASE_THEMES[activeThemeId];

  const ownedIdSet = new Set<string>(
    visitorShowcase ? visitorShowcase.ownedIds : Object.keys(inventory),
  );
  const spareIds = visitorShowcase
    ? visitorShowcase.spareIds
    : Object.values(inventory)
        .filter((e) => e.spares > 0)
        .map((e) => e.toyId);

  // Build 3-Shelf Lit 3D Acrylic Display Cabinet
  useEffect(() => {
    if (!isOpen || !canvasHostRef.current) return;
    const container = canvasHostRef.current;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true, // Enables live 3D Showcase Poster snapshots
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setSize(container.clientWidth, container.clientHeight, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    const envMap = createStudioEnvMap(renderer, activeThemeId);
    scene.environment = envMap;

    const camera = new THREE.PerspectiveCamera(
      38,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      50,
    );
    camera.position.set(0, 1.9, 8.2);
    camera.lookAt(0, 1.75, 0);

    // Lighting themed by LED selection
    scene.add(new THREE.HemisphereLight('#FFFFFF', activeTheme.accentLed, activeTheme.ambientIntensity));
    const key = new THREE.DirectionalLight(activeTheme.keyColor, 1.45);
    key.position.set(4, 7, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight(activeTheme.ledColor, 0.9);
    rim.position.set(-4, 3, -5);
    scene.add(rim);

    // Root cabinet group (rotates smoothly with drag-to-orbit)
    const cabinet = new THREE.Group();
    scene.add(cabinet);

    const acrylicMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.08,
      metalness: 0.06,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    const ledMat = new THREE.MeshStandardMaterial({
      color: activeTheme.ledColor,
      emissive: activeTheme.ledColor,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const shelfMat = new THREE.MeshStandardMaterial({
      color: activeThemeId === 'cream' ? '#FFFDF9' : '#261C3C',
      roughness: 0.16,
      metalness: 0.1,
      transparent: true,
      opacity: 0.86,
    });

    // Outer Acrylic Display Box Frame (Width 5.4, Height 4.1, Depth 1.7)
    const cabW = 5.4;
    const cabH = 4.05;
    const cabD = 1.65;

    const backPanel = new THREE.Mesh(new THREE.BoxGeometry(cabW, cabH, 0.08), shelfMat);
    backPanel.position.set(0, cabH / 2, -cabD / 2);
    cabinet.add(backPanel);

    const glassBox = new THREE.Mesh(new THREE.BoxGeometry(cabW, cabH, cabD), acrylicMat);
    glassBox.position.set(0, cabH / 2, 0);
    cabinet.add(glassBox);

    // Vertical neon corner LED pillars
    [-1, 1].forEach((sx) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, cabH - 0.12, 0.06), ledMat);
      strip.position.set(sx * (cabW / 2 - 0.06), cabH / 2, cabD / 2 - 0.06);
      cabinet.add(strip);
    });

    // 3 Lit Shelves: Top (UR + SSR + SR = 5), Mid (R 1-5 = 5), Bottom (R 6-9 = 4)
    const shelfRows = [
      { y: 2.75, toys: SERIES_01_TOYS.slice(9, 14) }, // S01-10..S01-14 (SR/SSR/UR top shelf!)
      { y: 1.42, toys: SERIES_01_TOYS.slice(0, 5) }, // S01-01..S01-05
      { y: 0.1, toys: SERIES_01_TOYS.slice(5, 9) }, // S01-06..S01-09
    ];

    const toyMeshes: THREE.Object3D[] = [];

    shelfRows.forEach((row) => {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(cabW - 0.12, 0.08, cabD - 0.12), shelfMat);
      plank.position.set(0, row.y - 0.04, 0);
      cabinet.add(plank);

      const ledUnder = new THREE.Mesh(new THREE.BoxGeometry(cabW - 0.24, 0.035, 0.05), ledMat);
      ledUnder.position.set(0, row.y - 0.08, cabD / 2 - 0.1);
      cabinet.add(ledUnder);

      const n = row.toys.length;
      row.toys.forEach((toy, idx) => {
        const x = (idx - (n - 1) / 2) * 1.02;
        const isOwned = ownedIdSet.has(toy.id);
        const mesh = createToyMesh(toy, {
          silhouette: !isOwned,
          scale: 0.86,
          castShadow: false,
        });
        mesh.position.set(x, row.y, 0.05);
        cabinet.add(mesh);
        toyMeshes.push(mesh);
      });
    });

    // Top Roof LED cornice
    const roof = new THREE.Mesh(new THREE.BoxGeometry(cabW + 0.08, 0.12, cabD + 0.08), shelfMat);
    roof.position.set(0, cabH + 0.04, 0);
    cabinet.add(roof);

    let raf = 0;
    const startMs = performance.now();

    const loop = (nowMs: number) => {
      raf = requestAnimationFrame(loop);
      const t = (nowMs - startMs) / 1000;
      updateMaterialUniforms(t);

      if (!orbitRef.current.dragging) {
        orbitRef.current.yaw += 0.0035;
      }
      cabinet.rotation.y = orbitRef.current.yaw;
      cabinet.rotation.x = orbitRef.current.pitch;

      toyMeshes.forEach((m, i) => {
        m.rotation.y = Math.sin(t * 0.9 + i * 0.6) * 0.22;
      });

      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(loop);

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
      rendererRef.current = null;
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, activeThemeId, Object.keys(inventory).length, visitorShowcase?.host]);

  if (!isOpen) return null;

  const selectedToy = getToyById(selectedToyId);
  const selectedEntry = inventory[selectedToyId];
  const isSelectedOwned = ownedIdSet.has(selectedToyId);
  const nextCost = selectedEntry ? STAR_UP_COSTS[selectedEntry.level] : undefined;

  const handleClose = () => {
    soundSynth.playUiTap();
    setPosterUrl(null);
    if (isVisitor) {
      onClearVisitorShowcase?.();
    } else {
      setActiveModal('none');
    }
  };

  const handleExportPoster = async () => {
    soundSynth.playUiTap();
    const snapshot = rendererRef.current?.domElement.toDataURL('image/png');
    const url = await generateShowcasePoster(
      Array.from(ownedIdSet),
      spareIds,
      activeThemeId,
      snapshot,
    );
    setPosterUrl(url);
    downloadDataUrl(url, `popdrop-showcase-${ownedIdSet.size}of14.png`);
    if (claimShareBonus()) {
      pushToast('📸 娃柜晒图已导出！首次分享奖励 +10 投放币', 'gold');
    } else {
      pushToast('📸 3D 娃柜晒图/换娃海报已保存！', 'mint');
    }
  };

  const handleCopySwapLink = async () => {
    soundSynth.playUiTap();
    const link = buildViralUrl('showcase', {
      host: '我',
      theme: activeThemeId,
      ownedIds: Array.from(ownedIdSet),
      spareIds,
    } satisfies ShowcasePayload);
    await platformAdapter.share({
      title: `我的星糖娃柜：${ownedIdSet.size}/14`,
      text: '来看看我的 3D 亚克力娃柜，多余款可 1:1 互换！',
      url: link,
    });
    if (claimShareBonus()) {
      pushToast('🔗 换娃链接已复制！今日分享奖励 +10 投放币', 'gold');
    } else {
      pushToast('🔗 3D 娃柜晒图 & 换娃链接已复制！', 'mint');
    }
  };

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col justify-between p-3 sm:p-5"
      style={{
        background: `linear-gradient(180deg, ${activeTheme.bgTop} 0%, ${activeTheme.bgBottom} 100%)`,
      }}
    >
      {/* Top Bar */}
      <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-2">
        <div>
          <h2
            className={`text-lg font-black ${
              activeThemeId === 'cream' ? 'text-[#2F243A]' : 'text-white'
            }`}
          >
            {isVisitor
              ? `✨ ${visitorShowcase?.host} 的 3D 亚克力娃柜`
              : `✨ 我的 3D 透明娃柜 (${ownedIdSet.size}/14)`}
          </h2>
          <p
            className={`text-[11px] font-semibold ${
              activeThemeId === 'cream' ? 'text-[#7C6599]' : 'text-purple-200'
            }`}
          >
            左右拖动 360° 观赏 · 涂装币：{paintCoins}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {!isVisitor && (
            <>
              <button
                type="button"
                onClick={handleExportPoster}
                className="flex items-center gap-1 rounded-full bg-gradient-to-r from-[#FF5D8F] to-[#FF9F68] px-3 py-1.5 text-xs font-black text-white shadow transition active:scale-95"
              >
                <Camera className="h-3.5 w-3.5" />
                晒图海报
              </button>
              <button
                type="button"
                onClick={handleCopySwapLink}
                className="glass-panel flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-extrabold text-[#2F243A] shadow transition active:scale-95"
              >
                <Share2 className="h-3.5 w-3.5 text-[#7C3AED]" />
                换娃链接
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handleClose}
            className="glass-panel flex h-9 w-9 items-center justify-center rounded-full text-[#2F243A]"
            aria-label="关闭娃柜"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* LED Theme Switcher */}
      {!isVisitor && (
        <div className="mx-auto mt-2 flex w-full max-w-3xl items-center justify-center gap-2">
          {(Object.keys(SHOWCASE_THEMES) as ShowcaseThemeId[]).map((tId) => {
            const theme = SHOWCASE_THEMES[tId];
            const unlocked = unlockedThemes.includes(tId);
            const active = activeThemeId === tId;
            return (
              <button
                key={tId}
                type="button"
                onClick={() => {
                  soundSynth.playUiTap();
                  if (unlocked) {
                    selectTheme(tId);
                  } else if (unlockTheme(tId)) {
                    soundSynth.playStarUp();
                    pushToast(`💡 已解锁「${theme.name}」娃柜 LED 灯光！`, 'gold');
                  } else {
                    pushToast(`需要 ${theme.cost} 涂装币解锁「${theme.name}」`, 'pink');
                  }
                }}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold transition active:scale-95 ${
                  active
                    ? 'bg-[#FF5D8F] text-white shadow'
                    : 'glass-panel text-[#2F243A] hover:bg-white/90'
                }`}
              >
                <Sparkles className="h-3 w-3" />
                {theme.name}
                {!unlocked && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] opacity-80">
                    <Lock className="h-2.5 w-2.5" />
                    {theme.cost}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* 3D Interactive Display Cabinet Stage */}
      <div
        ref={canvasHostRef}
        onPointerDown={(e) => {
          orbitRef.current.dragging = true;
          orbitRef.current.lastX = e.clientX;
        }}
        onPointerMove={(e) => {
          if (!orbitRef.current.dragging) return;
          const dx = e.clientX - orbitRef.current.lastX;
          orbitRef.current.lastX = e.clientX;
          orbitRef.current.yaw += dx * 0.01;
        }}
        onPointerUp={() => {
          orbitRef.current.dragging = false;
        }}
        onPointerLeave={() => {
          orbitRef.current.dragging = false;
        }}
        className="relative mx-auto my-1 min-h-0 w-full max-w-3xl flex-1 cursor-grab touch-none active:cursor-grabbing"
      />

      {/* Bottom Roster & Selected Toy Detail Card */}
      <div className="glass-panel mx-auto w-full max-w-3xl space-y-2.5 rounded-3xl p-3 text-[#2F243A]">
        {/* 14-slot horizontal scrollable strip */}
        <div className="nice-scroll flex gap-1.5 overflow-x-auto pb-1">
          {SERIES_01_TOYS.map((toy) => {
            const owned = ownedIdSet.has(toy.id);
            const selected = selectedToyId === toy.id;
            const entry = inventory[toy.id];
            return (
              <button
                key={toy.id}
                type="button"
                onClick={() => {
                  soundSynth.playUiTap();
                  setSelectedToyId(toy.id);
                }}
                className={`relative flex shrink-0 flex-col items-center rounded-2xl border-2 px-2 py-1.5 transition ${
                  selected
                    ? 'border-[#FF5D8F] bg-white shadow-sm'
                    : 'border-transparent bg-white/55 hover:bg-white/80'
                }`}
              >
                <div
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-black shadow-inner"
                  style={{
                    background: owned
                      ? `linear-gradient(135deg, ${toy.baseColor}, ${toy.accentColor})`
                      : '#E2DAE9',
                    color: owned ? '#2F243A' : '#8A7B9E',
                  }}
                >
                  {owned ? toy.rarity : '?'}
                </div>
                <span className="mt-0.5 max-w-[56px] truncate text-[10px] font-bold">
                  {owned ? toy.name.slice(0, 4) : '未收集'}
                </span>
                {entry && entry.level >= 3 && (
                  <span className="absolute -right-0.5 -top-0.5 rounded-full bg-amber-400 px-1 text-[8px] font-black text-amber-950">
                    ⚡
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Selected Toy Inspector */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/75 p-2.5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`rarity-pill-${selectedToy.rarity} rounded-full px-2 py-0.5 text-[10px] font-black`}>
                {selectedToy.rarity}
              </span>
              <span className="text-sm font-black">{selectedToy.name}</span>
              <span className="text-[11px] font-semibold text-[#7C6599]">
                {getMaterialLabel(selectedToy.materialTier)}
              </span>
              {selectedEntry && (
                <span className="inline-flex items-center gap-0.5 text-amber-500">
                  {Array.from({ length: selectedEntry.level }).map((_, i) => (
                    <Star key={i} className="h-3 w-3 fill-amber-400" />
                  ))}
                </span>
              )}
            </div>
            <div className="mt-0.5 text-[11px] text-[#5B4573]">
              质量 {selectedToy.mass.toFixed(2)} · 弹力 {selectedToy.restitution.toFixed(2)} ·{' '}
              <span className="font-bold text-[#7C3AED]">
                Lv.3 被动「{selectedToy.passiveTitle}」
              </span>
              ：{selectedToy.passiveDesc}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {isVisitor ? (
              spareIds.includes(selectedToy.id) && (
                <button
                  type="button"
                  onClick={() => {
                    soundSynth.playStarUp();
                    pushToast(`🤝 已向 ${visitorShowcase?.host} 发起「${selectedToy.name}」1:1 换娃请求！`, 'mint');
                  }}
                  className="flex items-center gap-1 rounded-xl bg-gradient-to-r from-[#FF5D8F] to-[#7C3AED] px-3 py-2 text-xs font-black text-white shadow"
                >
                  <Repeat className="h-3.5 w-3.5" />
                  1:1 换娃
                </button>
              )
            ) : isSelectedOwned ? (
              <>
                {nextCost && selectedEntry && (
                  <button
                    type="button"
                    disabled={selectedEntry.spares < nextCost}
                    onClick={() => {
                      const res = starUpToy(selectedToy.id);
                      if (res.success) {
                        soundSynth.playStarUp();
                        pushToast(
                          res.unlockedPassive
                            ? `⚡ ${selectedToy.name} 升至 Lv.3！解锁物理被动！`
                            : `⭐ ${selectedToy.name} 升星至 Lv.${res.newLevel}！`,
                          'gold',
                        );
                      }
                    }}
                    className="rounded-xl bg-amber-300 px-3 py-2 text-xs font-black text-amber-950 transition hover:bg-amber-400 disabled:opacity-45"
                  >
                    升星 ({selectedEntry.spares}/{nextCost})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    equipToy(selectedToy.id);
                    soundSynth.playCoinCollect();
                    pushToast(`🚀 已装备出战：${selectedToy.name}`, 'mint');
                  }}
                  className={`flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-black transition active:scale-95 ${
                    equippedToyId === selectedToy.id
                      ? 'bg-emerald-500 text-white'
                      : 'bg-[#2F243A] text-white'
                  }`}
                >
                  {equippedToyId === selectedToy.id && <Check className="h-3.5 w-3.5" />}
                  {equippedToyId === selectedToy.id ? '出战中' : '设为出战'}
                </button>
              </>
            ) : (
              <span className="rounded-xl bg-[#EFE7F5] px-3 py-2 text-xs font-bold text-[#8A7B9E]">
                待推盒解锁
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Generated Poster Quick Preview Modal */}
      {posterUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setPosterUrl(null)}
        >
          <div
            className="glass-panel flex max-h-[88vh] max-w-xs flex-col items-center gap-2 rounded-3xl p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <img src={posterUrl} alt="3D 娃柜晒图海报" className="max-h-[68vh] rounded-2xl shadow-lg" />
            <div className="flex w-full gap-2">
              <button
                type="button"
                onClick={() => downloadDataUrl(posterUrl, `popdrop-showcase-${ownedIdSet.size}of14.png`)}
                className="flex-1 rounded-xl bg-[#FF5D8F] py-2 text-xs font-black text-white"
              >
                再次保存图片
              </button>
              <button
                type="button"
                onClick={() => setPosterUrl(null)}
                className="rounded-xl bg-gray-200 px-4 py-2 text-xs font-bold text-gray-700"
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
