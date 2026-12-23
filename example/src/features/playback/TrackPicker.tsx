import type { PlayerMediaTrack, PlayerTracks } from '@bunny.net/stream-react-native';

import * as React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { OutlineButton } from '../../components/OutlineButton';
import { colors } from '../../theme/colors';
import { styles } from '../../theme/styles';

/**
 * Audio and subtitle pickers for custom controls (Android only). Lists what
 * `onTracksChange` reported and switches tracks through the player commands.
 */
export function TrackPicker({
  tracks,
  onSelectAudio,
  onSelectSubtitle,
}: {
  tracks: PlayerTracks;
  onSelectAudio: (trackId: string) => void;
  onSelectSubtitle: (trackId: string | null) => void;
}) {
  const { audio, subtitles, selectedAudioId, selectedSubtitleId } = tracks;
  return (
    <View style={pickerStyles.container}>
      <Text style={styles.speedTitle}>Audio</Text>
      {audio.length === 0 ? (
        <Text style={pickerStyles.empty}>No audio tracks reported yet</Text>
      ) : (
        <View style={pickerStyles.row}>
          {audio.map((track) => (
            <TrackButton
              key={track.id}
              label={trackLabel(track)}
              active={track.id === selectedAudioId}
              onPress={() => onSelectAudio(track.id)}
            />
          ))}
        </View>
      )}

      <Text style={styles.speedTitle}>Subtitles</Text>
      <View style={pickerStyles.row}>
        <TrackButton
          label="Off"
          active={selectedSubtitleId === null}
          onPress={() => onSelectSubtitle(null)}
        />
        {subtitles.map((track) => (
          <TrackButton
            key={track.id}
            label={trackLabel(track)}
            active={track.id === selectedSubtitleId}
            onPress={() => onSelectSubtitle(track.id)}
          />
        ))}
      </View>
    </View>
  );
}

function TrackButton({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <OutlineButton
      label={label}
      onPress={onPress}
      style={active && pickerStyles.active}
      textStyle={active && pickerStyles.activeText}
    />
  );
}

const trackLabel = (track: PlayerMediaTrack) => track.label ?? track.language ?? track.id;

const pickerStyles = StyleSheet.create({
  container: {
    alignSelf: 'stretch',
    gap: 8,
    marginTop: 8,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  active: {
    backgroundColor: colors.primary,
  },
  activeText: {
    color: colors.onPrimary,
  },
  empty: {
    color: colors.onSurfaceVariant,
    fontSize: 13,
  },
});
