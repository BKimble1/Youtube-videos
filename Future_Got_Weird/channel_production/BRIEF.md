# Release manifest

Write UTF-8 JSON at the end of production. Substitute the episode's real values for every illustration below. A brief covers one release date. Review evidence and exact rerender commands belong in the encrypted working checkpoint. The publisher checks the hash and gate reports. The reviewers record what they actually observed. SHA values here stand for actual 64-character lowercase hex SHA-256 digests.

```json
{
  "quality_version": 2,
  "channel": "UCMwEt18Des7vNh4T803B-FQ",
  "day": "2026-12-09",
  "format": "long",
  "topic": "Unique experiment and visual result",
  "title": "Chosen title",
  "description": "Episode-specific summary, source URLs and credits",
  "comment": "Specific question about the experiment",
  "sources": ["https://example.org/replace-with-original-paper"],
  "made_for_kids": false,
  "contains_synthetic_media": false,
  "final_sha256": "<hash of final.mp4>",
  "reviews": [
    {"pass":1,"render_sha256":"<draft hash>","findings":["00:02 timestamped observation"],"evidence":"qa/v1/opening.jpg","decision":"revise"},
    {"pass":2,"render_sha256":"<second hash>","findings":["00:32 timestamped observation"],"evidence":"qa/v2/compare.jpg","decision":"revise"},
    {"pass":3,"render_sha256":"<third hash>","findings":["01:04 timestamped observation"],"evidence":"qa/v3/mix.md","decision":"revise"},
    {"pass":4,"render_sha256":"<hash of final.mp4>","findings":["01:04 correction verified on the native master"],"evidence":"qa/v4/final.md","decision":"pass"}
  ],
  "gates": {
    "sources":true,"rights":true,"hook":true,"motion":true,"art_continuity":true,
    "caption_sync":true,"voice_and_mix":true,"phone":true,"packaging":true,"final_export":true,
    "thumbnail":true,"native_4k":true
  },
  "open_blockers":[]
}
```

For each `revise` decision in the reviews array, put the corresponding self-written animation prompt at `qa/revision-after-vNN.md` where NN is the two-digit review pass number. The following review must refer to a different render hash. Save the accepted style preview at `qa/style-test.mp4` and its review at `qa/style-test.md`. Show before/after evidence in the review files. Short releases also require the rendered comparison below.

Add `carried_from` with the original production date if you restored a late episode into a new slot. Save the final export review to `qa/final-editorial.md` using the standing editorial standard in PRODUCER.md. For long videos, save three distinct candidate JPEGs named `qa/thumbnail-01.jpg`, `qa/thumbnail-02.jpg`, and `qa/thumbnail-03.jpg`, compare them against the chosen title, and supply the winning file or an exact copy as the upload thumbnail.

For a Short, set format to short, include loop as a required gate, and record its actual reviews. Make the audience and altered-content decisions for the actual episode using the channel and YouTube's current guidance. The sample booleans are examples. Confirm synthetic/altered disclosure when realistic reconstructions could be mistaken for actual footage. Set review evidence paths relative to the work directory. Continue until the required reviews agree on the exact master. Every rejection must lead to a different export and a new review. A passing master can be checked twice without re-encoding. Packaging compares native artwork, candidate thumbnails and title pairings. Calculate the actual final SHA after the last encode.


## Agreement on a Short

The two final passing rows in `reviews` use the same master hash, separate evidence files, and distinct reviewer roles `editor` and `independent`. Each row has a `checks` object with actual observations under `hook`, `pacing`, `mechanism`, `continuity`, `captions`, `sound`, `payoff_loop` and `accuracy`. A rejected cut remains in the history with `decision: "revise"` and a revision brief. Keep earlier review notes outside the current manifest if their format predates these requirements.

## Rendered Short review

Save the first two exported hook tests as `qa/opening-01.mp4` and `qa/opening-02.mp4`. Keep the finished side-by-side reference sheet at `qa/reference-comparison.jpg`. Record the following object as `short_review` in the final brief. The example illustrates the field types. Replace every example value with an observation or SHA-256 from the actual files.

```json
{
  "version": 1,
  "master_sha256": "<same hash as final_sha256>",
  "benchmark": "92dBeeGwak8",
  "comparison_sha256": "<SHA-256 of qa/reference-comparison.jpg>",
  "opening_sha256": ["<SHA-256 of opening-01>", "<SHA-256 of opening-02>"],
  "selected_opening": 2,
  "opening_choice": "What the chosen opening visibly establishes sooner",
  "first_action_sec": 0.2,
  "first_consequence_sec": 2.1,
  "comparison": {
    "hook": {"cut_sec":0.2,"reference_sec":0.2,"observation":"What each opening shows","verdict":"meets"},
    "mechanism": {"cut_sec":7.1,"reference_sec":9.0,"observation":"What physical change can be followed","verdict":"meets"},
    "weakest_second": {"cut_sec":12.0,"reference_sec":11.0,"observation":"What visibly advances across the second","verdict":"meets"},
    "payoff": {"cut_sec":23.0,"reference_sec":24.0,"observation":"How the consequence answers the opening","verdict":"meets"}
  },
  "art_continuity": "Which moving geometry and transitions were checked",
  "caption_sync": "Where captions were checked against spoken delivery and subject framing",
  "loop": "What links the last action to the first frame",
  "quiet_motion": [],
  "second_by_second": [
    {"start":0,"end":1,"visible_action":"The latch drops while the loaded spring stays in frame"},
    {"start":1,"end":2,"visible_action":"The released linkage drives the foot into the platform"}
  ]
}
```

The benchmark ID can be Eyeball Swarm (`92dBeeGwak8`), BIOSENTER (`178IMgSzAng`) or Eel Escape (`3CGFDMe4rkM`). Use `meets` or `exceeds` only after viewing both renders. Fix a weaker beat and inspect the new final hash before queueing.

Run `python short_review.py final.mp4` for the motion intervals. Fix an idle shot. When a flagged interval has genuinely readable action the scan missed, add an entry such as `{"start":12.2,"end":13.4,"visible_action":"The latch advances along the line while the loaded bow stays in frame."}` using the reported bounds. Keep the annotated burst in the encrypted QA folder. The packager generates `measured_motion` from the final video. The publisher repeats that check on the restored master before uploading.


Fill `second_by_second` continuously through the end of the actual master, including its final partial second. Identify meaningful action in the subject, mechanism or evidence in each interval.

## Pacing on the exact Short

Add a top-level `pacing_review` object for every Short. Review the exported timeline at normal speed. Record:

- `master_sha256` matches the final Short and `comparison_sha256` hashes `qa/pacing-comparison.jpg`.
- `opening_action_sec` and `opening_action` identify recognizable subject action underway by 0.25 seconds.
- `benchmark_notes` name the reference and compare actual timing in the opening, weakest interval and ending. `trim_notes` explain what time was removed or why the fastest clear edit was already achieved.
- `developments` lists new visual information in chronological order. Each row uses `sec`, `kind` and `change`. Allowed kinds are `action`, `consequence`, `revealed_evidence`, `payoff` and `loop`. Describe what becomes visible or what physically changes for each row. For example, `{"sec":0.75,"kind":"consequence","change":"The released spring drives the foot against the plate."}`
- The first development is a consequence or reveal at or before 1.0 seconds. The next is at or before 2.0. Through 5 seconds, the gap between developments may be up to 1.25 seconds. After that it may be up to 1.75 seconds. End with the payoff and immediate loop, with at most one second after payoff.

Both final reviewers verify the pace and document their findings in their own reviews. Watch the shortest, most direct version that preserves comprehension. Caption changes, looks at the same detail, unnecessary overlays and motion for its own sake earn no entries. Keep this report alongside the second-by-second action record.

## Mandatory competitive Short edit review (December 10 incident)

Inside pacing_review add cut_duel with version: 1, alternate_sha256 (SHA-256 of qa/competing-cut.mp4), alternate_duration (actual seconds), benchmark (one of the published IDs above), and difference (specific timing, staging and visual information differences). This is a full competing cut, not a hook test, different encode, or superficial speed-up. Render both candidates before choosing. Save the losing full export as qa/competing-cut.mp4; final.mp4 is the winner.

Add editor and independent objects to cut_duel. Each contains master_sha256, alternate_sha256, winner ("master"), weakest_sec, weakest_moment, why_winner, and benchmark_comparison. For actual full-speed visual playback, muted or audible, set watched_full_speed: true. If visual playback is unavailable, set watched_full_speed: false, review_method: "timed_frame_sequence", and review_evidence with sampled_fps (at least 8 across both entire cuts), opening, midsection, transitions and ending (specific timecoded visual observations), narration_source (existing ElevenLabs Test Voice and its locked asset provenance), audio_integrity (full decode, audio levels, silence/clipping and narration timing observations), and caption_alignment (accuracy, timing and safe placement checks). Record distinct observations for each reviewer, not a copied report. The four benchmark axes are instant_hook, information_density, art_and_animation and payoff, each with verdict ("meets" or "exceeds" only if earned), cut_sec, reference_sec and evidence describing the comparison. The independent reviewer sees randomized cuts and the actual reference before the editor's verdict. Remap the winner to master only after voting. If either reviewer prefers the alternate, cannot establish visual pace or animation quality, or lacks evidence, revise or hold. Listening is optional for Shorts only; never claim listening or playback that did not happen. The state checker still verifies the competing file hash and measured duration. The publisher rejects incomplete or losing reports.

## Long-form thumbnail review

Add `thumbnail_review` to the release manifest and generate `qa/thumbnail-phone-sheet.jpg` with `python quality.py WORKDIR`. Its fields are:

- `master_sha256` matches the final landscape master.
- `titles` contains the two evaluated titles, with the exact release title first.
- `candidates` contains three objects in file order. Each includes `sha256`, `composition` and `phone_pairings`. Each pairing is an observation about the image with the corresponding title at 160 px.
- `winner_sha256` identifies the exact approved JPEG.
- `proof_sec` and `proof` cite the visual result inside the final episode.
- `editor` and `independent` each record the winning `sha256` and `title`, with separate observations for `mobile_readability`, `focal_point`, `title_fit` and `faithful_to_episode`.

The selected file must match both reviews. If either reviewer finds a material problem, revise the packaging and have them both check the current winner again.
