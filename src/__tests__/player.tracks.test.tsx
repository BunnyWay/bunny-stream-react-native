import type {
  BunnyStreamPlayerProps,
  BunnyVodPlayerRef,
  PlayerTracks,
} from '../player/BunnyStreamPlayer.types';
import type { NativeProps as VodNativeProps } from '../specs/BunnyStreamPlayerNativeComponent';
import type * as ReactTypes from 'react';

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, render, renderHook } from '@testing-library/react-native';
import * as React from 'react';

import { BunnyStreamPlayer } from '../player/BunnyStreamPlayer';
import { useBunnyStreamPlayer } from '../player/hooks/useBunnyStreamPlayer';
import { EMPTY_PLAYER_TRACKS, parsePlayerTracks } from '../player/playerTracks';
import { Commands } from '../specs/BunnyStreamPlayerNativeComponent';
import { fire } from './helpers';

const mockVodHost = jest.fn();

jest.mock('../config/initialize', () => ({
  getConfiguredLibraryId: jest.fn(() => undefined),
}));

jest.mock('../specs/BunnyStreamPlayerNativeComponent', () => {
  const React = jest.requireActual<typeof ReactTypes>('react');
  return {
    __esModule: true,
    default: React.forwardRef<unknown, Record<string, unknown>>((props, ref) => {
      mockVodHost(props);
      React.useImperativeHandle(ref, () => ({}));
      return null;
    }),
    Commands: {
      setAudioTrack: jest.fn(),
      setSubtitleTrack: jest.fn(),
    },
  };
});

jest.mock('../specs/BunnyLiveStreamPlayerNativeComponent', () => ({
  __esModule: true,
  default: () => null,
}));

const TRACKS: PlayerTracks = {
  audio: [
    { id: '1/en', label: 'English', language: 'en' },
    { id: 'audio-1', language: 'pl' },
  ],
  subtitles: [{ id: 'en', label: 'English', language: 'en' }],
  selectedAudioId: '1/en',
  selectedSubtitleId: null,
};

const lastVodProps = () => mockVodHost.mock.calls.at(-1)?.[0] as VodNativeProps;

const emitTracks = async (tracks: string) => {
  await act(() => {
    lastVodProps().onTracksChange?.({ nativeEvent: { tracks } } as Parameters<
      NonNullable<VodNativeProps['onTracksChange']>
    >[0]);
  });
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('parsePlayerTracks', () => {
  it('parses the native payload', () => {
    expect(parsePlayerTracks(JSON.stringify(TRACKS))).toStrictEqual(TRACKS);
  });

  it('drops malformed entries and selections that are not in the list', () => {
    const parsed = parsePlayerTracks(
      JSON.stringify({
        audio: [{ id: 'a', label: 3 }, { label: 'no id' }, null, { id: '' }],
        subtitles: [{ id: 'en' }],
        selectedAudioId: 'missing',
        selectedSubtitleId: 'en',
      }),
    );
    expect(parsed).toStrictEqual({
      audio: [{ id: 'a' }],
      subtitles: [{ id: 'en' }],
      selectedAudioId: null,
      selectedSubtitleId: 'en',
    });
  });

  it('rejects payloads that are not a track object', () => {
    expect(() => parsePlayerTracks('null')).toThrow(TypeError);
    expect(() => parsePlayerTracks('{"audio":{}}')).toThrow(TypeError);
  });
});

describe('BunnyStreamPlayer tracks', () => {
  const renderPlayer = async (props: Partial<BunnyStreamPlayerProps> = {}) => {
    const ref = React.createRef<BunnyVodPlayerRef>();
    const view = await render(
      <BunnyStreamPlayer
        ref={ref}
        source={{ type: 'vod', videoId: 'video-1', libraryId: 1 }}
        controls={false}
        {...props}
      />,
    );
    return { ref, view };
  };

  it('reports parsed tracks to onTracksChange and getTracks', async () => {
    const onTracksChange = jest.fn<NonNullable<BunnyStreamPlayerProps['onTracksChange']>>();
    const { ref } = await renderPlayer({ onTracksChange });
    expect(ref.current?.getTracks()).toBe(EMPTY_PLAYER_TRACKS);

    await emitTracks(JSON.stringify(TRACKS));

    expect(onTracksChange).toHaveBeenCalledWith({ nativeEvent: { tracks: TRACKS } });
    expect(ref.current?.getTracks()).toStrictEqual(TRACKS);
  });

  it('caches tracks without an onTracksChange prop and ignores malformed payloads', async () => {
    const { ref } = await renderPlayer();
    await emitTracks(JSON.stringify(TRACKS));
    await emitTracks('not json');
    expect(ref.current?.getTracks()).toStrictEqual(TRACKS);
  });

  it('forgets the previous source tracks after a source change', async () => {
    const { ref, view } = await renderPlayer();
    await emitTracks(JSON.stringify(TRACKS));
    await view.rerender(
      <BunnyStreamPlayer
        ref={ref}
        source={{ type: 'vod', videoId: 'video-2', libraryId: 1 }}
        controls={false}
      />,
    );
    expect(ref.current?.getTracks()).toBe(EMPTY_PLAYER_TRACKS);
  });

  it.each<[string, BunnyStreamPlayerProps['source']]>([
    ['a live source', { type: 'live', streamId: 's', libraryId: 1 }],
    ['another video that never reports tracks', { type: 'vod', videoId: 'video-2', libraryId: 1 }],
  ])('does not revive old tracks after %s and back', async (_, other) => {
    const vod: BunnyStreamPlayerProps['source'] = { type: 'vod', videoId: 'video-1', libraryId: 1 };
    const { ref, view } = await renderPlayer({ source: vod });
    await emitTracks(JSON.stringify(TRACKS));
    await view.rerender(<BunnyStreamPlayer ref={ref} source={other} controls={false} />);
    await view.rerender(<BunnyStreamPlayer ref={ref} source={vod} controls={false} />);
    expect(ref.current?.getTracks()).toBe(EMPTY_PLAYER_TRACKS);
  });

  it('sends selections to the native commands, with "" for subtitles off', async () => {
    const { ref } = await renderPlayer();
    ref.current?.setAudioTrack('audio-1');
    ref.current?.setSubtitleTrack('en');
    ref.current?.setSubtitleTrack(null);
    expect(Commands.setAudioTrack).toHaveBeenCalledWith(expect.anything(), 'audio-1');
    expect(Commands.setSubtitleTrack).toHaveBeenNthCalledWith(1, expect.anything(), 'en');
    expect(Commands.setSubtitleTrack).toHaveBeenNthCalledWith(2, expect.anything(), '');
  });

  it('ignores track commands for live sources', async () => {
    const { ref } = await renderPlayer({ source: { type: 'live', streamId: 's', libraryId: 1 } });
    ref.current?.setAudioTrack('audio-1');
    ref.current?.setSubtitleTrack(null);
    expect(Commands.setAudioTrack).not.toHaveBeenCalled();
    expect(Commands.setSubtitleTrack).not.toHaveBeenCalled();
    expect(ref.current?.getTracks()).toBe(EMPTY_PLAYER_TRACKS);
  });
});

describe('useBunnyStreamPlayer tracks', () => {
  it('stores tracks, forwards them to the user handler and resets on source change', async () => {
    const onTracksChange = jest.fn();
    const { result, rerender, unmount } = await renderHook(
      (key: string) => useBunnyStreamPlayer({ onTracksChange }, key),
      { initialProps: 'video-1' },
    );
    expect(result.current.tracks).toBe(EMPTY_PLAYER_TRACKS);

    await fire(result.current.eventHandlers.onTracksChange, { tracks: TRACKS });
    expect(result.current.tracks).toBe(TRACKS);
    expect(onTracksChange).toHaveBeenCalledWith({ tracks: TRACKS });

    // READY must not wipe a track list that arrived before it.
    await fire(result.current.eventHandlers.onReady, { videoId: 'video-1', durationMs: 1 });
    expect(result.current.tracks).toBe(TRACKS);

    await rerender('video-2');
    expect(result.current.tracks).toBe(EMPTY_PLAYER_TRACKS);
    await unmount();
  });
});
