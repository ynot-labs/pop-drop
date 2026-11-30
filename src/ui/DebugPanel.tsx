import React, { useState } from 'react';
import { Bug, ChevronDown, ChevronUp, RotateCcw, Sparkles, Zap } from 'lucide-react';
import { SERIES_01_TOYS, type Rarity } from '../data/series01';
import { useGameStore } from '../store/useGameStore';

interface DebugPanelProps {
  onSpawnBoxShower: (count: number, golden?: boolean) => void;
  onResetBoard: () => void;
  onTriggerRaid: () => void;
}

export const DebugPanel: React.FC<DebugPanelProps> = ({
  onSpawnBoxShower,
  onResetBoard,
  onTriggerRaid,
}) => {
  const isDebugEnabled =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('debug') === '1';

  const [collapsed, setCollapsed] = useState(false);

  const physicsTuning = useGameStore((s) => s.physicsTuning);
  const pitySSR = useGameStore((s) => s.pitySSR);
  const pityUR = useGameStore((s) => s.pityUR);
  const totalPulls = useGameStore((s) => s.totalPulls);
  const ddaActive = useGameStore((s) => s.ddaActive);
  const consecutiveDryDrops = useGameStore((s) => s.consecutiveDryDrops);

  const setPhysicsTuning = useGameStore((s) => s.setPhysicsTuning);
  const openSpecificBox = useGameStore((s) => s.openSpecificBox);
  const rollBlindBox = useGameStore((s) => s.rollBlindBox);
  const refundToken = useGameStore((s) => s.refundToken);
  const addPaintCoins = useGameStore((s) => s.addPaintCoins);
  const resetSave = useGameStore((s) => s.resetSave);
  const pushToast = useGameStore((s) => s.pushToast);

  if (!isDebugEnabled) return null;

  const testUnboxRarity = (rarity: Rarity) => {
    const rolled = rollBlindBox({ forceRarity: rarity });
    openSpecificBox({
      uid: `DBG-${Date.now()}`,
      type: rarity === 'UR' || rarity === 'SSR' ? 'ssr_bonus' : 'normal',
      preRolledToyId: rolled.toyId,
    });
  };

  const unlockAllLv3 = () => {
    useGameStore.setState((s) => {
      const inv = { ...s.inventory };
      for (const toy of SERIES_01_TOYS) {
        inv[toy.id] = {
          toyId: toy.id,
          count: Math.max(4, inv[toy.id]?.count ?? 4),
          spares: 3,
          level: 3,
          firstObtainedAt: Date.now(),
        };
      }
      return { inventory: inv, paintCoins: s.paintCoins + 120, xrayCards: s.xrayCards + 5 };
    });
    pushToast('🧪 已解锁全 14 款 Lv.3 公仔（全材质 & 物理被动就绪）', 'gold');
  };

  return (
    <div className="fixed left-2 top-16 z-50 w-64 rounded-2xl bg-[#181028]/90 text-xs text-white shadow-2xl ring-1 ring-white/20 backdrop-blur-md">
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        className="flex w-full items-center justify-between px-3 py-2 font-black text-amber-300"
      >
        <span className="flex items-center gap-1.5">
          <Bug className="h-4 w-4" />
          POP DROP DEV (?debug=1)
        </span>
        {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
      </button>

      {!collapsed && (
        <div className="nice-scroll max-h-[70vh] space-y-2.5 overflow-y-auto border-t border-white/15 p-3">
          {/* Live Telemetry */}
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-white/10 p-2 text-[10px]">
            <span>Pulls: {totalPulls}</span>
            <span>DDA: {ddaActive ? 'ON (-15%)' : `OFF (${consecutiveDryDrops}/8)`}</span>
            <span>SSR Pity: {pitySSR}/30</span>
            <span>UR Pity: {pityUR}/60</span>
          </div>

          {/* Physics Sliders */}
          <div className="space-y-1.5">
            <label className="block">
              <div className="flex justify-between text-[10px] text-purple-200">
                <span>Pusher Amplitude</span>
                <span>{physicsTuning.pusherAmplitude.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.6}
                max={2.1}
                step={0.05}
                value={physicsTuning.pusherAmplitude}
                onChange={(e) => setPhysicsTuning({ pusherAmplitude: Number(e.target.value) })}
                className="w-full accent-pink-400"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-[10px] text-purple-200">
                <span>Pusher Period (s)</span>
                <span>{physicsTuning.pusherPeriod.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={1.4}
                max={4.5}
                step={0.1}
                value={physicsTuning.pusherPeriod}
                onChange={(e) => setPhysicsTuning({ pusherPeriod: Number(e.target.value) })}
                className="w-full accent-pink-400"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-[10px] text-purple-200">
                <span>Deck Friction</span>
                <span>{physicsTuning.deckFriction.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.05}
                max={0.5}
                step={0.01}
                value={physicsTuning.deckFriction}
                onChange={(e) => setPhysicsTuning({ deckFriction: Number(e.target.value) })}
                className="w-full accent-pink-400"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-[10px] text-purple-200">
                <span>Shockwave Force</span>
                <span>{physicsTuning.shockwaveForce.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={2.5}
                max={12}
                step={0.3}
                value={physicsTuning.shockwaveForce}
                onChange={(e) => setPhysicsTuning({ shockwaveForce: Number(e.target.value) })}
                className="w-full accent-pink-400"
              />
            </label>
          </div>

          {/* Instant Unbox Shader Testing */}
          <div className="space-y-1">
            <div className="text-[10px] font-bold text-pink-200">测试 4 阶材质开盒：</div>
            <div className="grid grid-cols-4 gap-1">
              {(['R', 'SR', 'SSR', 'UR'] as Rarity[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => testUnboxRarity(r)}
                  className="rounded-lg bg-white/15 py-1 font-black hover:bg-pink-500/70"
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          {/* Quick Cheats */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => refundToken(30)}
              className="rounded-lg bg-amber-400/20 px-2 py-1.5 font-bold text-amber-200 hover:bg-amber-400/35"
            >
              +30 投放币
            </button>
            <button
              type="button"
              onClick={() => addPaintCoins(100)}
              className="rounded-lg bg-violet-400/20 px-2 py-1.5 font-bold text-violet-200 hover:bg-violet-400/35"
            >
              +100 涂装币
            </button>
            <button
              type="button"
              onClick={() => onSpawnBoxShower(4, false)}
              className="rounded-lg bg-emerald-400/20 px-2 py-1.5 font-bold text-emerald-200 hover:bg-emerald-400/35"
            >
              空投 4 盲盒
            </button>
            <button
              type="button"
              onClick={() => onSpawnBoxShower(1, true)}
              className="rounded-lg bg-yellow-400/20 px-2 py-1.5 font-bold text-yellow-200 hover:bg-yellow-400/35"
            >
              空投黄金盒
            </button>
            <button
              type="button"
              onClick={unlockAllLv3}
              className="col-span-2 flex items-center justify-center gap-1 rounded-lg bg-pink-500/30 py-1.5 font-black text-pink-100 hover:bg-pink-500/45"
            >
              <Sparkles className="h-3.5 w-3.5" />
              全 14 款 Lv.3 解锁（测娃柜/被动）
            </button>
            <button
              type="button"
              onClick={onTriggerRaid}
              className="flex items-center justify-center gap-1 rounded-lg bg-rose-500/30 py-1.5 font-bold text-rose-100"
            >
              <Zap className="h-3.5 w-3.5" />
              炸弹娃
            </button>
            <button
              type="button"
              onClick={onResetBoard}
              className="flex items-center justify-center gap-1 rounded-lg bg-sky-500/30 py-1.5 font-bold text-sky-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              重置台面
            </button>
            <button
              type="button"
              onClick={() => {
                resetSave();
                onResetBoard();
                pushToast('存档与 FTUE 已清空重置', 'info');
              }}
              className="col-span-2 rounded-lg bg-red-600/40 py-1.5 font-bold text-red-100 hover:bg-red-600/60"
            >
              清空本地存档 (FTUE 重验)
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
