package net.bunny.reactnative.state

import net.bunny.bunnystreamplayer.model.AudioTrackInfo
import net.bunny.bunnystreamplayer.model.AudioTrackInfoOptions
import net.bunny.bunnystreamplayer.model.SubtitleInfo
import net.bunny.bunnystreamplayer.model.Subtitles
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertSame
import kotlin.test.assertTrue

/** Unit tests for [PlayerTracks]: id assignment, snapshot and id lookup. */
class PlayerTracksTest {

  private val english = AudioTrackInfo(index = 0, trackId = "1/en", label = "English", languageCode = "en")
  private val polish = AudioTrackInfo(index = 1, trackId = null, label = null, languageCode = "pl")
  private val captions = Subtitles(
    subtitles = listOf(
      SubtitleInfo(title = "English", language = "en"),
      SubtitleInfo(title = "Português", language = "pt-BR"),
      SubtitleInfo(title = "No language", language = ""),
    ),
    selectedSubtitle = null,
  )

  @Test
  fun `audio ids use unique manifest ids and fall back to the position`() {
    val duplicate = english.copy(index = 2)
    assertEquals(
      listOf("audio-0", "audio-1", "audio-2", "2/de"),
      PlayerTracks.audioIds(
        listOf(english, polish, duplicate, AudioTrackInfo(3, "2/de", null, "de")),
      ),
    )
    assertEquals(listOf("1/en", "audio-1"), PlayerTracks.audioIds(listOf(english, polish)))
  }

  @Test
  fun `generated audio ids never collide with manifest ids`() {
    val namedLikeFallback = AudioTrackInfo(index = 0, trackId = "audio-1", label = null, languageCode = "en")
    val alsoNamedLikeFallback = AudioTrackInfo(index = 2, trackId = "audio-1-1", label = null, languageCode = "de")
    val tracks = listOf(namedLikeFallback, polish, alsoNamedLikeFallback)

    val ids = PlayerTracks.audioIds(tracks)
    assertEquals(listOf("audio-1", "audio-1-2", "audio-1-1"), ids)

    val options = AudioTrackInfoOptions(tracks)
    tracks.forEachIndexed { position, track ->
      assertSame(track, PlayerTracks.findAudioTrack(options, ids[position]))
    }
  }

  @Test
  fun `snapshot lists audio and captions with the selected ids`() {
    val snapshot = PlayerTracks.snapshot(
      audioOptions = AudioTrackInfoOptions(listOf(english, polish), selectedOption = polish),
      subtitles = captions,
      engineText = EngineTextSelection.Known("pt-br"),
    )

    assertEquals(
      listOf(MediaTrack("1/en", "English", "en"), MediaTrack("audio-1", null, "pl")),
      snapshot.audio,
    )
    assertEquals(
      listOf(MediaTrack("en", "English", "en"), MediaTrack("pt-BR", "Português", "pt-BR")),
      snapshot.subtitles,
    )
    assertEquals("audio-1", snapshot.selectedAudioId)
    // Media3 lower-cases the sideloaded caption language; the SDK id is kept.
    assertEquals("pt-BR", snapshot.selectedSubtitleId)
  }

  @Test
  fun `engine text selection wins over the SDK caption state`() {
    val sdkSaysEnglish = captions.copy(selectedSubtitle = captions.subtitles[0])

    val engineOff = PlayerTracks.snapshot(null, sdkSaysEnglish, EngineTextSelection.Known(null))
    assertNull(engineOff.selectedSubtitleId)

    val engineUnknown = PlayerTracks.snapshot(null, sdkSaysEnglish, EngineTextSelection.Unknown)
    assertEquals("en", engineUnknown.selectedSubtitleId)

    val engineOther = PlayerTracks.snapshot(null, captions, EngineTextSelection.Known("fr"))
    assertNull(engineOther.selectedSubtitleId)
  }

  @Test
  fun `snapshot before playback is empty`() {
    val snapshot = PlayerTracks.snapshot(null, Subtitles(emptyList()), EngineTextSelection.Unknown)
    assertTrue(snapshot.audio.isEmpty())
    assertTrue(snapshot.subtitles.isEmpty())
    assertNull(snapshot.selectedAudioId)
    assertNull(snapshot.selectedSubtitleId)
  }

  @Test
  fun `ids resolve back to the SDK tracks`() {
    val options = AudioTrackInfoOptions(listOf(english, polish))
    assertSame(english, PlayerTracks.findAudioTrack(options, "1/en"))
    assertSame(polish, PlayerTracks.findAudioTrack(options, "audio-1"))
    assertNull(PlayerTracks.findAudioTrack(options, "audio-7"))
    assertNull(PlayerTracks.findAudioTrack(null, "1/en"))

    assertSame(captions.subtitles[1], PlayerTracks.findSubtitle(captions, "pt-BR"))
    assertNull(PlayerTracks.findSubtitle(captions, ""))
    assertNull(PlayerTracks.findSubtitle(captions, "de"))
  }
}
