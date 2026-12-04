# Art and audio

## The neighborhood map

The map uses a 192 × 200 pixel landscape and individual 60 × 44 landmarks. Japanese names are live text next to each landmark and the entire pin is tappable. Use the animated river and small scene details to make the map feel active while the labels hold their position.

The opening animates the pup in a hachimaki with a packing box. The animation plays briefly and the vow stays on screen for reading. Use distinct compositions for destinations. The garden shows Mugi and the player’s visible rewards, the classroom has a brush desk, the park posts notices, and the pond has a shoreline discovery. The 480 × 120 street art supplies the outdoor backgrounds. Keep the separate foreground sprites and participant art editable in `art/` with the same sprite-tool export. Use nearest-neighbor scaling and let the system reduced-motion preference quiet decorative animations.

For station and prefecture maps, give each district a recognizable landmark and a distinct palette. Keep the map pins legible on a portrait phone. Carry the same labeled-pin interaction from the neighborhood into station destinations and arrival maps.

## Conversation cues

Mugi’s greeting uses one line per tap. The pup and Mugi have different short Web Audio tones and a speaking sprite frame. The bottom >> button skips to the seed choice. The 音 toggle controls the cues, and the device motion setting controls the animation.

## Music for the first walk

Yomi keeps looping themes separate from its sound-effect banks. Its music was supplied as Opus recordings, then remuxed to Ogg Opus with MP3 fallbacks. It measures each theme and applies per-track gain to play both at −24 LUFS-I. Its cue banks use recipes that combine CC0 source excerpts and synthesis. Yomi’s public audio notes do not identify the music generator. [Yomi audio provenance](https://github.com/ginstrom/yomi/blob/428aa2e/public/assets/audio/README.md)

Yomi's narration has its own rebuild command and manifest. It designs the narrator reference with Qwen3-TTS and renders the lines with Chatterbox Turbo. For the first playable, the practical takeaway is keeping voice, effects, and music on independent levels. [Yomi narration notes](https://github.com/ginstrom/yomi/blob/428aa2e/public/assets/voice/README.md)

Start with one quiet lane loop. Try a dry version and a sparser rainy version of the same motif. Keep rain ambience on a separate layer so the mix can leave more space for a note or a brush stroke.

**Suno instrumental prompt**

> Quiet instrumental game background loop for a small Japanese shopping street after rain, about 72 BPM. Felt piano plays a simple four-note motif, with occasional muted koto plucks and a soft held bass note. Leave a breath between phrases. Keep a steady gentle pulse and a consistent intimate dynamic, no vocals, heavy drums, build-up, big ending, or baked-in rain. Aim for a repeating section with matching harmony at both ends.

Audition two or three takes on a phone while reading Mugi’s note. Judge how much attention the motif pulls, whether a quiet cue can be heard, and whether the seam is audible. Keep a lossless master, trim a clean repeat from the middle, and encode delivery copies after checking the seam. Use Yomi’s −24 LUFS-I as a starting point and turn it down if reading or optional narration needs room.

For a commercial game, check the rights on the specific Suno generation before committing to the track. Suno describes paid commercial downloads as usable in games and trial downloads as personal, noncommercial. [Suno paid rights](https://help.suno.com/en/articles/9601665) · [Suno trial downloads](https://help.suno.com/en/articles/13926401)

## Third-party data

- **KanjiVG stroke data.** `src/strokes/kanjivg-k10.json` holds the stroke-order guides for all 80 10級 kanji (雨・土・水 included since `stroke-guides` Part A), derived from KanjiVG `r20260714` (© Ulrich Apel, CC BY-SA 3.0, share-alike). The unchanged SVGs and the licence are in `vendor/kanjivg/`. The game shows the attribution under **手帳** → **このゲームについて** and on the 習字 wall. Derived from KanjiVG: stroke order and shapes (scoring polylines and demonstration paths), stroke types, the bend points of bent strokes (`turns`), stroke-number positions and component groups. Changes made (identical to the JSON `changes` field and the README): Paths flattened to polylines on a 400-unit plane (a scoring polyline of at most 8 points and a demonstration polyline within 1 unit of the curve, after simplification and rounding to whole units); stroke numbers repositioned; component groups kept as stroke-index ranges; no strokes added, removed or reordered. See the README section "Third-party data: KanjiVG" for the commit, the changes and the commands that regenerate the file.
