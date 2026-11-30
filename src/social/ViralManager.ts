import {
  SERIES_01_TOYS,
  SHOWCASE_THEMES,
  getToyById,
  type ShowcaseThemeId,
} from '../data/series01';

export type ViralMode = 'group_case' | 'borrow_luck' | 'showcase' | 'raid';

export interface GroupCaseSlot {
  index: number; // 1..12
  toyId: string;
  openedBy: string | null;
}

export interface GroupCasePayload {
  id: string;
  host: string;
  slots: GroupCaseSlot[];
}

export interface BorrowLuckPayload {
  id: string;
  host: string;
  luckBoost: number; // 0..100
  helpers: string[];
}

export interface ShowcasePayload {
  host: string;
  theme: ShowcaseThemeId;
  ownedIds: string[];
  spareIds: string[];
}

export interface RaidPayload {
  host: string;
  power: number;
  message: string;
}

export type IncomingViralLink =
  | { mode: 'group_case'; data: GroupCasePayload }
  | { mode: 'borrow_luck'; data: BorrowLuckPayload }
  | { mode: 'showcase'; data: ShowcasePayload }
  | { mode: 'raid'; data: RaidPayload };

/** UTF-8 safe compact Base64URL codec */
export function encodePayload(obj: unknown): string {
  const json = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodePayload<T>(encoded: string): T | null {
  try {
    const padded = encoded.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((encoded.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

export function buildViralUrl(mode: ViralMode, payload: unknown): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  const encoded = encodePayload(payload);
  return `${base}?mode=${mode}&payload=${encoded}`;
}

export function parseIncomingViralUrl(): IncomingViralLink | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('mode') as ViralMode | null;
  if (!mode) return null;
  const rawPayload = params.get('payload');

  if (mode === 'group_case') {
    const decoded = rawPayload ? decodePayload<GroupCasePayload>(rawPayload) : null;
    if (decoded && Array.isArray(decoded.slots) && decoded.slots.length === 12) {
      return { mode: 'group_case', data: decoded };
    }
    // Graceful fallback so bare `?mode=group_case` works directly in testing
    return { mode: 'group_case', data: generateFreshGroupCase('星糖团长') };
  }

  if (mode === 'borrow_luck') {
    const decoded = rawPayload ? decodePayload<BorrowLuckPayload>(rawPayload) : null;
    return {
      mode: 'borrow_luck',
      data: decoded ?? {
        id: 'GOLD-' + Math.random().toString(36).slice(2, 6).toUpperCase(),
        host: '星糖收藏家',
        luckBoost: 25,
        helpers: ['小糖豆'],
      },
    };
  }

  if (mode === 'showcase') {
    const decoded = rawPayload ? decodePayload<ShowcasePayload>(rawPayload) : null;
    return {
      mode: 'showcase',
      data: decoded ?? {
        host: '潮玩达人',
        theme: 'cyber',
        ownedIds: ['S01-01', 'S01-02', 'S01-04', 'S01-10', 'S01-11', 'S01-13'],
        spareIds: ['S01-01', 'S01-04', 'S01-10'],
      },
    };
  }

  if (mode === 'raid') {
    const decoded = rawPayload ? decodePayload<RaidPayload>(rawPayload) : null;
    return {
      mode: 'raid',
      data: decoded ?? {
        host: '捣蛋好友',
        power: 1.35,
        message: '空投一颗星糖炸弹娃帮你震落盲盒，顺走 1 盒常规款嘿嘿！',
      },
    };
  }

  return null;
}

/**
 * Create a 12-box Virtual Display Case (端整盒):
 * Strictly non-duplicate among slots 1-12; hidden SSR/UR replaces 1 regular slot.
 */
export function generateFreshGroupCase(hostName = '我'): GroupCasePayload {
  const regulars = SERIES_01_TOYS.filter((t) => !t.isHidden).map((t) => t.id); // 12 unique (9R + 3SR)
  const pool = [...regulars];

  // 28% chance a hidden SSR/UR replaces 1 random regular slot in the case
  const hiddenRoll = Math.random();
  if (hiddenRoll < 0.08) {
    pool[Math.floor(Math.random() * pool.length)] = 'S01-14';
  } else if (hiddenRoll < 0.28) {
    pool[Math.floor(Math.random() * pool.length)] = 'S01-13';
  }

  // Fisher-Yates shuffle
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  return {
    id: 'CASE-' + Math.random().toString(36).slice(2, 7).toUpperCase(),
    host: hostName,
    slots: pool.map((toyId, idx) => ({
      index: idx + 1,
      toyId,
      openedBy: null,
    })),
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Generates a 9:16 HTML5 Canvas Share Poster for 12-box Group Case.
 */
export function generateGroupCasePoster(groupCase: GroupCasePayload): string {
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 1280;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Pastel Studio Gradient Backdrop
  const grad = ctx.createLinearGradient(0, 0, 0, 1280);
  grad.addColorStop(0, '#FFF5EC');
  grad.addColorStop(0.5, '#F5E7FB');
  grad.addColorStop(1, '#E2E8FF');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 720, 1280);

  // Decorative studio soft blobs
  ctx.fillStyle = 'rgba(255, 180, 162, 0.28)';
  ctx.beginPath();
  ctx.arc(110, 180, 140, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(189, 178, 255, 0.30)';
  ctx.beginPath();
  ctx.arc(620, 1080, 170, 0, Math.PI * 2);
  ctx.fill();

  // Header Badge
  drawRoundedRect(ctx, 180, 56, 360, 48, 24);
  ctx.fillStyle = '#FF6B9D';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 24px "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('POP DROP! 潮玩推推盒', 360, 88);

  // Title
  ctx.fillStyle = '#2F243A';
  ctx.font = 'bold 46px "PingFang SC", sans-serif';
  ctx.fillText('星糖漫游 · 12盒端箱拼团', 360, 164);

  const openedCount = groupCase.slots.filter((s) => s.openedBy).length;
  ctx.fillStyle = '#6D5885';
  ctx.font = '600 24px "PingFang SC", sans-serif';
  ctx.fillText(`端箱编号 ${groupCase.id}  |  已拆 ${openedCount}/12 盒 · 严选不重款`, 360, 210);

  // Outer Acrylic Case Frame
  drawRoundedRect(ctx, 48, 248, 624, 710, 36);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.stroke();

  // 3x4 Grid of Blind Boxes
  const cols = 3;
  const cellW = 178;
  const cellH = 152;
  const startX = 76;
  const startY = 278;
  const gapX = 18;
  const gapY = 16;

  groupCase.slots.forEach((slot, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = startX + col * (cellW + gapX);
    const y = startY + row * (cellH + gapY);
    const toy = getToyById(slot.toyId);

    drawRoundedRect(ctx, x, y, cellW, cellH, 22);
    if (slot.openedBy) {
      ctx.fillStyle = toy.baseColor;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = toy.accentColor;
      ctx.stroke();

      // Rarity tag
      drawRoundedRect(ctx, x + 12, y + 12, 54, 26, 13);
      ctx.fillStyle = toy.rarity === 'UR' ? '#EC4899' : toy.rarity === 'SSR' ? '#7C3AED' : toy.rarity === 'SR' ? '#F472B6' : '#8B7BA4';
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(toy.rarity, x + 39, y + 30);

      // Cute chibi icon circle
      ctx.fillStyle = toy.accentColor;
      ctx.beginPath();
      ctx.arc(x + cellW / 2, y + 72, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2F243A';
      ctx.beginPath();
      ctx.arc(x + cellW / 2 - 8, y + 70, 3.5, 0, Math.PI * 2);
      ctx.arc(x + cellW / 2 + 8, y + 70, 3.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#2F243A';
      ctx.font = 'bold 19px "PingFang SC", sans-serif';
      ctx.fillText(toy.name, x + cellW / 2, y + 122);

      ctx.fillStyle = '#6B5A7E';
      ctx.font = '14px "PingFang SC", sans-serif';
      ctx.fillText(`by ${slot.openedBy}`, x + cellW / 2, y + 142);
    } else {
      const boxGrad = ctx.createLinearGradient(x, y, x + cellW, y + cellH);
      boxGrad.addColorStop(0, '#FFE4EE');
      boxGrad.addColorStop(1, '#DDD6FE');
      ctx.fillStyle = boxGrad;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();

      ctx.fillStyle = '#7C3AED';
      ctx.font = 'bold 38px sans-serif';
      ctx.fillText('?', x + cellW / 2, y + 84);

      ctx.fillStyle = '#5B4B75';
      ctx.font = 'bold 17px "PingFang SC", sans-serif';
      ctx.fillText(`#${slot.index} 待好友拆盒`, x + cellW / 2, y + 128);
    }
  });

  // Footer CTA Card
  drawRoundedRect(ctx, 48, 988, 624, 232, 32);
  ctx.fillStyle = '#2F243A';
  ctx.fill();

  ctx.fillStyle = '#FFD166';
  ctx.font = 'bold 28px "PingFang SC", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('🎁 帮我拆一盒，免费领同款盲盒！', 84, 1050);

  ctx.fillStyle = '#E9D5FF';
  ctx.font = '22px "PingFang SC", sans-serif';
  ctx.fillText('· 12 格全端齐，团长必出 SSR/UR 隐藏款', 84, 1098);
  ctx.fillText('· 1秒免教程直接物理摇盒 · 撕袋出娃', 84, 1136);
  ctx.fillText('· 复制链接打开即可立即开拆', 84, 1174);

  // Decorative mini QR badge
  drawRoundedRect(ctx, 540, 1030, 102, 102, 16);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.fillStyle = '#2F243A';
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      if ((r + c * 3 + groupCase.id.charCodeAt(r % groupCase.id.length)) % 2 === 0) {
        ctx.fillRect(554 + c * 15, 1044 + r * 15, 12, 12);
      }
    }
  }
  ctx.fillStyle = '#C4B5FD';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('POP DROP', 591, 1156);

  return canvas.toDataURL('image/png');
}

/**
 * Generates a 9:16 HTML5 Canvas Poster for 3D Acrylic Showcase & 1:1 Swap.
 */
export function generateShowcasePoster(
  ownedIds: string[],
  spareIds: string[],
  themeId: ShowcaseThemeId,
  snapshotDataUrl?: string,
): Promise<string> {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 1280;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      resolve('');
      return;
    }

    const theme = SHOWCASE_THEMES[themeId];
    const grad = ctx.createLinearGradient(0, 0, 0, 1280);
    grad.addColorStop(0, theme.bgTop);
    grad.addColorStop(1, theme.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 720, 1280);

    const isDark = themeId !== 'cream';
    const textPrimary = isDark ? '#FFFFFF' : '#2F243A';
    const textSecondary = isDark ? '#D8B4FE' : '#6D5885';

    const finishPoster = () => {
      // Header
      drawRoundedRect(ctx, 185, 48, 350, 46, 23);
      ctx.fillStyle = theme.accentLed;
      ctx.fill();
      ctx.fillStyle = isDark ? '#1B112B' : '#FFFFFF';
      ctx.font = 'bold 22px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`POP DROP! · ${theme.name}展柜`, 360, 79);

      ctx.fillStyle = textPrimary;
      ctx.font = 'bold 44px "PingFang SC", sans-serif';
      ctx.fillText(`我的星糖娃柜：${ownedIds.length}/14`, 360, 152);

      ctx.fillStyle = textSecondary;
      ctx.font = '600 22px "PingFang SC", sans-serif';
      const swapHint =
        spareIds.length > 0
          ? `多余 ${spareIds.length} 款可 1:1 互换 · 点击链接换娃`
          : 'Series 01 星糖漫游 · 持续收集中！';
      ctx.fillText(swapHint, 360, 194);

      // Roster pill strip below snapshot
      drawRoundedRect(ctx, 44, 830, 632, 396, 30);
      ctx.fillStyle = isDark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.82)';
      ctx.fill();
      ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = textPrimary;
      ctx.font = 'bold 24px "PingFang SC", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Series 01 图鉴进度', 76, 878);

      const cols = 7;
      SERIES_01_TOYS.forEach((toy, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const cx = 104 + col * 84;
        const cy = 946 + row * 94;
        const isOwned = ownedIds.includes(toy.id);
        const isSpare = spareIds.includes(toy.id);

        ctx.beginPath();
        ctx.arc(cx, cy, 30, 0, Math.PI * 2);
        ctx.fillStyle = isOwned ? toy.baseColor : isDark ? 'rgba(255,255,255,0.12)' : 'rgba(130,110,160,0.14)';
        ctx.fill();
        ctx.lineWidth = isSpare ? 4 : 2;
        ctx.strokeStyle = isSpare ? '#FF5D8F' : isOwned ? toy.accentColor : 'transparent';
        ctx.stroke();

        ctx.fillStyle = isOwned ? '#2F243A' : textSecondary;
        ctx.font = 'bold 14px "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(isOwned ? toy.name.slice(0, 2) : '?', cx, cy + 5);

        if (isSpare) {
          drawRoundedRect(ctx, cx - 22, cy + 20, 44, 18, 9);
          ctx.fillStyle = '#FF5D8F';
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 11px sans-serif';
          ctx.fillText('可换', cx, cy + 33);
        }
      });

      ctx.fillStyle = textSecondary;
      ctx.font = '600 20px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('《POP DROP! 潮玩推推盒》 · 3D 亚克力透明娃柜晒图', 360, 1188);

      resolve(canvas.toDataURL('image/png'));
    };

    if (snapshotDataUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.save();
        drawRoundedRect(ctx, 44, 224, 632, 580, 32);
        ctx.clip();
        // Cover-fit WebGL snapshot
        const scale = Math.max(632 / img.width, 580 / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, 44 + (632 - dw) / 2, 224 + (580 - dh) / 2, dw, dh);
        ctx.restore();

        drawRoundedRect(ctx, 44, 224, 632, 580, 32);
        ctx.lineWidth = 4;
        ctx.strokeStyle = theme.ledColor;
        ctx.stroke();
        finishPoster();
      };
      img.onerror = finishPoster;
      img.src = snapshotDataUrl;
    } else {
      drawRoundedRect(ctx, 44, 224, 632, 580, 32);
      ctx.fillStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.6)';
      ctx.fill();
      finishPoster();
    }
  });
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
