export const interstitialPolicy = { completionsPerAd: 3, minimumIntervalMs: 15 * 60_000 };

export function canShowInterstitial(completions: number, lastShown: number | undefined, now: number) {
  return completions >= interstitialPolicy.completionsPerAd &&
    (lastShown === undefined || now - lastShown >= interstitialPolicy.minimumIntervalMs);
}
