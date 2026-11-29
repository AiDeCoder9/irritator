/** Pure logic for the in-app updater. No React, no native modules. */

export const REPO = 'AiDeCoder9/irritator';
export const RELEASES_URL = `https://api.github.com/repos/${REPO}/releases?per_page=15`;

export type Latest = { build: number; tag: string; url: string; bytes: number; notes: string };

type Asset = { name?: string; size?: number; browser_download_url?: string };
type Release = { tag_name?: string; body?: string; draft?: boolean; assets?: Asset[] };

/** Pick the newest build-N release that carries an .apk. Returns null when there is none. */
export function pickLatest(releases: unknown): Latest | null {
  if (!Array.isArray(releases)) return null;
  let best: Latest | null = null;
  for (const r of releases as Release[]) {
    if (!r || r.draft) continue;
    const m = /^build-(\d+)$/.exec(r.tag_name ?? '');
    if (!m) continue;
    const apk = (r.assets ?? []).find((a) => (a.name ?? '').toLowerCase().endsWith('.apk') && a.browser_download_url);
    if (!apk) continue;
    const build = Number(m[1]);
    if (!best || build > best.build) best = { build, tag: r.tag_name!, url: apk.browser_download_url!, bytes: apk.size ?? 0, notes: (r.body ?? '').trim() };
  }
  return best;
}

/** The installed build number comes from Android's versionCode, which CI sets to the run number. */
export function installedBuild(nativeBuildVersion: string | null | undefined): number | null {
  const n = Number(nativeBuildVersion);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export type Verdict = 'newer' | 'same' | 'unknown';

export function compare(installed: number | null, latest: Latest | null): Verdict {
  if (installed == null || latest == null) return 'unknown';
  return latest.build > installed ? 'newer' : 'same';
}

export function mbText(bytes: number): string {
  if (!bytes) return '';
  return `${(bytes / 1_048_576).toFixed(0)} MB`;
}
