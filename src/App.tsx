import React, { useEffect, useRef, useState } from 'react';
import { Gift, Sparkles, X } from 'lucide-react';
import { PusherGameController } from './engine/PusherGameController';
import { soundSynth } from './audio/SoundSynth';
import {
  parseIncomingViralUrl,
  type IncomingViralLink,
  type ShowcasePayload,
} from './social/ViralManager';
import { useGameStore } from './store/useGameStore';
import { HUD } from './ui/HUD';
import { UnboxOverlay } from './ui/UnboxOverlay';
import { ShowcaseModal } from './ui/ShowcaseModal';
import { SocialCaseModal } from './ui/SocialCaseModal';
import { DebugPanel } from './ui/DebugPanel';

export const App: React.FC = () => {
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<PusherGameController | null>(null);

  const [incomingLink, setIncomingLink] = useState<IncomingViralLink | null>(null);
  const [visitorShowcase, setVisitorShowcase] = useState<ShowcasePayload | null>(null);
  const [engineError, setEngineError] = useState<string | null>(null);

  const tickTokenRegen = useGameStore((s) => s.tickTokenRegen);
  const openSpecificBox = useGameStore((s) => s.openSpecificBox);
  const enqueueBox = useGameStore((s) => s.enqueueBox);
  const pushToast = useGameStore((s) => s.pushToast);

  // 1. Boot 3D Pusher Engine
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

  // 2. Token Regen ticker
  useEffect(() => {
    tickTokenRegen();
    const id = window.setInterval(() => tickTokenRegen(), 1000);
    return () => window.clearInterval(id);
  }, [tickTokenRegen]);

  // 3. Parse Serverless Viral Deep Links on Mount (?mode=group_case / borrow_luck / showcase / raid)
  useEffect(() => {
    const parsed = parseIncomingViralUrl();
    if (!parsed) return;

    if (parsed.mode === 'showcase') {
      setVisitorShowcase(parsed.data);
      return;
    }

    if (parsed.mode === 'raid') {
      controllerRef.current?.triggerRaidBomb(parsed.data.host);
      pushToast(`💣 ${parsed.data.host}: ${parsed.data.message}`, 'pink');
      return;
    }

    setIncomingLink(parsed);
  }, [pushToast]);

  const handleAcceptGroupCaseSlot = () => {
    if (!incomingLink || incomingLink.mode !== 'group_case') return;
    soundSynth.unlock();
    soundSynth.playBoxPop();
    const available = incomingLink.data.slots.find((s) => !s.openedBy) ?? incomingLink.data.slots[0];
    setIncomingLink(null);
    // Drop friend straight into 1-tap Shake & Unbox flow!
    openSpecificBox({
      uid: `FRIEND-CASE-${Date.now()}`,
      type: 'normal',
      preRolledToyId: available.toyId,
    });
    pushToast(`🎁 你已帮「${incomingLink.data.host}」助拆 #${available.index} 号盲盒并免费收入囊中！`, 'mint');
  };

  const handleAcceptBorrowLuck = () => {
    if (!incomingLink || incomingLink.mode !== 'borrow_luck') return;
    soundSynth.unlock();
    soundSynth.playBoxShake(1.8, 'SSR');
    setIncomingLink(null);
    enqueueBox('normal');
    pushToast(
      `🌟 已帮「${incomingLink.data.host}」注入 +25% 欧气！获赠 1 个星糖新手礼盒！`,
      'gold',
    );
    setTimeout(() => useGameStore.getState().openNextPendingBox(), 150);
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-gradient-to-b from-[#FAF4EE] to-[#EFE7F5]">
      {/* 3D WebGL Pusher Canvas Container */}
      <div ref={stageContainerRef} className="absolute inset-0 h-full w-full" />

      {engineError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6 text-center text-white">
          <div className="max-w-md rounded-3xl bg-[#2A1B3D] p-5">
            <h2 className="text-base font-black text-pink-300">WebGL / 物理引擎初始化失败</h2>
            <p className="mt-2 text-xs text-white/80">{engineError}</p>
          </div>
        </div>
      )}

      {/* Main Glassmorphic HUD */}
      <HUD onTriggerRaidTest={() => controllerRef.current?.triggerRaidBomb('好友捣蛋')} />

      {/* 3D Tactile Shake-to-Unbox Overlay */}
      <UnboxOverlay />

      {/* 3D Acrylic Display Cabinet Modal */}
      <ShowcaseModal
        visitorShowcase={visitorShowcase}
        onClearVisitorShowcase={() => setVisitorShowcase(null)}
      />

      {/* Social 12-Box Group Case, Borrow Luck & Raid Modal */}
      <SocialCaseModal
        onTriggerRaidBomb={(host) => controllerRef.current?.triggerRaidBomb(host)}
      />

      {/* Collapsible Dev Tuning Panel (?debug=1) */}
      <DebugPanel
        onSpawnBoxShower={(count, golden) =>
          controllerRef.current?.debugSpawnBoxShower(count, golden)
        }
        onResetBoard={() => controllerRef.current?.populateFtueBoard()}
        onTriggerRaid={() => controllerRef.current?.triggerRaidBomb('DEV 炸弹')}
      />

      {/* Serverless Deep-Link Visitor Quick-Action Card (Zero-Tutorial 1-Tap Flow) */}
      {incomingLink && (incomingLink.mode === 'group_case' || incomingLink.mode === 'borrow_luck') && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B122E]/75 p-4 backdrop-blur-md">
          <div className="glass-panel animate-popIn relative w-full max-w-sm space-y-4 rounded-3xl p-5 text-center text-[#2F243A]">
            <button
              type="button"
              onClick={() => setIncomingLink(null)}
              className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/80 text-[#5B4573]"
            >
              <X className="h-4 w-4" />
            </button>

            {incomingLink.mode === 'group_case' ? (
              <>
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FF5D8F] to-[#B5179E] text-white shadow-pop">
                  <Gift className="h-7 w-7" />
                </div>
                <div>
                  <h2 className="text-lg font-black">
                    「{incomingLink.data.host}」邀你拼团拆整盒！
                  </h2>
                  <p className="mt-1 text-xs text-[#6D5885]">
                    端箱编号 {incomingLink.data.id} · 12 格严选不重款。
                    <br />
                    立即一键摇盒助拆，开出的公仔直接送你！
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAcceptGroupCaseSlot}
                  className="w-full rounded-2xl bg-gradient-to-r from-[#FF5D8F] to-[#FF9F68] py-3.5 text-sm font-black text-white shadow-pop transition active:scale-95"
                >
                  🎁 立即免教程摇盒开拆！
                </button>
              </>
            ) : (
              <>
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-orange-400 text-amber-950 shadow-pop">
                  <Sparkles className="h-7 w-7" />
                </div>
                <div>
                  <h2 className="text-lg font-black">
                    帮「{incomingLink.data.host}」欧气借运代摇！
                  </h2>
                  <p className="mt-1 text-xs text-[#6D5885]">
                    当前欧气进度 +{incomingLink.data.luckBoost}%。
                    <br />
                    帮 TA 摇一下黄金超级盒注入 +25% 隐藏爆率，你也将免费获得 1 盒星糖盲盒！
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAcceptBorrowLuck}
                  className="w-full rounded-2xl bg-gradient-to-r from-amber-400 via-orange-400 to-pink-500 py-3.5 text-sm font-black text-white shadow-pop transition active:scale-95"
                >
                  ✨ 注入 +25% 欧气并领取盲盒！
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
