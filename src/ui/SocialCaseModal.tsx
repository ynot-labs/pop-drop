import React, { useState } from 'react';
import {
  Bomb,
  Download,
  Gift,
  RefreshCw,
  Share2,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { getToyById } from '../data/series01';
import { soundSynth } from '../audio/SoundSynth';
import { platformAdapter } from '../social/PlatformAdapter';
import {
  buildViralUrl,
  downloadDataUrl,
  generateGroupCasePoster,
  type BorrowLuckPayload,
  type RaidPayload,
} from '../social/ViralManager';
import { useGameStore } from '../store/useGameStore';

interface SocialCaseModalProps {
  onTriggerRaidBomb: (hostName?: string) => void;
}

export const SocialCaseModal: React.FC<SocialCaseModalProps> = ({ onTriggerRaidBomb }) => {
  const activeModal = useGameStore((s) => s.activeModal);
  const groupCase = useGameStore((s) => s.groupCase);
  const groupCaseFreeOpensLeft = useGameStore((s) => s.groupCaseFreeOpensLeft);
  const groupCaseBonusClaimed = useGameStore((s) => s.groupCaseBonusClaimed);
  const goldenBox = useGameStore((s) => s.goldenBox);

  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const openGroupCaseSlot = useGameStore((s) => s.openGroupCaseSlot);
  const openSpecificBox = useGameStore((s) => s.openSpecificBox);
  const simulateFriendCaseOpen = useGameStore((s) => s.simulateFriendCaseOpen);
  const claimGroupCaseBonus = useGameStore((s) => s.claimGroupCaseBonus);
  const resetGroupCase = useGameStore((s) => s.resetGroupCase);
  const addBorrowLuckHelper = useGameStore((s) => s.addBorrowLuckHelper);
  const openGoldenBoxNow = useGameStore((s) => s.openGoldenBoxNow);
  const claimShareBonus = useGameStore((s) => s.claimShareBonus);
  const pushToast = useGameStore((s) => s.pushToast);

  const [tab, setTab] = useState<'case' | 'luck' | 'raid'>('case');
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
    if (claimShareBonus()) {
      pushToast('🔗 拼团链接已复制 & 海报已生成！奖励 +10 投放币', 'gold');
    } else {
      pushToast('🔗 拼团链接已复制 & 9:16 分享海报已生成！', 'mint');
    }
  };

  const handleSimulateFriend = () => {
    soundSynth.playBoxPop();
    const res = simulateFriendCaseOpen();
    if (!res) {
      pushToast('整箱 12 格已全部拆完！快领取团长隐藏款奖励吧！', 'gold');
      return;
    }
    const toy = getToyById(res.toyId);
    pushToast(`🎉 好友助拆 #${res.slotIndex} 格，开出了 ${toy.name} (${toy.rarity})！`, 'mint');
  };

  const handleClaimCaseBonus = () => {
    soundSynth.playStarUp();
    if (claimGroupCaseBonus()) {
      pushToast('👑 已发放团长专属 SSR/UR 隐藏盲盒至待拆托盘！', 'gold');
      setActiveModal('none');
      setTimeout(() => useGameStore.getState().openNextPendingBox(), 80);
    }
  };

  const handleShareBorrowLuck = async () => {
    soundSynth.playUiTap();
    const payload: BorrowLuckPayload = {
      id: goldenBox?.id ?? 'GOLD-DEMO',
      host: '我',
      luckBoost: goldenBox?.luckBoost ?? 0,
      helpers: goldenBox?.helpers ?? [],
    };
    const url = buildViralUrl('borrow_luck', payload);
    await platformAdapter.share({
      title: '欧气借运代摇！帮我摇出星云晶钻王！',
      text: '点一下帮我摇黄金盲盒 +25% 隐藏爆率，你也能领一盒新手礼！',
      url,
    });
    if (claimShareBonus()) {
      pushToast('🌟 借运链接已复制！今日分享奖励 +10 投放币', 'gold');
    } else {
      pushToast('🌟 欧气借运链接已复制！快发给好友代摇吧', 'gold');
    }
  };

  const handleShareRaid = async () => {
    soundSynth.playUiTap();
    const payload: RaidPayload = {
      host: '星糖捣蛋鬼',
      power: 1.4,
      message: '空投炸弹娃帮你震落盲盒，顺走 1 盒常规款！',
    };
    const url = buildViralUrl('raid', payload);
    await platformAdapter.share({
      title: '我向你的推推盒空投了一颗炸弹娃！',
      text: '快打开看看帮你震落了多少盲盒！',
      url,
    });
    pushToast('💣 好友捣蛋空投链接已复制！', 'pink');
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#1F1533]/70 p-3 backdrop-blur-md sm:p-5">
      <div className="glass-panel flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl text-[#2F243A]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/60 px-4 py-3">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-[#FF5D8F]" />
            <h2 className="text-base font-black">潮玩社交裂变中心</h2>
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
        <div className="grid grid-cols-3 gap-1.5 bg-white/40 p-2">
          {[
            { id: 'case', label: '12盒端整盒', icon: Gift },
            { id: 'luck', label: '欧气借运', icon: Sparkles },
            { id: 'raid', label: '好友捣蛋', icon: Bomb },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  soundSynth.playUiTap();
                  setTab(item.id as typeof tab);
                }}
                className={`flex items-center justify-center gap-1 rounded-2xl py-2 text-xs font-extrabold transition ${
                  active
                    ? 'bg-[#2F243A] text-white shadow'
                    : 'bg-white/70 text-[#5B4573] hover:bg-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Tab Body */}
        <div className="nice-scroll flex-1 space-y-3 overflow-y-auto p-4">
          {tab === 'case' && (
            <>
              <div className="flex items-center justify-between rounded-2xl bg-white/75 px-3 py-2 text-xs">
                <div>
                  <div className="font-black text-[#2F243A]">
                    端箱编号 {groupCase.id} · 进度 {openedCount}/12
                  </div>
                  <div className="text-[11px] text-[#7C6599]">
                    严选 12 格不重款 · 团长免费拆 2 格 (剩 {groupCaseFreeOpensLeft}) · 端满必得 SSR/UR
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

              {/* 12-Slot 3x4 Virtual Case Grid */}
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
                          : 'border-dashed border-pink-300 bg-gradient-to-br from-[#FFE8F0] to-[#EAE0FF] hover:scale-[1.02] active:scale-95'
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

              {/* Action Row */}
              {allOpened && !groupCaseBonusClaimed ? (
                <button
                  type="button"
                  onClick={handleClaimCaseBonus}
                  className="w-full rounded-2xl bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 py-3 text-sm font-black text-[#451A03] shadow-pop"
                >
                  👑 12/12 端盒达成！立即领取团长必出 SSR/UR 盲盒
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleShareGroupCase}
                    className="flex items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#FF5D8F] to-[#FF9F68] py-2.5 text-xs font-black text-white shadow-pop transition active:scale-95"
                  >
                    <Share2 className="h-4 w-4" />
                    邀请好友拼团 + 海报
                  </button>
                  <button
                    type="button"
                    onClick={handleSimulateFriend}
                    disabled={allOpened}
                    className="flex items-center justify-center gap-1.5 rounded-2xl bg-[#2F243A] py-2.5 text-xs font-black text-white transition active:scale-95 disabled:opacity-45"
                  >
                    <UserPlus className="h-4 w-4 text-emerald-300" />
                    模拟好友助拆
                  </button>
                </div>
              )}

              {posterPreview && (
                <div className="space-y-2 rounded-2xl bg-white/80 p-3 text-center">
                  <div className="text-xs font-extrabold text-[#5B4573]">
                    9:16 端整盒拼团海报预览
                  </div>
                  <img
                    src={posterPreview}
                    alt="端整盒分享海报"
                    className="mx-auto max-h-60 rounded-xl shadow"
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
          )}

          {tab === 'luck' && (
            <div className="space-y-3">
              <div className="rounded-3xl bg-gradient-to-br from-amber-100 via-yellow-50 to-orange-100 p-4 text-center shadow-inner">
                <div className="text-3xl">🌟</div>
                <h3 className="mt-1 text-base font-black text-amber-950">
                  欧气借运代摇 · 黄金超级盒
                </h3>
                <p className="mt-1 text-xs text-amber-900/80">
                  把黄金超级盒链接发给好友摇一摇，每位好友助摇增加{' '}
                  <strong className="text-pink-600">+25% 隐藏欧气值</strong>
                  ，好友也可免费领一盒新手礼！
                </p>

                {/* Luck Meter */}
                <div className="mt-3">
                  <div className="mb-1 flex justify-between text-xs font-extrabold text-amber-900">
                    <span>隐藏款欧气进度</span>
                    <span>+{goldenBox?.luckBoost ?? 0}% / 100%</span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-white/80">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 via-pink-500 to-violet-500 transition-all duration-300"
                      style={{ width: `${goldenBox?.luckBoost ?? 0}%` }}
                    />
                  </div>
                </div>

                {goldenBox && goldenBox.helpers.length > 0 && (
                  <div className="mt-2 flex flex-wrap justify-center gap-1">
                    {goldenBox.helpers.map((h, i) => (
                      <span
                        key={i}
                        className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold text-amber-900"
                      >
                        ✨ {h} 助摇 +25%
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleShareBorrowLuck}
                  className="flex items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 py-2.5 text-xs font-black text-white shadow"
                >
                  <Share2 className="h-4 w-4" />
                  复制借运链接
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundSynth.playBoxShake(1.8, 'SSR');
                    const names = ['欧皇小橘', '好运锦鲤', '星糖学姐', '水晶兔'];
                    addBorrowLuckHelper(names[Math.floor(Math.random() * names.length)]);
                    pushToast('✨ 模拟好友代摇成功！隐藏欧气值 +25%', 'gold');
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-2xl bg-[#2F243A] py-2.5 text-xs font-black text-white"
                >
                  <UserPlus className="h-4 w-4 text-amber-300" />
                  模拟好友借运 (+25%)
                </button>
              </div>

              {goldenBox ? (
                <button
                  type="button"
                  onClick={() => {
                    soundSynth.playUiTap();
                    setActiveModal('none');
                    openGoldenBoxNow();
                  }}
                  className="w-full rounded-2xl bg-gradient-to-r from-[#FF5D8F] to-[#B5179E] py-3 text-sm font-black text-white shadow-pop"
                >
                  🎁 立即摇拆黄金超级盒 (+{goldenBox.luckBoost}% 欧气)
                </button>
              ) : (
                <div className="rounded-2xl bg-white/75 p-3 text-center text-xs text-[#7C6599]">
                  当前尚未持有黄金超级盒 — 推落台面上的金色礼盒，或点「模拟好友借运」即可预先蓄能！
                </div>
              )}
            </div>
          )}

          {tab === 'raid' && (
            <div className="space-y-3">
              <div className="rounded-3xl bg-gradient-to-br from-pink-100 via-rose-50 to-purple-100 p-4 text-center">
                <div className="text-3xl">💣</div>
                <h3 className="mt-1 text-base font-black text-rose-950">好友推台捣蛋 · 炸弹娃空投</h3>
                <p className="mt-1 text-xs text-rose-900/80">
                  向好友发送捣蛋链接，将在好友台面空投一颗超重发光「星糖炸弹娃」，引发超大冲击波帮对方震松卡死的盲盒，并调皮地「顺走」1 盒常规盲盒！
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleShareRaid}
                  className="flex items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#FF477E] to-[#7C3AED] py-2.5 text-xs font-black text-white shadow"
                >
                  <Share2 className="h-4 w-4" />
                  复制捣蛋链接
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundSynth.playUiTap();
                    setActiveModal('none');
                    onTriggerRaidBomb('测试捣蛋鬼');
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-2xl bg-[#2F243A] py-2.5 text-xs font-black text-white"
                >
                  <Bomb className="h-4 w-4 text-pink-400" />
                  立即测试炸弹娃
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
