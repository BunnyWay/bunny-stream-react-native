import type { PlayerMediaTrack, PlayerTracks } from './BunnyStreamPlayer.types';

/** Track state before the first `onTracksChange`, and for live or iOS playback. */
export const EMPTY_PLAYER_TRACKS: PlayerTracks = Object.freeze({
  audio: Object.freeze([]),
  subtitles: Object.freeze([]),
  selectedAudioId: null,
  selectedSubtitleId: null,
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const parseTrackList = (value: unknown): PlayerMediaTrack[] => {
  if (!Array.isArray(value)) throw new TypeError('track list must be an array');
  return value.filter(isRecord).flatMap((entry) => {
    if (typeof entry.id !== 'string' || entry.id === '') return [];
    return [
      {
        id: entry.id,
        ...(typeof entry.label === 'string' && { label: entry.label }),
        ...(typeof entry.language === 'string' && { language: entry.language }),
      },
    ];
  });
};

const parseSelectedId = (value: unknown, tracks: PlayerMediaTrack[]): string | null =>
  typeof value === 'string' && tracks.some((track) => track.id === value) ? value : null;

/**
 * Parses the JSON `tracks` payload of the native `onTracksChange` event.
 * Throws on a payload that is not a track object; drops malformed entries and
 * selected ids that are not in their list.
 */
export const parsePlayerTracks = (json: string): PlayerTracks => {
  const raw: unknown = JSON.parse(json);
  if (!isRecord(raw)) throw new TypeError('tracks payload must be an object');
  const audio = parseTrackList(raw.audio);
  const subtitles = parseTrackList(raw.subtitles);
  return {
    audio,
    subtitles,
    selectedAudioId: parseSelectedId(raw.selectedAudioId, audio),
    selectedSubtitleId: parseSelectedId(raw.selectedSubtitleId, subtitles),
  };
};
