export type LessonPlayer = {
  destroy(): void;
  getPlayerState(): number;
  getPlaybackRate(): number;
  getAvailablePlaybackRates(): number[];
  getCurrentTime(): number;
  getDuration(): number;
  pauseVideo(): void;
  playVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  setPlaybackRate(rate: number): void;
};

type PlayerEvent = {target: LessonPlayer};
export type PlayerHandlers = {
  onReady(event: PlayerEvent): void;
  onStateChange(event: PlayerEvent): void;
  onPlaybackRateChange(event: PlayerEvent): void;
  onError(): void;
};
type YoutubeAPI = {Player: new (frame: HTMLIFrameElement, options: {events: PlayerHandlers}) => LessonPlayer};
type YoutubeWindow = Window & {YT?: YoutubeAPI; onYouTubeIframeAPIReady?: () => void};
let loading: Promise<YoutubeAPI> | undefined;

export function loadYoutubePlayer() {
  const target = window as YoutubeWindow;
  if (target.YT?.Player) return Promise.resolve(target.YT);
  if (!loading) {
    loading = new Promise<YoutubeAPI>((resolve, reject) => {
      const script = document.createElement('script');
      const previous = target.onYouTubeIframeAPIReady;
      const cleanup = () => {
        clearTimeout(timeout);
        target.onYouTubeIframeAPIReady = previous;
      };
      const fail = () => {
        cleanup();
        script.remove();
        reject(Error('YouTube playback controls are unavailable.'));
      };
      const timeout = setTimeout(fail, 15000);
      target.onYouTubeIframeAPIReady = () => {
        const api = target.YT;
        if (!api?.Player) { fail(); return; }
        cleanup();
        resolve(api);
        previous?.();
      };
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = fail;
      document.head.append(script);
    }).catch(error => { loading = undefined; throw error; });
  }
  return loading;
}

const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
const fadeSeconds = 3;

export async function prepareLessonScreenshot(player: LessonPlayer, isActive: () => boolean, quietSince: number) {
  const state = player.getPlayerState();
  if (state !== 1 && state !== 2) throw Error('Start the video before taking a screenshot.');
  const wasPaused = state === 2;
  const originalTime = player.getCurrentTime();
  const rate = player.getPlaybackRate() || 1;
  const restore = () => {
    if (wasPaused && isActive()) {
      player.pauseVideo();
      player.seekTo(originalTime, true);
    }
  };
  try {
    if (wasPaused) {
      // YouTube shows its own overlay on paused frames. Approach the selected point
      // during playback so the player has time to dismiss its controls.
      player.seekTo(Math.max(0, originalTime - (fadeSeconds + .25) * rate), true);
      player.playVideo();
    }
    const deadline = performance.now() + 10000;
    let playingSince = wasPaused ? 0 : quietSince;
    while (performance.now() < deadline) {
      if (!isActive()) throw Error('Reopen the lesson to capture the video.');
      if (player.getPlayerState() === 1) {
        if (!playingSince) playingSince = performance.now();
        if (performance.now() - playingSince >= fadeSeconds * 1000) return restore;
      } else {
        playingSince = 0;
      }
      await sleep(80);
    }
    throw Error('The video did not stay playing long enough to take a screenshot. Try a point farther from the end.');
  } catch (error) {
    restore();
    throw error;
  }
}
