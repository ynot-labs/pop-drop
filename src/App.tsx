import React, { useEffect, useRef, useState } from 'react';
import { Gift, Sparkles, Trophy, X } from 'lucide-react';
import { MACHINES_CONFIG } from './data/balance';
import { PusherGameController } from './engine/PusherGameController';
import { soundSynth } from './audio/SoundSynth';
import {
  parseIncomingViralUrl,
  type IncomingViralLink,
  type ShowcasePayload,
} from './social/ViralManager';
import { useGameStore } from './store/useGameStore';
import { HUD } from './ui/HUD';
import { FtueOverlay } from './ui/FtueOverlay';
import { UnboxOverlay } from './ui/UnboxOverlay';
import { ShowcaseModal } from './ui/ShowcaseModal';
import { MachineUpgradeDrawer } from './ui/MachineUpgradeDrawer';
import { SocialEventsOverlay } from './ui/SocialEventsOverlay';
import { SocialCaseModal } from './ui/SocialCaseModal';
import { DebugPanel } from './ui/DebugPanel';

export const App: React.FC = () => {
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<PusherGameController | null>(null);

  const [incomingLink, setIncomingLink] = useState<IncomingViralLink | null>(null);
  const [visitorShowcase, setVisitorShowcase] = useState<ShowcasePayload | null>(null);
  const [engineError, setEngineError] = useState<string | null>(null);

  const machineCompletedBanner = useGameStore((s) => s.machineCompletedBanner);
  const ftueSessionEndOpen = useGameStore((s) => s.ftueSessionEndOpen);

  const tickTokenRegen = useGameStore((s) => s.tickTokenRegen);
  const openSpecificBox = useGameStore((s) => s.openSpecificBox);
  const switchMachine = useGameStore((s) => s.switchMachine);
  const dismissMachineCompletedBanner = useGameStore((s) => s.dismissMachineCompletedBanner);
  const dismissFtueSessionEnd = useGameStore((s) => s.dismissFtueSessionEnd);
  const applyIncomingFriendPrank = useGameStore((s) => s.applyIncomingFriendPrank);
  const pushToast = useGameStore((s) => s.pushToast);

  // 1. Boot V2 3D Pusher Engine
  useEffect(() => {
    const container = stageContainerRef.current;
    if (!container) return;

    const controller = new PusherGameController(container);
    controllerRef.current = controller;

    controller.start().catch((err) => {
      console.error('Failed to start PusherGameController:', err);
      setEngineError(String(err));
    });

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  // 2. Token Regeneration Ticker
  useEffect(() => {
    tickTokenRegen();
    const id = window.setInterval(() => tickTokenRegen(), 1000);
    return () => window.clearInterval(id);
  }, [tickTokenRegen]);

  // 3. Parse Serverless Viral Deep Links (?mode=group_case / showcase / visit_prank)
  useEffect(() => {
    const parsed = parseIncomingViralUrl();
    if (!parsed) return;

    if (parsed.mode === 'showcase') {
      setVisitorShowcase(parsed.data);
      return;
    }

    if (parsed.mode === 'visit_prank') {
      const res = applyIncomingFriendPrank();
      pushToast(
        res.blockedByShield
          ? `🛡️ 防尘亚克力罩弹飞了「${parsed.data.host}」的涂鸦贴纸！`
          : `🎨 ${parsed.data.host}：${parsed.data.message}`,
        res.blockedByShield ? 'mint' : 'pink',
      );
      return;
    }

    setIncomingLink(parsed);
  }, [applyIncomingFriendPrank, pushToast]);

  const handleAcceptGroupCaseSlot = () => {
    if (!incomingLink || incomingLink.mode !== 'group_case') return;
    soundSynth.unlock();
    soundSynth.playBoxPop();
    const available = incomingLink.data.slots.find((s) => !s.openedBy) ?? incomingLink.data.slots[0];
    setIncomingLink(null);
    openSpecificBox({
      uid: `FRIEND-CASE-${Date.now()}`,
      type: 'normal',
      preRolledToyId: available.toyId,
    });
    pushToast(`🎁 你已帮「${incomingLink.data.host}」助拆 #${available.index} 号盲盒并免费收入娃柜！`, 'mint');
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-gradient-to-b from-[#FAF4EE] to-[#EFE7F5]">
      {/* 3D WebGL Pusher Canvas */}
      <div ref={stageContainerRef} className="absolute inset-0 h-full w-full" />

      {engineError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6 text-center text-white">
          <div className="max-w-md rounded-3xl bg-[#2A1B3D] p-5">
            <h2 className="text-base font-black text-pink-300">WebGL / 物理引擎初始化失败</h2>
            <p className="mt-2 text-xs text-white/80">{engineError}</p>
          </div>
        </div>
      )}

      {/* V2 Progressive Glassmorphic HUD */}
      <HUD />

      {/* 4-Layer Interactive FTUE Spotlight & Animated Hand Guide */}
      <FtueOverlay />

      {/* 3D Tactile Shake-to-Unbox Overlay */}
      <UnboxOverlay />

      {/* 3D Acrylic Display Cabinet Modal (with Cosmetic Custom Paint) */}
      <ShowcaseModal
        visitorShowcase={visitorShowcase}
        onClearVisitorShowcase={() => setVisitorShowcase(null)}
      />

      {/* 4-Machine Map & 5-Part Visual Construction Drawer */}
      <MachineUpgradeDrawer />

      {/* Compliant Light-Conflict Social Events (Graffiti Prank & Warehouse Sweep) */}
      <SocialEventsOverlay />

      {/* 12-Box Group Case & 12 AI Shopkeepers Hub */}
      <SocialCaseModal />

      {/* V2.0 Collapsible Dev Tuning Panel (?debug=1) */}
      <DebugPanel
        onForceSpawnHeavyBox={() => controllerRef.current?.debugForceSpawnHeavyBox()}
        onResetBoard={() => controllerRef.current?.populateFtueBoard()}
      />

      {/* Machine Completed Celebration Modal ("机台竣工！") */}
      {machineCompletedBanner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A102B]/80 p-4 backdrop-blur-md">
          <div className="glass-panel animate-popIn w-full max-w-sm space-y-4 rounded-3xl p-5 text-center text-[#2F243A]">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-300 to-orange-400 text-amber-950 shadow-pop">
              <Trophy className="h-9 w-9" />
            </div>
            <div>
              <h2 className="text-xl font-black">🎉 机台竣工大庆典！</h2>
              <p className="mt-1 text-xs font-semibold text-[#6D5885]">
                【{MACHINES_CONFIG[machineCompletedBanner.machineId].name}】5 大部件全部升至 Lv.3！
                <br />
                已发放里程碑奖励：+{MACHINES_CONFIG[machineCompletedBanner.machineId].completionReward.tokens} 兑换币 + 1 实体盲盒！
              </p>
            </div>
            {machineCompletedBanner.nextMachineId ? (
              <button
                type="button"
                onClick={() => {
                  soundSynth.playStarUp();
                  const nextId = machineCompletedBanner.nextMachineId!;
                  dismissMachineCompletedBanner();
                  switchMachine(nextId);
                }}
                className="w-full rounded-2xl bg-gradient-to-r from-[#FF5D8F] to-[#7C3AED] py-3 text-sm font-black text-white shadow-pop"
              >
                🚀 立即前往【{MACHINES_CONFIG[machineCompletedBanner.nextMachineId].name}】！
              </button>
            ) : (
              <button
                type="button"
                onClick={dismissMachineCompletedBanner}
                className="w-full rounded-2xl bg-[#2F243A] py-3 text-sm font-black text-white"
              >
                太棒了！继续收集星糖图鉴
              </button>
            )}
          </div>
        </div>
      )}

      {/* FTUE End-of-First-Session Retention Card */}
      {ftueSessionEndOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A102B]/75 p-4 backdrop-blur-md">
          <div className="glass-panel animate-popIn relative w-full max-w-sm space-y-4 rounded-3xl p-5 text-center text-[#2F243A]">
            <button
              type="button"
              onClick={dismissFtueSessionEnd}
              className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/80 text-[#5B4573]"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FF5D8F] to-[#FF9F68] text-white shadow-pop">
              <Sparkles className="h-7 w-7" />
            </div>
            <div>
              <h2 className="text-lg font-black">首局星糖体验圆满达成！</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#6D5885]">
                距离解锁【M02 甜品双层瀑布台】只差最后几级啦！
                <br />
                兑换币每 2 分钟自动恢复 1 枚，也可以点顶部「+15」或分享端盒马上续玩～
              </p>
            </div>
            <button
              type="button"
              onClick={dismissFtueSessionEnd}
              className="w-full rounded-2xl bg-gradient-to-r from-[#FF5D8F] to-[#FF9F68] py-3 text-sm font-black text-white shadow-pop"
            >
              我知道啦，先去看看娃柜和机台！
            </button>
          </div>
        </div>
      )}

      {/* Serverless Group Case Invite Card */}
      {incomingLink && incomingLink.mode === 'group_case' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B122E]/75 p-4 backdrop-blur-md">
          <div className="glass-panel animate-popIn relative w-full max-w-sm space-y-4 rounded-3xl p-5 text-center text-[#2F243A]">
            <button
              type="button"
              onClick={() => setIncomingLink(null)}
              className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/80 text-[#5B4573]"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FF5D8F] to-[#B5179E] text-white shadow-pop">
              <Gift className="h-7 w-7" />
            </div>
            <div>
              <h2 className="text-lg font-black">「{incomingLink.data.host}」邀你拼团拆整盒！</h2>
              <p className="mt-1 text-xs text-[#6D5885]">
                端箱编号 {incomingLink.data.id} · 12 格严选不重款。
                <br />
                立即一键摇盒助拆，开出的公仔直接送进你的 3D 娃柜！
              </p>
            </div>
            <button
              type="button"
              onClick={handleAcceptGroupCaseSlot}
              className="w-full rounded-2xl bg-gradient-to-r from-[#FF5D8F] to-[#FF9F68] py-3.5 text-sm font-black text-white shadow-pop active:scale-95"
            >
              🎁 立即免教程摇盒开拆！
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
