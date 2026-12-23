import type { RootStackParamList } from '../../navigation/types';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import Clipboard from '@react-native-clipboard/clipboard';
import * as React from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { BunnyStreamApi, type VideoCodec } from '@bunny.net/stream-react-native';

import { Header } from '../../components/Header';
import { OutlineButton } from '../../components/OutlineButton';
import { StatusBanner } from '../../components/StatusBanner';
import { colors } from '../../theme/colors';
import { styles } from '../../theme/styles';

type VideoManagementScreenProps = NativeStackScreenProps<RootStackParamList, 'VideoManagement'>;

const CODECS: VideoCodec[] = ['h264', 'vp9', 'hevc', 'av1'];

/**
 * A valid SRT file (base64) with one cue that lasts the whole video and names
 * the language, so switching subtitle tracks in the player shows a visible
 * change. ASCII only, because `btoa` encodes Latin-1.
 */
const testCaptionBase64 = (languageCode: string) =>
  btoa(
    `1\n00:00:00,000 --> 10:00:00,000\nTest captions: ${languageCode.replace(/[^\x20-\x7E]/g, '?')}\n`,
  );

export function VideoManagementScreen({ navigation, route }: VideoManagementScreenProps) {
  const { videoId, libraryId } = route.params;

  const [thumbnailUrl, setThumbnailUrl] = React.useState('');
  // Prefilled with a public test video so the fetch action works out of the box.
  const [fetchUrl, setFetchUrl] = React.useState(
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
  );
  const [captionLanguage, setCaptionLanguage] = React.useState('en');
  const [captionLabel, setCaptionLabel] = React.useState('English');
  // Follows the language code with a generated test file until the user
  // pastes their own. The API validates the decoded file content and rejects
  // invalid caption files with 400.
  const [customCaptionBase64, setCustomCaptionBase64] = React.useState<string | null>(null);
  const captionBase64 = customCaptionBase64 ?? testCaptionBase64(captionLanguage);
  const [deleteCaptionLang, setDeleteCaptionLang] = React.useState('en');
  // Default to vp9: h264 is the codec every video is already encoded with,
  // so requesting it always fails server-side validation.
  const [selectedCodec, setSelectedCodec] = React.useState<VideoCodec>('vp9');

  const [status, setStatus] = React.useState<{ message: string; ok: boolean } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [copiedVideoId, setCopiedVideoId] = React.useState(false);

  const handleCopyVideoId = async () => {
    await Clipboard.setString(videoId);
    setCopiedVideoId(true);
    setTimeout(() => setCopiedVideoId(false), 1500);
  };

  const runAction = async (
    label: string,
    fn: () => Promise<{ ok: boolean; error?: { message: string }; data?: unknown }>,
  ) => {
    setBusy(true);
    setStatus(null);
    try {
      const result = await fn();
      if (result.ok) {
        setStatus({ message: `${label}: OK`, ok: true });
      } else {
        setStatus({ message: `${label}: ${result.error?.message ?? 'failed'}`, ok: false });
      }
    } catch (e) {
      setStatus({
        message: `${label}: ${e instanceof Error ? e.message : String(e)}`,
        ok: false,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSetThumbnail = () =>
    runAction('setThumbnail', () =>
      BunnyStreamApi.setThumbnail(libraryId, videoId, thumbnailUrl).then((r) => ({
        ok: r.ok,
        error: r.ok ? undefined : { message: r.error.message },
      })),
    );

  const handleFetchNewVideo = () =>
    runAction('fetchNewVideo', () =>
      BunnyStreamApi.fetchNewVideo({
        libraryId,
        request: { url: fetchUrl },
      }).then((r) => ({ ok: r.ok, error: r.ok ? undefined : { message: r.error.message } })),
    );

  const handleAddCaption = () =>
    runAction('addCaption', () =>
      BunnyStreamApi.addCaption(libraryId, videoId, {
        languageCode: captionLanguage,
        label: captionLabel,
        captionsFileBase64: captionBase64,
      }).then((r) => ({ ok: r.ok, error: r.ok ? undefined : { message: r.error.message } })),
    );

  const handleDeleteCaption = () =>
    runAction('deleteCaption', () =>
      BunnyStreamApi.deleteCaption(libraryId, videoId, deleteCaptionLang).then((r) => ({
        ok: r.ok,
        error: r.ok ? undefined : { message: r.error.message },
      })),
    );

  const handleReencode = () =>
    runAction('reencodeVideo', () =>
      BunnyStreamApi.reencodeVideo(libraryId, videoId).then((r) => ({
        ok: r.ok,
        error: r.ok ? undefined : { message: r.error.message },
      })),
    );

  const handleReencodeCodec = () =>
    runAction('reencodeUsingCodec', () =>
      BunnyStreamApi.reencodeUsingCodec(libraryId, videoId, selectedCodec).then((r) => ({
        ok: r.ok,
        error: r.ok ? undefined : { message: r.error.message },
      })),
    );

  const handleRepackage = () =>
    runAction('repackageVideo', () =>
      BunnyStreamApi.repackageVideo(libraryId, videoId, true).then((r) => ({
        ok: r.ok,
        error: r.ok ? undefined : { message: r.error.message },
      })),
    );

  const handleTranscribe = () =>
    runAction('transcribeVideo', () =>
      BunnyStreamApi.transcribeVideo({
        libraryId,
        videoId,
        // The API rejects re-transcription of already auto-transcribed videos
        // unless force is set; an explicit user action implies re-queueing.
        // sourceLanguage is required when the library has no transcription
        // defaults to fall back on.
        request: {
          generateTitle: true,
          generateDescription: true,
          sourceLanguage: 'en',
          targetLanguages: ['en'],
        },
        force: true,
      }).then((r) => ({ ok: r.ok, error: r.ok ? undefined : { message: r.error.message } })),
    );

  const handleDeleteVideo = () => {
    Alert.alert(
      'Delete video',
      'This permanently deletes the video and all derived files. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () =>
            runAction('deleteVideo', async () => {
              const r = await BunnyStreamApi.deleteVideo(libraryId, videoId);
              if (r.ok) {
                navigation.goBack();
              }
              return { ok: r.ok, error: r.ok ? undefined : { message: r.error.message } };
            }),
        },
      ],
    );
  };

  return (
    <>
      <Header title="Video Management" onBack={() => navigation.goBack()} />
      <ScrollView style={styles.content} contentContainerStyle={mgmtStyles.content}>
        <Text style={mgmtStyles.videoIdLabel}>Video ID</Text>
        <View style={mgmtStyles.videoIdRow}>
          <Text style={mgmtStyles.videoIdValue} numberOfLines={1}>
            {videoId}
          </Text>
          <TouchableOpacity style={mgmtStyles.copyButton} onPress={handleCopyVideoId}>
            <Text style={mgmtStyles.copyButtonText}>{copiedVideoId ? 'Copied!' : 'Copy'}</Text>
          </TouchableOpacity>
        </View>

        {status ? (
          <StatusBanner
            message={status.message}
            variant={status.ok ? 'success' : 'error'}
            style={mgmtStyles.statusBox}
          />
        ) : null}

        {busy ? (
          <View style={mgmtStyles.busyRow}>
            <ActivityIndicator color={colors.primary} />
            <Text style={mgmtStyles.busyText}>Working…</Text>
          </View>
        ) : null}

        {/* Thumbnail */}
        <Section title="Thumbnail">
          <LabeledInput label="Thumbnail URL" value={thumbnailUrl} onChangeText={setThumbnailUrl} />
          <ActionButton label="Set thumbnail URL" onPress={handleSetThumbnail} />
        </Section>

        {/* Import */}
        <Section title="Import">
          <LabeledInput label="Fetch URL" value={fetchUrl} onChangeText={setFetchUrl} />
          <ActionButton label="Fetch new video" onPress={handleFetchNewVideo} />
        </Section>

        {/* Captions */}
        <Section title="Captions">
          <LabeledInput
            label="Language code"
            value={captionLanguage}
            onChangeText={setCaptionLanguage}
          />
          <LabeledInput label="Label" value={captionLabel} onChangeText={setCaptionLabel} />
          <LabeledInput
            label="Base64 SRT/VTT"
            value={captionBase64}
            onChangeText={setCustomCaptionBase64}
            multiline
          />
          <ActionButton label="Add caption" onPress={handleAddCaption} />
          <LabeledInput
            label="Delete language code"
            value={deleteCaptionLang}
            onChangeText={setDeleteCaptionLang}
          />
          <ActionButton label="Delete caption" onPress={handleDeleteCaption} danger />
        </Section>

        {/* Encoding */}
        <Section title="Encoding">
          <ActionButton label="Reencode (default codec)" onPress={handleReencode} />
          <Text style={mgmtStyles.subLabel}>Codec</Text>
          <View style={mgmtStyles.codecRow}>
            {CODECS.map((c) => (
              <TouchableOpacity
                key={c}
                style={[
                  mgmtStyles.codecButton,
                  c === selectedCodec && mgmtStyles.codecButtonActive,
                ]}
                onPress={() => setSelectedCodec(c)}
              >
                <Text
                  style={[mgmtStyles.codecText, c === selectedCodec && mgmtStyles.codecTextActive]}
                >
                  {c}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={mgmtStyles.subLabel}>
            Adds an output codec — requires Premium Encoding and the codec enabled in library
            settings; fails if the codec was already processed.
          </Text>
          <ActionButton label="Reencode with codec" onPress={handleReencodeCodec} />
          <ActionButton label="Repackage" onPress={handleRepackage} />
        </Section>

        {/* AI */}
        <Section title="AI">
          <ActionButton label="Transcribe video" onPress={handleTranscribe} />
        </Section>

        {/* Danger zone */}
        <Section title="Danger zone">
          <TouchableOpacity
            style={[styles.primaryButton, mgmtStyles.dangerButton]}
            onPress={handleDeleteVideo}
          >
            <Text style={styles.primaryButtonText}>Delete video</Text>
          </TouchableOpacity>
          <PlatformNote note="Permanently deletes the video and all derived files. Cannot be undone." />
        </Section>
      </ScrollView>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={mgmtStyles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function LabeledInput({
  label,
  value,
  onChangeText,
  multiline,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  multiline?: boolean;
}) {
  return (
    <View style={mgmtStyles.inputGroup}>
      <Text style={mgmtStyles.inputLabel}>{label}</Text>
      <TextInput
        style={[styles.input, multiline && mgmtStyles.inputMultiline]}
        value={value}
        onChangeText={onChangeText}
        placeholder={label}
        placeholderTextColor={colors.onSurfaceVariant}
        autoCapitalize="none"
        autoCorrect={false}
        multiline={multiline}
      />
    </View>
  );
}

function ActionButton({
  label,
  onPress,
  danger,
}: {
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <OutlineButton
      label={label}
      onPress={onPress}
      danger={danger}
      style={mgmtStyles.actionButton}
      textStyle={mgmtStyles.actionButtonText}
    />
  );
}

function PlatformNote({ note }: { note: string }) {
  return <Text style={mgmtStyles.platformNote}>{note}</Text>;
}

const mgmtStyles = StyleSheet.create({
  content: {
    paddingBottom: 48,
  },
  videoIdLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.onSurfaceVariant,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  videoIdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceSunken,
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  videoIdValue: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'monospace',
    color: colors.onSurface,
    marginRight: 8,
  },
  copyButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: colors.primary,
    borderRadius: 6,
  },
  copyButtonText: {
    color: colors.onPrimary,
    fontSize: 12,
    fontWeight: '600',
  },
  statusBox: {
    marginBottom: 12,
  },
  busyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  busyText: {
    fontSize: 13,
    color: colors.onSurfaceVariant,
  },
  section: {
    marginBottom: 20,
  },
  inputGroup: {
    marginBottom: 8,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.onSurfaceVariant,
    marginBottom: 4,
  },
  inputMultiline: {
    minHeight: 60,
    textAlignVertical: 'top',
  },
  actionButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
    marginBottom: 8,
  },
  actionButtonText: {
    fontSize: 14,
  },
  dangerButton: {
    backgroundColor: colors.error,
    alignItems: 'center',
    marginBottom: 8,
  },
  subLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.onSurfaceVariant,
    marginBottom: 4,
    marginTop: 4,
  },
  codecRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  codecButton: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  codecButtonActive: {
    backgroundColor: colors.primary,
  },
  codecText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
  codecTextActive: {
    color: colors.onPrimary,
  },
  platformNote: {
    fontSize: 12,
    color: colors.onSurfaceVariant,
    fontStyle: 'italic',
    marginTop: 4,
  },
});
