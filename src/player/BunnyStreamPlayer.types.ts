import type { ViewProps } from 'react-native';

export type PlayerPlaybackState =
  'idle' | 'loading' | 'ready' | 'playing' | 'paused' | 'ended' | 'error';

export type PlayerWatermark = Readonly<{
  imageUrl: string;
  position?: 'topLeading' | 'topTrailing' | 'bottomLeading' | 'bottomTrailing' | 'center';
  relativeWidth?: number;
  opacity?: number;
  margin?: number;
}>;

export type PlayerReadyEvent = Readonly<{
  videoId: string;
  durationMs: number;
}>;

export type PlayerStateChangeEvent = Readonly<{
  state: string;
  positionMs: number;
}>;

export type PlayerProgressEvent = Readonly<{
  positionMs: number;
  durationMs: number;
  progress: number;
}>;

/**
 * Stable failure classes reported in {@link PlayerErrorEvent.category}.
 * 'unavailable' covers terminal refusals — a CDN 403 (geo-blocking,
 * referrer protection or token auth are deliberately not told apart) or a
 * DNS-sinkholed CDN host, or an Android /play/settings response with status
 * 401/403/404/410; do not auto-retry it. 'network' means the device
 * lost connectivity and retrying can help. 'unknown' is everything else.
 */
export type PlayerErrorCategory = 'unavailable' | 'network' | 'unknown';

export type PlayerErrorEvent = Readonly<{
  code: string;
  message: string;
  nativeCode?: string;
  /** See {@link PlayerErrorCategory}. */
  category?: PlayerErrorCategory;
  /** HTTP status from a CDN or /play/settings failure, when reported (Android only). */
  httpStatus?: number;
}>;

export type PlayerBufferingEvent = Readonly<{
  isBuffering: boolean;
}>;

export type PlayerPositionEvent = Readonly<{
  positionMs: number;
  durationMs: number;
}>;

export type PlayerVolumeChangeEvent = Readonly<{
  volume: number;
  isMuted: boolean;
}>;

export type PlayerPlaybackRateChangeEvent = Readonly<{
  rate: number;
}>;

export type PlayerVideoSizeChangeEvent = Readonly<{
  width: number;
  height: number;
}>;

export type PlayerPlaybackErrorEvent = Readonly<{
  message: string;
}>;

// --- Chapters, moments, retention graph ---

export type Chapter = Readonly<{
  startTimeMs: number;
  endTimeMs: number;
  title: string;
}>;

export type Moment = Readonly<{
  label: string;
  timestampMs: number;
}>;

export type RetentionGraphEntry = Readonly<{
  x: number;
  y: number;
}>;

export type ChaptersUpdatedEvent = Readonly<{
  chapters: Chapter[];
}>;

export type MomentsUpdatedEvent = Readonly<{
  moments: Moment[];
}>;

export type RetentionGraphUpdatedEvent = Readonly<{
  points: RetentionGraphEntry[];
}>;

// --- Resume position ---

export type PlaybackPosition = Readonly<{
  videoId: string;
  positionMs: number;
  durationMs: number;
  watchPercentage: number;
  timestamp: number;
  videoTitle?: string;
}>;

export type ResumeConfig = Readonly<{
  retentionDays?: number;
  minimumWatchMs?: number;
  resumeThreshold?: number;
  nearEndThreshold?: number;
  enableAutoSave?: boolean;
  saveIntervalMs?: number;
}>;

export type ResumePositionAvailableEvent = Readonly<{
  position: PlaybackPosition;
}>;

// --- Cast handover ---

/** Which engine is in charge of playback. Reported by `onPlayerTypeChange`. */
export type PlayerType = 'default' | 'cast';

export type PlayerTypeChangeEvent = Readonly<{
  playerType: PlayerType;
}>;

// --- Audio / subtitle tracks ---

/** One selectable audio or subtitle track of the current VOD playback. */
export type PlayerMediaTrack = Readonly<{
  /**
   * Pass to `setAudioTrack` / `setSubtitleTrack`. Subtitle ids are the
   * caption language code; audio ids are the manifest track id when it is
   * unique, otherwise a generated `audio-<position>` id that is unique within
   * the list. Treat ids as opaque.
   */
  id: string;
  /** Display name from the manifest or the caption upload, when it has one. */
  label?: string;
  /** Language code, for example `en`, when known. */
  language?: string;
}>;

/**
 * Audio and subtitle tracks of the current VOD playback and the active
 * selection. Reported by `onTracksChange` (Android only).
 *
 * Subtitles are the captions uploaded to the video in Bunny Stream; subtitle
 * tracks embedded in the HLS manifest are not listed.
 */
export type PlayerTracks = Readonly<{
  audio: readonly PlayerMediaTrack[];
  subtitles: readonly PlayerMediaTrack[];
  /** Id of the playing audio track, or `null` before the player picks one. */
  selectedAudioId: string | null;
  /** Id of the shown subtitle track, or `null` when subtitles are off. */
  selectedSubtitleId: string | null;
}>;

export type TracksChangeEvent = Readonly<{
  tracks: PlayerTracks;
}>;

export type LiveVideoSizeChangeEvent = PlayerVideoSizeChangeEvent;

export type LiveStateChangeEvent = Readonly<{
  state: 'loading' | 'offline' | 'countdown' | 'trailer' | 'live' | 'vod';
  isLive: boolean;
  reason?: string;
  targetEpochMs?: number;
  title?: string;
  videoId?: string;
  message?: string;
  dvrEnabled?: boolean;
}>;

export type LiveErrorEvent = Readonly<{
  message: string;
}>;

/**
 * Discriminated playback source. VOD can use the library configured by
 * {@link initialize}; live requires an explicit library ID. Changing any source
 * identity field causes the native host to remount.
 */
export type BunnyStreamSource =
  | {
      type: 'vod';
      /** Bunny Stream video GUID to play. */
      videoId: string;
      /** Library ID. Falls back to the library passed to {@link initialize}. */
      libraryId?: number;
      /** Embed view token for token-secured pull zones. */
      token?: string;
      /** Token expiration timestamp (Unix seconds). */
      expires?: number;
    }
  | {
      type: 'live';
      /** Bunny Stream live stream GUID to play. */
      streamId: string;
      /** Library ID. Falls back to the library passed to {@link initialize}. */
      libraryId?: number;
      /** Embed view token for token-secured live streams. */
      token?: string;
      /** Token expiration timestamp (Unix seconds). */
      expires?: number;
    };

/**
 * Quality constraint applied to VOD playback.
 *
 * - `'auto'` — adaptive bitrate (clears all constraints).
 * - `{ maxHeight }` — cap the selected rendition height (e.g. `720` → 720p max).
 * - `{ maxBitrate }` — cap the selected rendition bitrate in bps.
 * - `{ maxWidth, maxHeight }` — cap both dimensions.
 *
 * Android-only: applied via Media3 `trackSelectionParameters` on the engine
 * exposed by the SDK's public `BunnyPlayer.currentPlayer`. No-op on iOS
 * (programmatic quality control is not bridged there yet). List a video's
 * available renditions with `BunnyStreamApi.fetchVideoResolutions`.
 *
 * On libraries with "SD only for Widevine L3" Enterprise DRM, the requested
 * size is intersected with the license cap — a bigger rendition cannot be
 * selected on L3 devices.
 */
export type VideoQualityPreference =
  'auto' | { maxHeight: number } | { maxBitrate: number } | { maxWidth: number; maxHeight: number };

/**
 * Imperative commands available for VOD playback through
 * {@link BunnyStreamPlayer}. Commands issued before `STATE_READY` are queued
 * natively and drained when the VOD player becomes ready.
 *
 * Do not call these commands for a `live` source. The native SDKs do not expose
 * public live controllers yet, so the component ignores VOD commands while its
 * active source is live.
 */
export type BunnyVodPlayerRef = {
  /** Resume playback. */
  play: () => void;
  /** Pause playback. */
  pause: () => void;
  /** Seek to [positionMs] (milliseconds, non-negative). */
  seekTo: (positionMs: number) => void;
  /** Skip forward by [offsetMs] milliseconds (default 10000). */
  skipForward: (offsetMs?: number) => void;
  /** Skip backward by [offsetMs] milliseconds (default 10000). */
  skipBackward: (offsetMs?: number) => void;
  /** Set volume (0.0–1.0). */
  setVolume: (volume: number) => void;
  /** Set playback rate (must be > 0). */
  setPlaybackRate: (rate: number) => void;
  /** Mute audio. */
  mute: () => void;
  /** Unmute audio. */
  unmute: () => void;
  /**
   * Enter picture-in-picture. Android-only — calls
   * `Activity.enterPictureInPictureMode` on the host activity. No-op on iOS
   * (the SDK exposes no public PiP API) and when the activity does not support
   * PiP. The activity must declare `android:supportsPictureInPicture="true"`.
   */
  enterPiP: () => void;
  /**
   * Constrain video quality for the current VOD playback. Android-only —
   * applies Media3 track-selection parameters on the engine; no-op on iOS.
   * While casting to Chromecast the constraint is applied to the local
   * engine and takes effect when playback returns to the device.
   */
  setVideoQuality: (quality: VideoQualityPreference) => void;
  /**
   * The latest audio/subtitle tracks reported by `onTracksChange`, or empty
   * lists before the first report. Android-only — always empty on iOS.
   */
  getTracks: () => PlayerTracks;
  /**
   * Switch to the audio track with this {@link PlayerMediaTrack.id}.
   * Android-only; no-op on iOS. The Android SDK selects audio by language,
   * so tracks that share a language cannot be told apart. Unknown ids are
   * ignored.
   */
  setAudioTrack: (trackId: string) => void;
  /**
   * Show the subtitle track with this {@link PlayerMediaTrack.id}, or pass
   * `null` to turn subtitles off. Android-only; no-op on iOS. Unknown ids are
   * ignored.
   */
  setSubtitleTrack: (trackId: string | null) => void;
};

/**
 * Backward-compatible name for the VOD-only imperative player API.
 * Prefer {@link BunnyVodPlayerRef} in new code so live command limitations are
 * visible at the call site.
 */
export type BunnyStreamPlayerRef = BunnyVodPlayerRef;

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };
type NativeEvent<T> = { nativeEvent: Mutable<T> };

/** Props for the public VOD/live Bunny Stream player component. */
export interface BunnyStreamPlayerProps extends ViewProps {
  /** Playback source that selects the VOD or live native host. */
  source: BunnyStreamSource;
  /** Whether playback starts automatically. VOD only. Default: `true`. */
  autoPlay?: boolean;
  /** Whether native playback controls are visible. Default: `true`. */
  controls?: boolean;
  /** Optional client-side watermark overlay. Currently rendered on iOS only. */
  watermark?: PlayerWatermark | null;
  onReady?: (event: NativeEvent<PlayerReadyEvent>) => void;
  onPlaybackStateChange?: (event: NativeEvent<PlayerStateChangeEvent>) => void;
  onProgress?: (event: NativeEvent<PlayerProgressEvent>) => void;
  /**
   * Native VOD errors and JS configuration errors for both VOD and live.
   * Missing or invalid library IDs report `MISSING_LIBRARY_ID` or
   * `INVALID_LIBRARY_ID` without mounting a native player. Without this
   * callback, configuration errors throw. Native live errors use `onLiveError`.
   */
  onError?: (event: NativeEvent<PlayerErrorEvent>) => void;
  onBuffering?: (event: NativeEvent<PlayerBufferingEvent>) => void;
  onPlay?: (event: NativeEvent<PlayerPositionEvent>) => void;
  onPause?: (event: NativeEvent<PlayerPositionEvent>) => void;
  onEnd?: (event: NativeEvent<PlayerPositionEvent>) => void;
  onVolumeChange?: (event: NativeEvent<PlayerVolumeChangeEvent>) => void;
  onPlaybackRateChange?: (event: NativeEvent<PlayerPlaybackRateChangeEvent>) => void;
  onVideoSizeChange?: (event: NativeEvent<PlayerVideoSizeChangeEvent>) => void;
  onPlaybackError?: (event: NativeEvent<PlayerPlaybackErrorEvent>) => void;
  onLiveStateChange?: (event: NativeEvent<LiveStateChangeEvent>) => void;
  onLiveError?: (event: NativeEvent<LiveErrorEvent>) => void;
  // Android-only player events (iOS does not expose these).
  onChaptersUpdated?: (event: NativeEvent<ChaptersUpdatedEvent>) => void;
  onMomentsUpdated?: (event: NativeEvent<MomentsUpdatedEvent>) => void;
  onRetentionGraphUpdated?: (event: NativeEvent<RetentionGraphUpdatedEvent>) => void;
  onResumePositionAvailable?: (event: NativeEvent<ResumePositionAvailableEvent>) => void;
  /**
   * Resume position configuration. Android-only — enables the native SDK's
   * `PlaybackPositionManager` with auto-save. iOS uses a JS-side fallback
   * (`useResumePosition` hook) backed by AsyncStorage.
   */
  resumeConfig?: ResumeConfig;
  // Android TV + cast.
  /**
   * Android-only. When `true`, the player routes through the SDK's
   * `playVideoWithTVDetection`, which launches the dedicated TV player
   * activity on Android TV devices when the `net.bunny:tv` artifact is on
   * the consumer app's classpath, and falls back to the embedded player
   * otherwise. Ignored on iOS (the iOS SDK does not support tvOS).
   * Default: `false`.
   */
  useNativeTvPlayer?: boolean;
  /**
   * Android-only. Fires when playback moves between this device and a
   * connected Chromecast receiver. iOS never emits this event (AirPlay state
   * is internal to the SDK).
   */
  onPlayerTypeChange?: (event: NativeEvent<PlayerTypeChangeEvent>) => void;
  /**
   * Android-only. Fires when the VOD audio/subtitle track list or selection
   * changes — once the stream is loaded, after `setAudioTrack` /
   * `setSubtitleTrack`, after a pick in the native settings menu, and on
   * cast handover. Use it to build a track picker with `controls={false}`.
   * iOS never emits this event.
   */
  onTracksChange?: (event: NativeEvent<TracksChangeEvent>) => void;
}
