// How wide the live 3D body is drawn, from your own numbers. Height is never scaled, so layouts stay put.

export type BodyNumbers = { sex?: 'male' | 'female' | null; weightKg?: number | null; heightCm?: number | null; waistCm?: number | null; chestCm?: number | null; hipsCm?: number | null };

const MIN = 0.9;
const MAX = 1.2;
const clamp = (n: number) => Math.min(MAX, Math.max(MIN, n));

/** 1 is the stock body. Waist (and chest or hips when you have them) lead; weight and height are the fallback. */
export function widthScale(b: BodyNumbers): number {
  const female = b.sex === 'female';
  const parts: number[] = [];
  if (b.waistCm) parts.push(b.waistCm / (female ? 72 : 82));
  if (b.chestCm) parts.push(b.chestCm / (female ? 88 : 98));
  if (b.hipsCm) parts.push(b.hipsCm / (female ? 98 : 96));
  if (!parts.length && b.weightKg && b.heightCm && b.heightCm > 100) {
    const bmi = b.weightKg / (b.heightCm / 100) ** 2;
    parts.push(Math.sqrt(bmi / 22.5));
  }
  if (!parts.length) return 1;
  const r = parts.reduce((a, x) => a + x, 0) / parts.length;
  // Soften it: the body is a stand-in, not a scan.
  return Math.round(clamp(1 + (r - 1) * 0.85) * 100) / 100;
}
