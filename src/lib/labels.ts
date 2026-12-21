export const LABEL_SIZE_IDS = ["mini", "small", "standard", "large"] as const;
export type LabelSize = (typeof LABEL_SIZE_IDS)[number];

export const LABEL_SIZES: Record<
  LabelSize,
  { columns: number; qrMm: number; fontPt: number; paddingMm: number; gapMm: number }
> = {
  mini: { columns: 5, qrMm: 22, fontPt: 7, paddingMm: 2, gapMm: 2 },
  small: { columns: 3, qrMm: 24, fontPt: 8, paddingMm: 3, gapMm: 3 },
  standard: { columns: 2, qrMm: 36, fontPt: 10, paddingMm: 4, gapMm: 4 },
  large: { columns: 1, qrMm: 48, fontPt: 12, paddingMm: 5, gapMm: 5 },
};
