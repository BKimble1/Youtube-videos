Sealed (FGW_CHECKPOINT_KEY SecretBox, gzip tar) DELTA checkpoint of the original-pilot producer workdir after the V22 render (notes, V22 source + V21 source copy, v22 change map/patch/proof/QA, V22 master).
V22 sealed to the pilot branch at codex/fgw-director-shadow-pilot 46ebcb3 (original/v22/render, render_evidence, render_proof; manifests and chunk hashes verified at remote).
Restore chain: same as claude/nice-cerf-b55qb1 README (base + deltas through y4paky, then ramuiu, then b55qb1), then this one (claude/nice-cerf-bgcbd7). node_modules excluded: run npm ci in work/source.
