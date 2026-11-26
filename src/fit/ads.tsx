import Constants from 'expo-constants';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View, useWindowDimensions } from 'react-native';
import { Button, Txt } from './ui';
import { canShowInterstitial } from './ad-policy';

type Ads = typeof import('react-native-google-mobile-ads');
const configured = (Constants.expoConfig?.extra?.ads || __DEV__) &&
  Constants.executionEnvironment !== 'storeClient' && ['ios', 'android'].includes(Platform.OS);
const unit = Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_ADMOB_IOS_BANNER : process.env.EXPO_PUBLIC_ADMOB_ANDROID_BANNER;
const requestOptions = { requestNonPersonalizedAdsOnly: true };
const interstitialUnit = Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_ADMOB_IOS_INTERSTITIAL : process.env.EXPO_PUBLIC_ADMOB_ANDROID_INTERSTITIAL;
const rewardedUnit = Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_ADMOB_IOS_REWARDED : process.env.EXPO_PUBLIC_ADMOB_ANDROID_REWARDED;
let completions = 0;
let lastInterstitial: number | undefined;
let presenting = false;
let setup: Promise<Ads | undefined> | undefined;
let allowed = false;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const snapshot = () => allowed;
function setAllowed(next: boolean) {
  allowed = next;
  listeners.forEach(listener => listener());
}

function prepare() {
  if (!configured || (!__DEV__ && !unit)) return Promise.resolve(undefined);
  return setup ??= import('react-native-google-mobile-ads').then(async sdk => {
    const consent = await sdk.AdsConsent.gatherConsent();
    if (!consent.canRequestAds) return sdk;
    await sdk.default().initialize();
    setAllowed(true);
    return sdk;
  }).catch(() => undefined);
}

export function useFullscreenAd(format: 'interstitial' | 'rewarded') {
  const consent = useSyncExternalStore(subscribe, snapshot, () => false);
  const [status, setStatus] = useState<'unavailable' | 'loading' | 'ready' | 'showing'>('unavailable');
  const show = useRef<((reward?: () => void) => void) | undefined>(undefined);
  useEffect(() => {
    if (!configured) return;
    let mounted = true;
    let cleanup: (() => void) | undefined;
    void prepare().then(sdk => {
      if (!mounted || !sdk || !allowed) return;
      const rewarded = format === 'rewarded';
      const id = rewarded ? (__DEV__ ? sdk.TestIds.REWARDED : rewardedUnit) : (__DEV__ ? sdk.TestIds.INTERSTITIAL : interstitialUnit);
      if (!id) return;
      let loadedAt = 0;
      let ownPresentation = false;
      let onReward: (() => void) | undefined;
      function load() {
        setStatus('loading');
        ad.load();
      }
      function release() {
        if (ownPresentation) presenting = false;
        ownPresentation = false;
        onReward = undefined;
      }
      const handleEvent = ({ type }: { type: import('react-native-google-mobile-ads').AdEventType | import('react-native-google-mobile-ads').RewardedAdEventType }) => {
        if (type === sdk.AdEventType.LOADED || type === sdk.RewardedAdEventType.LOADED) {
          loadedAt = Date.now();
          setStatus('ready');
        } else if (type === sdk.RewardedAdEventType.EARNED_REWARD && ownPresentation) {
          const grant = onReward;
          onReward = undefined;
          grant?.();
        } else if (type === sdk.AdEventType.OPENED && !rewarded) {
          lastInterstitial = Date.now();
          completions = 0;
        } else if (type === sdk.AdEventType.CLOSED) {
          release();
          load();
        } else if (type === sdk.AdEventType.ERROR) {
          release();
          setStatus('unavailable');
        }
      };
      const ad = (() => {
        if (rewarded) {
          const instance = sdk.RewardedAd.createForAdRequest(id, requestOptions);
          instance.addAdEventsListener(handleEvent);
          return instance;
        }
        const instance = sdk.InterstitialAd.createForAdRequest(id, requestOptions);
        instance.addAdEventsListener(handleEvent);
        return instance;
      })();
      show.current = reward => {
        if (!rewarded) completions++;
        if (!allowed || presenting) return;
        const now = Date.now();
        if (!rewarded && !canShowInterstitial(completions, lastInterstitial, now)) return;
        if (!ad.loaded || now - loadedAt >= 60 * 60_000) {
          load();
          return;
        }
        presenting = ownPresentation = true;
        onReward = reward;
        setStatus('showing');
        void ad.show().catch(() => {
          if (!mounted) return;
          release();
          load();
        });
      };
      cleanup = () => {
        show.current = undefined;
        release();
        ad.destroy();
      };
      load();
    });
    return () => {
      mounted = false;
      cleanup?.();
    };
  }, [consent, format]);
  return { status: consent ? status : 'unavailable', show: (reward?: () => void) => show.current?.(reward) };
}

export function AdBanner() {
  const { t } = useTranslation();
  const [sdk, setSdk] = useState<Ads>();
  const [loaded, setLoaded] = useState(false);
  const consent = useSyncExternalStore(subscribe, snapshot, () => false);
  const { width } = useWindowDimensions();
  useEffect(() => {
    let mounted = true;
    void prepare().then(result => { if (mounted) setSdk(result); });
    return () => { mounted = false; };
  }, []);
  const id = __DEV__ ? sdk?.TestIds.BANNER : unit;
  if (!sdk || !id || !consent || width < 360) return null;
  const Banner = sdk.BannerAd;
  return <View style={{ alignItems: 'center', gap: 4 }}>
    {loaded && <Txt variant="label">{t('advertisement')}</Txt>}
    <Banner unitId={id} size={sdk.BannerAdSize.LARGE_ANCHORED_ADAPTIVE_BANNER} requestOptions={requestOptions}
      onAdLoaded={() => setLoaded(true)} onAdFailedToLoad={() => setLoaded(false)} />
  </View>;
}

export function AdPrivacy() {
  const { t } = useTranslation();
  const [error, setError] = useState(false);
  const [required, setRequired] = useState(false);
  useEffect(() => {
    if (!configured) return;
    let mounted = true;
    void import('react-native-google-mobile-ads').then(async sdk => {
      await prepare();
      const info = await sdk.AdsConsent.getConsentInfo();
      if (mounted) setRequired(info.privacyOptionsRequirementStatus === 'REQUIRED');
    }).catch(() => {});
    return () => { mounted = false; };
  }, []);
  if (!required) return null;
  return <>
    <Button label={t('adPrivacy')} tone="secondary" onPress={() => {
      setError(false);
      void import('react-native-google-mobile-ads').then(sdk => sdk.AdsConsent.showPrivacyOptionsForm())
        .then(info => {
          if (info.canRequestAds && !allowed) {
            setup = undefined;
            void prepare();
          } else setAllowed(info.canRequestAds);
          if (!info.canRequestAds) setup = undefined;
        })
        .catch(() => setError(true));
    }} />
    {error && <Txt variant="small">{t('error')}</Txt>}
  </>;
}
