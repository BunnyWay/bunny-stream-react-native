package net.bunny.reactnative.state

import net.bunny.bunnystreamplayer.model.AudioTrackInfo
import net.bunny.bunnystreamplayer.model.AudioTrackInfoOptions
import net.bunny.bunnystreamplayer.model.SubtitleInfo
import net.bunny.bunnystreamplayer.model.Subtitles
import org.json.JSONArray
import org.json.JSONObject

/** One entry of the JS `PlayerMediaTrack` shape. */
internal data class MediaTrack(
  val id: String,
  val label: String?,
  val language: String?,
)

/**
 * What the playback engine reports for text tracks. The SDK's own
 * [Subtitles.selectedSubtitle] can disagree with what is on screen (Media3
 * may pick a default-flagged caption on its own), so the snapshot prefers the
 * engine when it reports text tracks at all.
 */
internal sealed class EngineTextSelection {
  /** The engine reports no text tracks (not prepared yet, or none loaded). */
  object Unknown : EngineTextSelection()

  /** The engine reports text tracks; [language] is the selected one, or null when off. */
  data class Known(val language: String?) : EngineTextSelection()
}

/** The JS `PlayerTracks` shape. */
internal data class PlayerTracksSnapshot(
  val audio: List<MediaTrack>,
  val subtitles: List<MediaTrack>,
  val selectedAudioId: String?,
  val selectedSubtitleId: String?,
) {
  fun toJsonString(): String = JSONObject().apply {
    put("audio", audio.toJsonArray())
    put("subtitles", subtitles.toJsonArray())
    put("selectedAudioId", selectedAudioId ?: JSONObject.NULL)
    put("selectedSubtitleId", selectedSubtitleId ?: JSONObject.NULL)
  }.toString()

  private fun List<MediaTrack>.toJsonArray(): JSONArray {
    val arr = JSONArray()
    for (track in this) {
      arr.put(JSONObject().apply {
        put("id", track.id)
        track.label?.let { put("label", it) }
        track.language?.let { put("language", it) }
      })
    }
    return arr
  }
}

/**
 * Maps the SDK's audio/caption models to the JS track list and back.
 *
 * Ids:
 * - Audio: the manifest track id when it is present and unique within the
 *   list, otherwise `audio-<position>`, with a `-<n>` suffix when a manifest
 *   id already uses that name, so every id in the list is distinct. The SDK
 *   selects audio by language only, so two tracks in one language cannot be
 *   told apart by the engine
 *   (the SDK's own settings menu has the same limit).
 * - Subtitles: the caption language code, which is what the SDK selects by.
 *   Captions without a language code are skipped because the SDK treats an
 *   empty language as "captions off".
 */
internal object PlayerTracks {

  fun audioIds(options: List<AudioTrackInfo>): List<String> {
    val manifestIds = options.map { it.trackId?.takeIf(String::isNotBlank) }
    val counts = manifestIds.filterNotNull().groupingBy { it }.eachCount()
    // Kept manifest ids are reserved first, so a generated id never shadows one.
    val used = manifestIds.filterNotNull().filter { counts[it] == 1 }.toMutableSet()
    return manifestIds.mapIndexed { position, trackId ->
      trackId?.takeIf { counts[it] == 1 }
        ?: generateSequence(0) { it + 1 }
          .map { n -> if (n == 0) "audio-$position" else "audio-$position-$n" }
          .first { used.add(it) }
    }
  }

  fun snapshot(
    audioOptions: AudioTrackInfoOptions?,
    subtitles: Subtitles,
    engineText: EngineTextSelection,
  ): PlayerTracksSnapshot {
    val audio = audioOptions?.options.orEmpty()
    val ids = audioIds(audio)
    val audioTracks = audio.mapIndexed { position, info ->
      MediaTrack(
        id = ids[position],
        label = info.label?.takeIf(String::isNotBlank),
        language = info.languageCode?.takeIf(String::isNotBlank),
      )
    }
    val selectedAudioId = audioOptions?.selectedOption
      ?.let { audio.indexOf(it) }
      ?.takeIf { it >= 0 }
      ?.let { ids[it] }

    val subtitleTracks = subtitles.subtitles
      .filter { it.language.isNotBlank() }
      .distinctBy { it.language }
      .map { info ->
        MediaTrack(
          id = info.language,
          label = info.title.takeIf(String::isNotBlank),
          language = info.language,
        )
      }
    val selectedLanguage = when (engineText) {
      is EngineTextSelection.Known -> engineText.language
      EngineTextSelection.Unknown -> subtitles.selectedSubtitle?.language
    }
    val selectedSubtitleId = selectedLanguage?.let { lang ->
      subtitleTracks.firstOrNull { sameLanguage(it.id, lang) }?.id
    }

    return PlayerTracksSnapshot(audioTracks, subtitleTracks, selectedAudioId, selectedSubtitleId)
  }

  /** The SDK audio track for a JS [id], or null when it is not in [audioOptions]. */
  fun findAudioTrack(audioOptions: AudioTrackInfoOptions?, id: String): AudioTrackInfo? {
    val options = audioOptions?.options.orEmpty()
    val position = audioIds(options).indexOf(id)
    return options.getOrNull(position)
  }

  /** The SDK caption track for a JS [id], or null when it is not in [subtitles]. */
  fun findSubtitle(subtitles: Subtitles, id: String): SubtitleInfo? =
    subtitles.subtitles.firstOrNull { it.language.isNotBlank() && it.language == id }

  /**
   * Media3 normalizes the language of sideloaded captions (case, `_` vs `-`),
   * so the engine's language is matched loosely against the SDK's code.
   */
  internal fun sameLanguage(a: String, b: String): Boolean =
    a.replace('_', '-').equals(b.replace('_', '-'), ignoreCase = true)
}
