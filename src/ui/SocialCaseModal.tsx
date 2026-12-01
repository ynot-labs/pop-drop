import React, { useState } from 'react';
import {
  Download,
  Gift,
  Package,
  Paintbrush,
  RefreshCw,
  Share2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AI_SHOPKEEPERS } from '../data/aiShopkeepers';
import { MACHINES_CONFIG } from '../data/balance';
import { getToyById } from '../data/series01';
import { soundSynth } from '../audio/SoundSynth';
import { platformAdapter } from '../social/PlatformAdapter';
import {
  buildViralUrl,
  downloadDataUrl,
  generateGroupCasePoster,
  type VisitPrankPayload,
} from '../social/ViralManager';
import { useGameStore } from '../store/useGameStore';

export const SocialCaseModal: React.FC = () => {
  const activeModal = useGameStore((s) => s.activeModal);
  const groupCase = useGameStore((s) => s.groupCase);
  const groupCaseFreeOpensLeft = useGameStore((s) => s.groupCaseFreeOpensLeft);
  const groupCaseBonusClaimed = useGameStore((s) => s.groupCaseBonusClaimed);
  const socialLog = useGameStore((s) => s.socialLog);

  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const openGroupCaseSlot = useGameStore((s) => s.openGroupCaseSlot);
  const openSpecificBox = useGameStore((s) => s.openSpecificBox);
  const simulateFriendCaseOpen = useGameStore((s) => s.simulateFriendCaseOpen);
  const claimGroupCaseBonus = useGameStore((s) => s.claimGroupCaseBonus);
  const resetGroupCase = useGameStore((s) => s.resetGroupCase);
  const triggerSocialEvent = useGameStore((s) => s.triggerSocialEvent);
  const claimSocialShareTokens = useGameStore((s) => s.claimSocialShareTokens);
  const pushToast = useGameStore((s) => s.pushToast);

  const [tab, setTab] = useState<'case' | 'neighbors'>('case');
  const [posterPreview, setPosterPreview] = useState<string | null>(null);

  if (activeModal !== 'social') return null;

  const openedCount = groupCase.slots.filter((sl) => Boolean(sl.openedBy)).length;
  const allOpened = openedCount === 12;

  const handleHostSlotClick = (slotIndex: number) => {
    soundSynth.playUiTap();
    const toyId = openGroupCaseSlot(slotIndex, '我', false);
    if (!toyId) {
      pushToast('你的 2 格免费名额已用完！邀请好友拼团或点「模拟好友助拆」', 'pink');
      return;
    }
    setActiveModal('none');
    openSpecificBox({
      uid: `CASE-${groupCase.id}-${slotIndex}`,
      type: 'normal',
      preRolledToyId: toyId,
    });
  };

  const handleShareGroupCase = async () => {
    soundSynth.playUiTap();
    const url = buildViralUrl('group_case', groupCase);
    await platformAdapter.share({
      title: '星糖漫游 12盒端箱拼团！',
      text: '帮我拆一盒，免费领同款盲盒，12格不重款！',
      url,
    });
    const poster = generateGroupCasePoster(groupCase);
    setPosterPreview(poster);
    if (claimSocialShareTokens()) {
      pushToast('🔗 拼团链接已复制 & 海报已生成！奖励 +10 兑换币', 'gold');
    } else {
      pushToast('🔗 拼团链接已复制 & 9:16 分享海报已生成！', 'mint');
    }
  };

  const handleShareVisitPrank = async () => {
    soundSynth.playUiTap();
    const payload: VisitPrankPayload = {
      host: '潮玩好邻居',
      message: '来你的机台贴了一张“到此一游”搞怪贴纸，快来回礼吧！',
    };
    const url = buildViralUrl('visit_prank', payload);
    await platformAdapter.share({
      title: '我去你的潮玩机台串门涂鸦啦！',
      text: '快打开看看我的“到此一游”贴纸，顺便来我补货仓大扫货！',
      url,
    });
    if (claimSocialShareTokens()) {
      pushToast('🎨 串门邀请链接已复制！奖励 +10 兑换币', 'gold');
    } else {
      pushToast('🎨 串门涂鸦邀请链接已复制！', 'pink');
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#1F1533]/70 p-3 backdrop-blur-md sm:p-5">
      <div className="glass-panel flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl text-[#2F243A]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/60 px-4 py-3">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-[#FF5D8F]" />
            <h2 className="text-base font-black">潮玩社交与邻里串门</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              soundSynth.playUiTap();
              setActiveModal('none');
            }}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/80 text-[#5B4573]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 gap-1.5 bg-white/40 p-2">
          <button
            type="button"
            onClick={() => {
              soundSynth.playUiTap();
              setTab('case');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-2xl py-2 text-xs font-extrabold transition ${
              tab === 'case' ? 'bg-[#2F243A] text-white shadow' : 'bg-white/75 text-[#5B4573]'
            }`}
          >
            <Gift className="h-3.5 w-3.5" />
            12盒端整盒拼团
          </button>
          <button
            type="button"
            onClick={() => {
              soundSynth.playUiTap();
              setTab('neighbors');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-2xl py-2 text-xs font-extrabold transition ${
              tab === 'neighbors' ? 'bg-[#2F243A] text-white shadow' : 'bg-white/75 text-[#5B4573]'
            }`}
          >
            <Paintbrush className="h-3.5 w-3.5" />
            潮玩店主邻里 ({AI_SHOPKEEPERS.length})
          </button>
        </div>

        {/* Body */}
        <div className="nice-scroll flex-1 space-y-3 overflow-y-auto p-4">
          {tab === 'case' ? (
            <>
              <div className="flex items-center justify-between rounded-2xl bg-white/75 px-3 py-2 text-xs">
                <div>
                  <div className="font-black">
                    端箱编号 {groupCase.id} · 进度 {openedCount}/12
                  </div>
                  <div className="text-[11px] text-[#7C6599]">
                    严选 12 格不重款 · 团长免费拆 2 格 (剩 {groupCaseFreeOpensLeft}) · 端满必出 SSR/UR
                  </div>
                </div>
                {allOpened && groupCaseBonusClaimed && (
                  <button
                    type="button"
                    onClick={() => {
                      soundSynth.playUiTap();
                      resetGroupCase();
                    }}
                    className="flex items-center gap-1 rounded-xl bg-violet-100 px-2.5 py-1.5 font-bold text-violet-700"
                  >
                    <RefreshCw className="h-3 w-3" />
                    新开整盒
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                {groupCase.slots.map((slot) => {
                  const toy = getToyById(slot.toyId);
                  const isOpened = Boolean(slot.openedBy);
                  return (
                    <button
                      key={slot.index}
                      type="button"
                      disabled={isOpened}
                      onClick={() => handleHostSlotClick(slot.index)}
                      className={`relative flex flex-col items-center justify-center rounded-2xl border-2 p-2.5 text-center transition ${
                        isOpened
                          ? 'border-white bg-white/90'
                          : 'border-dashed border-pink-300 bg-gradient-to-br from-[#FFE8F0] to-[#EAE0FF] hover:scale-[1.02]'
                      }`}
                    >
                      {isOpened ? (
                        <>
                          <span
                            className={`rarity-pill-${toy.rarity} absolute right-1.5 top-1.5 rounded-full px-1.5 py-0.5 text-[9px] font-black`}
                          >
                            {toy.rarity}
                          </span>
                          <div
                            className="h-8 w-8 rounded-full border-2 border-white shadow-inner"
                            style={{
                              background: `linear-gradient(135deg, ${toy.baseColor}, ${toy.accentColor})`,
                            }}
                          />
                          <div className="mt-1 truncate text-[11px] font-black">{toy.name}</div>
                          <div className="text-[9px] font-semibold text-[#7C6599]">
                            {slot.openedBy}
                          </div>
                        </>
                      ) : (
                        <>
                          <span className="text-lg font-black text-[#9D4EDD]">?</span>
                          <span className="text-[11px] font-extrabold text-[#5B4573]">
                            #{slot.index} 盲盒
                          </span>
                          <span className="text-[9px] font-bold text-[#FF5D8F]">
                            {groupCaseFreeOpensLeft > 0 ? '点击免费拆' : '待好友拼团'}
                          </span>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>

              {allOpened && !groupCaseBonusClaimed ? (
                <button
                  type="button"
                  onClick={() => {
                    soundSynth.playStarUp();
                    if (claimGroupCaseBonus()) {
                      pushToast('👑 端整盒团长专属 SSR/UR 隐藏盲盒已入托盘！', 'gold');
                      setActiveModal('none');
                      setTimeout(() => useGameStore.getState().openNextPendingBox(), 80);
                    }
                  }}
                  className="w-full rounded-2xl bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 py-3 text-sm font-black text-[#451A03] shadow-pop"
                >
                  👑 12/12 端盒达成！领取团长必出 SSR/UR 盲盒
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleShareGroupCase}
                    className="flex items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#FF5D8F] to-[#FF9F68] py-2.5 text-xs font-black text-white shadow-pop"
                  >
                    <Share2 className="h-4 w-4" />
                    邀请拼团 + 海报
                  </button>
                  <button
                    type="button"
                    disabled={allOpened}
                    onClick={() => {
                      soundSynth.playBoxPop();
                      const res = simulateFriendCaseOpen();
                      if (res) {
                        const toy = getToyById(res.toyId);
                        pushToast(`🎉 好友助拆 #${res.slotIndex} 格，开出了 ${toy.name} (${toy.rarity})！`, 'mint');
                      }
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-2xl bg-[#2F243A] py-2.5 text-xs font-black text-white disabled:opacity-45"
                  >
                    <UserPlus className="h-4 w-4 text-emerald-300" />
                    模拟好友助拆
                  </button>
                </div>
              )}

              {posterPreview && (
                <div className="space-y-2 rounded-2xl bg-white/80 p-3 text-center">
                  <img
                    src={posterPreview}
                    alt="端整盒分享海报"
                    className="mx-auto max-h-56 rounded-xl shadow"
                  />
                  <button
                    type="button"
                    onClick={() => downloadDataUrl(posterPreview, `popdrop-group-case-${groupCase.id}.png`)}
                    className="inline-flex items-center gap-1 rounded-full bg-[#FF5D8F] px-4 py-1.5 text-xs font-black text-white"
                  >
                    <Download className="h-3.5 w-3.5" />
                    下载高清 PNG 海报
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3">
              {/* Recent Social Log */}
              {socialLog.length > 0 && (
                <div className="space-y-1 rounded-2xl bg-white/75 p-2.5">
                  <div className="text-[11px] font-black text-[#5B4573]">最近串门动态</div>
                  {socialLog.slice(0, 3).map((entry) => (
                    <div key={entry.id} className="text-[11px] text-[#6D5885]">
                      · {entry.text}
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={handleShareVisitPrank}
                className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#FF5D8F] to-[#7C3AED] py-2.5 text-xs font-black text-white shadow"
              >
                <Share2 className="h-4 w-4" />
                发送串门涂鸦邀请链接 (+10 兑换币)
              </button>

              {/* 12 AI Toy Shopkeepers Directory */}
              <div className="space-y-2">
                {AI_SHOPKEEPERS.map((sk) => (
                  <div
                    key={sk.id}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-white/80 p-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-2xl text-lg shadow-inner ring-1 ring-white"
                        style={{ backgroundColor: sk.avatarBg }}
                      >
                        {sk.avatarUrl ? (
                          <img
                            src={sk.avatarUrl}
                            alt={sk.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          sk.avatarEmoji
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-black">{sk.name}</span>
                          <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[9px] font-bold text-purple-700">
                            {MACHINES_CONFIG[sk.machineId].name}
                          </span>
                        </div>
                        <div className="truncate text-[10px] text-[#7C6599]">{sk.tagline}</div>
                      </div>
                    </div>

                    <div className="flex shrink-0 gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          soundSynth.playUiTap();
                          setActiveModal('none');
                          triggerSocialEvent('graffiti', sk.id);
                        }}
                        className="flex items-center gap-0.5 rounded-xl bg-pink-100 px-2 py-1.5 text-[10px] font-black text-pink-700"
                        title="机台涂鸦恶作剧"
                      >
                        <Paintbrush className="h-3 w-3" />
                        涂鸦
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundSynth.playUiTap();
                          setActiveModal('none');
                          triggerSocialEvent('sweep', sk.id);
                        }}
                        className="flex items-center gap-0.5 rounded-xl bg-amber-100 px-2 py-1.5 text-[10px] font-black text-amber-800"
                        title="仓库大扫货"
                      >
                        <Package className="h-3 w-3" />
                        扫货
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
