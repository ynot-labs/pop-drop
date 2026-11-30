import React, { useState } from 'react';
import { Bug, ChevronDown, ChevronUp, RotateCcw, Sparkles } from 'lucide-react';
import {
  MACHINE_ORDER,
  PART_ORDER,
  type MachineId,
} from '../data/balance';
import { SERIES_01_TOYS, type Rarity } from '../data/series01';
import { useGameStore } from '../store/useGameStore';

interface DebugPanelProps {
  onForceSpawnHeavyBox: () => void;
  onResetBoard: () => void;
}

export const DebugPanel: React.FC<DebugPanelProps> = ({
  onForceSpawnHeavyBox,
  onResetBoard,
}) => {
  const isDebugEnabled =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('debug') === '1';

  const [collapsed, setCollapsed] = useState(false);

  const physicsOverride = useGameStore((s) => s.physicsOverride);
  const activeMachineId = useGameStore((s) => s.activeMachineId);
  const totalDrops = useGameStore((s) => s.totalDrops);
  const dropsSinceLastBox = useGameStore((s) => s.dropsSinceLastBox);
  const ddaActive = useGameStore((s) => s.ddaActive);
  const ftueStep = useGameStore((s) => s.ftueStep);

  const setPhysicsOverride = useGameStore((s) => s.setPhysicsOverride);
  const grantTokens = useGameStore((s) => s.grantTokens);
  const addBuildCoins = useGameStore((s) => s.addBuildCoins);
  const addShield = useGameStore((s) => s.addShield);
  const triggerSocialEvent = useGameStore((s) => s.triggerSocialEvent);
  const applyIncomingFriendPrank = useGameStore((s) => s.applyIncomingFriendPrank);
  const rollBlindBox = useGameStore((s) => s.rollBlindBox);
  const openSpecificBox = useGameStore((s) => s.openSpecificBox);
  const resetSave = useGameStore((s) => s.resetSave);
  const pushToast = useGameStore((s) => s.pushToast);

  if (!isDebugEnabled) return null;

  const jumpMachine = (mId: MachineId) => {
    useGameStore.setState((s) => ({
      unlockedMachines: Array.from(new Set([...s.unlockedMachines, mId])),
      activeMachineId: mId,
    }));
  };

  const testUnboxRarity = (rarity: Rarity) => {
    const rolled = rollBlindBox({ forceRarity: rarity });
    openSpecificBox({
      uid: `DBG-${Date.now()}`,
      type: rarity === 'UR' || rarity === 'SSR' ? 'ssr_bonus' : 'normal',
      preRolledToyId: rolled.toyId,
    });
  };

  const maxCurrentMachine = () => {
    useGameStore.setState((s) => {
      const mId = s.activeMachineId;
      const nextParts = { ...s.machines[mId].parts };
      for (const pk of PART_ORDER) nextParts[pk] = 3;
      return {
        machines: {
          ...s.machines,
          [mId]: {
            ...s.machines[mId],
            parts: nextParts,
            graffiti: { pusherBar: null, sideRails: null, dropRail: null, backWall: null, topSign: null },
            completed: true,
          },
        },
        unlockedMachines: [...MACHINE_ORDER],
      };
    });
    pushToast(`🏗️ ${activeMachineId} 全 5 部件已升满 Lv.3，全部 4 台机台已解锁`, 'gold');
  };

  const unlockAllToysForShowcase = () => {
    useGameStore.setState((s) => {
      const inv = { ...s.inventory };
      for (const toy of SERIES_01_TOYS) {
        inv[toy.id] = {
          toyId: toy.id,
          count: 8,
          spares: 7,
          variant: inv[toy.id]?.variant ?? 'standard',
          tradable: true,
          firstObtainedAt: Date.now(),
        };
      }
      return {
        inventory: inv,
        unlockedThemes: ['cream', 'cyber', 'starlight'],
        ftueStep: 'FTUE_COMPLETE',
      };
    });
    pushToast('✨ 已解锁全 14 款公仔 + 改娃素材 + 全部娃柜灯光主题', 'gold');
  };

  return (
    <div className="fixed left-2 top-24 z-50 w-64 rounded-2xl bg-[#181028]/92 text-xs text-white shadow-2xl ring-1 ring-white/20 backdrop-blur-md">
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        className="flex w-full items-center justify-between px-3 py-2 font-black text-amber-300"
      >
        <span className="flex items-center gap-1.5">
          <Bug className="h-4 w-4" />
          V2.0 DEV (?debug=1)
        </span>
        {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
      </button>

      {!collapsed && (
        <div className="nice-scroll max-h-[68vh] space-y-2.5 overflow-y-auto border-t border-white/15 p-3">
          {/* Telemetry */}
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-white/10 p-2 text-[10px]">
            <span>Machine: {activeMachineId}</span>
            <span>Drops: {totalDrops}</span>
            <span>DDA: {ddaActive ? 'ON (-12%)' : `${dropsSinceLastBox}/12`}</span>
            <span className="truncate">FTUE: {ftueStep.replace('FTUE_', '')}</span>
          </div>

          {/* Jump to M01 / M02 / M03 / M04 */}
          <div className="space-y-1">
            <div className="text-[10px] font-bold text-cyan-200">跳转测试 4 台物理机台：</div>
            <div className="grid grid-cols-4 gap-1">
              {MACHINE_ORDER.map((mId) => (
                <button
                  key={mId}
                  type="button"
                  onClick={() => jumpMachine(mId)}
                  className={`rounded-lg py-1 font-black ${
                    activeMachineId === mId ? 'bg-pink-500 text-white' : 'bg-white/15 hover:bg-white/25'
                  }`}
                >
                  {mId}
                </button>
              ))}
            </div>
          </div>

          {/* Social Events & Prank Triggers */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => triggerSocialEvent('graffiti')}
              className="rounded-lg bg-pink-500/35 px-2 py-1.5 font-bold text-pink-100 hover:bg-pink-500/55"
            >
              🎨 涂鸦恶作剧
            </button>
            <button
              type="button"
              onClick={() => triggerSocialEvent('sweep')}
              className="rounded-lg bg-amber-500/35 px-2 py-1.5 font-bold text-amber-100 hover:bg-amber-500/55"
            >
              📦 仓库大扫货
            </button>
            <button
              type="button"
              onClick={() => {
                const res = applyIncomingFriendPrank();
                pushToast(
                  res.blockedByShield
                    ? `🛡️ 防尘罩弹飞了「${res.actor.name}」的涂鸦！`
                    : `🎨 「${res.actor.name}」贴了涂鸦，点顶部横幅去一键擦干净`,
                  res.blockedByShield ? 'mint' : 'pink',
                );
              }}
              className="col-span-2 rounded-lg bg-violet-500/35 px-2 py-1.5 font-bold text-violet-100 hover:bg-violet-500/55"
            >
              模拟好友来贴涂鸦（测盾/擦除）
            </button>
          </div>

          {/* Currency & Deck Controls */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => addBuildCoins(5000)}
              className="rounded-lg bg-amber-400/20 px-2 py-1.5 font-bold text-amber-200"
            >
              +5,000 建设金
            </button>
            <button
              type="button"
              onClick={() => grantTokens(30, '🧪 +30 兑换币')}
              className="rounded-lg bg-emerald-400/20 px-2 py-1.5 font-bold text-emerald-200"
            >
              +30 兑换币
            </button>
            <button
              type="button"
              onClick={onForceSpawnHeavyBox}
              className="rounded-lg bg-sky-400/25 px-2 py-1.5 font-bold text-sky-100"
            >
              空投重型盲盒
            </button>
            <button
              type="button"
              onClick={() => addShield(3)}
              className="rounded-lg bg-teal-400/25 px-2 py-1.5 font-bold text-teal-100"
            >
              补满 3 防尘罩
            </button>
          </div>

          {/* Test 4-tier Unbox */}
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

          {/* Physics Tuning Multipliers */}
          <label className="block">
            <div className="flex justify-between text-[10px] text-purple-200">
              <span>Shockwave Mult</span>
              <span>{physicsOverride.shockwaveForceMult.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.6}
              max={1.8}
              step={0.05}
              value={physicsOverride.shockwaveForceMult}
              onChange={(e) => setPhysicsOverride({ shockwaveForceMult: Number(e.target.value) })}
              className="w-full accent-pink-400"
            />
          </label>

          {/* Macro Progression Helpers */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={maxCurrentMachine}
              className="col-span-2 rounded-lg bg-indigo-500/35 py-1.5 font-bold text-indigo-100"
            >
              一键满级当前机台 & 解锁 M01-M04
            </button>
            <button
              type="button"
              onClick={unlockAllToysForShowcase}
              className="col-span-2 flex items-center justify-center gap-1 rounded-lg bg-pink-500/30 py-1.5 font-black text-pink-100"
            >
              <Sparkles className="h-3.5 w-3.5" />
              全 14 款入柜 + 改娃素材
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
                pushToast('V2 存档与 FTUE 已清空重置', 'info');
              }}
              className="rounded-lg bg-red-600/40 py-1.5 font-bold text-red-100"
            >
              清空存档
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
