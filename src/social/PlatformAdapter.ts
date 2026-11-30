export type AdPlacement = 'tokens_refill' | 'side_rails' | 'double_reward';

export interface SharePayload {
  title: string;
  text: string;
  url: string;
}

export interface IPlatformAdapter {
  readonly platformName: string;
  showRewardedAd(placement: AdPlacement): Promise<{ rewarded: boolean; reason?: string }>;
  share(payload: SharePayload): Promise<{ shared: boolean; method: 'native' | 'clipboard' }>;
  haptic(style: 'light' | 'medium' | 'heavy'): void;
  saveCloud(key: string, json: string): Promise<void>;
  loadCloud(key: string): Promise<string | null>;
}

/**
 * Default Web adapter ready to be swapped cleanly with CrazyGames,
 * YouTube Playables, or WeChat Mini-Game SDKs without touching gameplay code.
 */
class WebPlatformAdapter implements IPlatformAdapter {
  public readonly platformName = 'web-standalone';

  public async showRewardedAd(_placement: AdPlacement): Promise<{ rewarded: boolean; reason?: string }> {
    // Simulated Rewarded Ad delay (short, responsive for web & QA)
    await new Promise((resolve) => setTimeout(resolve, 650));
    return { rewarded: true };
  }

  public async share(payload: SharePayload): Promise<{ shared: boolean; method: 'native' | 'clipboard' }> {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(payload.url);
        return { shared: true, method: 'clipboard' };
      }
    } catch {
      // Fall through to legacy textarea copy
    }

    try {
      const ta = document.createElement('textarea');
      ta.value = payload.url;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      return { shared: true, method: 'clipboard' };
    } catch {
      return { shared: false, method: 'clipboard' };
    }
  }

  public haptic(style: 'light' | 'medium' | 'heavy'): void {
    if (typeof navigator === 'undefined' || !navigator.vibrate) return;
    // Guard against Chrome intervention warning before first user gesture
    const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
    if (ua && !ua.hasBeenActive) return;
    const ms = style === 'heavy' ? 35 : style === 'medium' ? 18 : 8;
    try {
      navigator.vibrate(ms);
    } catch {
      // Ignore on unsupported browsers
    }
  }

  public async saveCloud(key: string, json: string): Promise<void> {
    try {
      localStorage.setItem(key, json);
    } catch {
      // Storage quota fallback
    }
  }

  public async loadCloud(key: string): Promise<string | null> {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }
}

export const platformAdapter: IPlatformAdapter = new WebPlatformAdapter();
