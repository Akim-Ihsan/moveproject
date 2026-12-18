import { OFFICIAL_MOVE_ASSETS } from '../data/officialMoveFront';
import { MovePhase, PHASE_META } from '../types/move';

export interface StampPhotoOptions {
  phaseTag: MovePhase;
  includeMoveLogo?: boolean;
  locationLabel?: string;
  dateLabel?: string;
  maxWidth?: number;
  quality?: number;
}

const PHASE_BADGE_COLORS: Record<MovePhase, { bg: string; accent: string; tagText: string }> = {
  [MovePhase.INVESTIGATION]: {
    bg: '#1E1B4B',
    accent: '#F59E0B',
    tagText: '01 · INVESTIGATION',
  },
  [MovePhase.ACTION]: {
    bg: '#171326',
    accent: '#10B981',
    tagText: '02 · ACTION',
  },
  [MovePhase.REFLECTION]: {
    bg: '#2E1065',
    accent: '#A78BFA',
    tagText: '03 · REFLECTION',
  },
  [MovePhase.DEMONSTRATION]: {
    bg: '#1F2937',
    accent: '#FBBF24',
    tagText: '04 · DEMONSTRATION',
  },
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar untuk watermarking.'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca berkas foto.'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Stamps a raw dataURL or File with the official MOVE logo and selected MOVE stage tag
 * (Investigation, Action, Reflection, Demonstration) and compresses under Firestore's field limit.
 */
export async function stampMovePhotoFromDataUrl(
  rawDataUrl: string,
  options: StampPhotoOptions
): Promise<string> {
  const {
    phaseTag,
    includeMoveLogo = true,
    locationLabel = 'SMKN 1 Geger · Kab. Madiun',
    dateLabel = new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }),
    maxWidth = 720,
    quality = 0.72,
  } = options;

  const baseImg = await loadImage(rawDataUrl);
  const scale = Math.min(1, maxWidth / Math.max(1, baseImg.width));
  const w = Math.max(320, Math.round(baseImg.width * scale));
  const h = Math.max(220, Math.round(baseImg.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas tidak tersedia pada browser ini.');
  }

  // 1. Draw photo
  ctx.drawImage(baseImg, 0, 0, w, h);

  // 2. Subtle bottom contrast scrim for crisp readability
  const barHeight = Math.max(66, Math.round(h * 0.17));
  const scrim = ctx.createLinearGradient(0, h - barHeight - 28, 0, h);
  scrim.addColorStop(0, 'rgba(15, 12, 28, 0)');
  scrim.addColorStop(0.45, 'rgba(15, 12, 28, 0.72)');
  scrim.addColorStop(1, 'rgba(15, 12, 28, 0.92)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, h - barHeight - 28, w, barHeight + 28);

  const pad = Math.max(14, Math.round(w * 0.025));
  const badgeStyle = PHASE_BADGE_COLORS[phaseTag];

  // 3. Top-left Official MOVE Logo Plate (if enabled)
  if (includeMoveLogo) {
    try {
      const logoImg = await loadImage(OFFICIAL_MOVE_ASSETS.logo);
      const logoH = Math.max(26, Math.round(h * 0.068));
      const logoW = Math.round((logoImg.width / Math.max(1, logoImg.height)) * logoH);
      const platePadX = 10;
      const platePadY = 6;

      ctx.save();
      drawRoundedRect(ctx, pad, pad, logoW + platePadX * 2, logoH + platePadY * 2, 10);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.drawImage(logoImg, pad + platePadX, pad + platePadY, logoW, logoH);
      ctx.restore();
    } catch {
      // Fallback text crest if logo asset fails to draw
      ctx.save();
      drawRoundedRect(ctx, pad, pad, 124, 30, 8);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.fill();
      ctx.fillStyle = '#202124';
      ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText('MOVE SMKN 1 GEGER', pad + 10, pad + 20);
      ctx.restore();
    }
  }

  // 4. Top-right Stage Tag Plate (e.g., 01 · INVESTIGATION)
  const tagFontSize = Math.max(11, Math.round(w * 0.018));
  ctx.font = `800 ${tagFontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  const tagText = badgeStyle.tagText;
  const tagMetrics = ctx.measureText(tagText);
  const tagPadX = 12;
  const tagH = Math.max(26, tagFontSize + 14);
  const tagW = tagMetrics.width + tagPadX * 2 + 12;
  const tagX = w - pad - tagW;
  const tagY = pad;

  ctx.save();
  drawRoundedRect(ctx, tagX, tagY, tagW, tagH, 9);
  ctx.fillStyle = badgeStyle.bg;
  ctx.fill();
  ctx.strokeStyle = badgeStyle.accent;
  ctx.lineWidth = 1.75;
  ctx.stroke();

  // Accent indicator bar inside tag
  drawRoundedRect(ctx, tagX + 7, tagY + 6, 4, tagH - 12, 2);
  ctx.fillStyle = badgeStyle.accent;
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'middle';
  ctx.fillText(tagText, tagX + 18, tagY + tagH / 2 + 0.5);
  ctx.restore();

  // 5. Bottom Metadata Strip (Stage label + Free Service Principle + Location/Date)
  const titleFontSize = Math.max(12, Math.round(w * 0.02));
  const subFontSize = Math.max(10, Math.round(w * 0.0155));
  const phaseLabel = PHASE_META[phaseTag].label;

  ctx.save();
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#FCD34D';
  ctx.font = `800 ${titleFontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(`MOVE · Tahap ${phaseLabel} · Layanan Masyarakat Gratis`, pad, h - pad - subFontSize - 6);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.font = `500 ${subFontSize}px "DM Sans", system-ui, sans-serif`;
  const cleanLoc = locationLabel.trim().slice(0, 56) || 'SMKN 1 Geger · Kab. Madiun';
  ctx.fillText(`${cleanLoc}  •  ${dateLabel}`, pad, h - pad);
  ctx.restore();

  // Ensure resulting dataUrl stays comfortably below Firestore's 220,000-char limit
  let currentQuality = quality;
  let dataUrl = canvas.toDataURL('image/jpeg', currentQuality);
  while (dataUrl.length > 205000 && currentQuality > 0.35) {
    currentQuality -= 0.1;
    dataUrl = canvas.toDataURL('image/jpeg', currentQuality);
  }
  return dataUrl;
}

export async function readAndStampMovePhoto(
  file: File,
  options: StampPhotoOptions
): Promise<{ rawDataUrl: string; stampedDataUrl: string }> {
  const rawDataUrl = await readFileAsDataUrl(file);
  const stampedDataUrl = await stampMovePhotoFromDataUrl(rawDataUrl, options);
  return { rawDataUrl, stampedDataUrl };
}
