# Nitte Selects

Build an interview rough cut by picking lines from a timed transcript. Move the hook to the front, watch the duration, then export an editable interchange timeline, a matching subtitle track and a shot list. Works offline without an account or build tools.

## Try the sample

Download the source ZIP, extract everything, then open **index.html** in a current desktop browser. Keep the `src` folder beside it. The fictional [market interview](examples/interview.srt) starts with ten lines selected. At 25 fps this makes seven shots lasting 40.04 seconds. Use **Clear** and pick a different opening. The sample has no footage.

## Cut your interview

1. Open the UTF-8 SRT or VTT for one source recording. Use times measured from the start of the file. Remove any overlaps affecting your picks first.
2. Add the matching video for playback. If the browser cannot decode it, enter the correct media filename, dimensions and duration manually. Check the frame rate and number of audio channels yourself.
3. Search for a line and tap **+** to append it. Use the arrows under **Story order** to move picks. The bar shows the actual duration against your chosen target. Keep qualifications and context intact.
4. Check **Join gap** and **Handles**. Consecutive source lines in the same order join when the pause is within the threshold. Handles keep a little room around each shot, limited to half the available silence near adjacent dialogue.
5. Use **Play cut** for an approximate audition. Browser seeking may be imprecise. **Save cut** downloads JSON with all transcript text, settings and picks. Use **Open cut** and reattach the original video to resume. Keep this JSON private.

## Bring the edit into Premiere Pro

- Export **Timeline XML** and **Cut SRT** from the same settings. The XML uses the legacy Final Cut Pro 7 interchange format. It contains edit decisions, not video or a native Premiere project.
- Import the XML into a test project. Relink the media prompt to your recording. The XML contains only a placeholder file URL with the source filename. Open the new sequence and check the picture, channels and sync at the first and last cuts.
- Import the SRT separately and put it at the sequence start. You can first reflow the cut SRT in a caption editor. Export **CSV** if you need to rebuild or check a cut manually.
- Save the project in Premiere once you confirm the edit. Direct import in Premiere has not been verified. Please report your exact version and any translation log with confidential details removed.

## Scope

This version assumes one progressive, square-pixel, constant-frame-rate source, zero starting timecode and zero, one or two audio channels. Audio metadata assumes 48 kHz. Convert variable-frame-rate phone footage to a matching CFR source before preparing the transcript. Do not use camera timecode or an external audio offset. A source length of 0 uses the final cue as a conservative estimate. Use the true media duration for XML.

Timeline math uses integer frames with exclusive out points. Fractional rates use 24000/1001, 30000/1001 and 60000/1001. Captions round to source frames before being moved to the record timeline. Plain text export drops styling, positioning and cue IDs. Use files under 8 MB. Keep original materials separately. Opening a different transcript or sample clears the current picks.

## Development

Run `node --test` with Node.js 22 or newer. The [timeline module](src/timeline.js) handles selection order, timing and CSV. The [XML writer](src/xmeml.js) builds source and linked track references. There are no npm dependencies.

[Contributing](CONTRIBUTING.md) · [MIT license](LICENSE)
