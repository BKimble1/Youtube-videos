# Release manifest

Write UTF-8 JSON at the end of production. Substitute the episode's real values for every illustration below. A brief covers one release date. Review evidence and exact rerender commands belong in the encrypted working checkpoint. The publisher checks the hash and gate reports; the editor is responsible for truthful observations. SHA values here stand for actual 64-character lowercase hex SHA-256 digests.

```json
{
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

For each `revise` decision in the reviews array, put the corresponding self-written animation prompt at `qa/revision-after-vNN.md` where NN is the two-digit review pass number. The following review must refer to a different render hash. Save the accepted style preview at `qa/style-test.mp4` and its review at `qa/style-test.md`. Show before/after evidence in the review files. Final release validation still uses the existing brief fields.

Save the final export review to `qa/final-editorial.md` using the standing editorial standard in PRODUCER.md. For long videos, save three distinct candidate JPEGs named `qa/thumbnail-01.jpg`, `qa/thumbnail-02.jpg`, and `qa/thumbnail-03.jpg`, compare them against the chosen title, and supply the winning file or an exact copy as the upload thumbnail.

For a Short, set format to short, include loop as a required gate, and record its actual reviews. Make the audience and altered-content decisions for the actual episode using the channel and YouTube's current guidance. The sample booleans are examples. Confirm synthetic/altered disclosure when realistic reconstructions could be mistaken for actual footage. Set review evidence paths relative to the work directory. Use at least three reviewed passes on a Short and four on a landscape release. A final repair may add another. Packaging compares native artwork, candidate thumbnails and title pairings. Calculate the actual final SHA after the last encode.
