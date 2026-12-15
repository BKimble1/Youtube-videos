Sealed (FGW_CHECKPOINT_KEY SecretBox, gzip tar) DELTA checkpoint of the original-pilot producer workdir after v08 render.
Restore chain: base blob ac37f11c2223c972c2a35509138f87beead795aa (claude/nice-cerf-cdk0wy, after v06), then the v07 delta (claude/nice-cerf-di25km, checkpoint_v07_delta.sealed), then extract this v08 delta over it.
