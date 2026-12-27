# Castle Defense SFX Pack V1

28 original AI-generated sound effects for a grounded medieval fantasy browser/Flash-style castle defense game. Monster assets are limited to orcs. No background music. Victory and defeat are short original event stingers.

## Import
- Format: 48 kHz, 16-bit PCM stereo WAV; no external dependencies.
- Copy the six audio folders into your project assets/audio/ directory.
- sfx_manifest.json contains exact relative file paths, durations, variation groups, loop flag and measured levels. sfx_manifest.csv is the human-readable equivalent.
- Register each asset by its id. Use variant_group to choose a random variation on each event (arrow_whoosh and orc_hurt).
- Recommended event mapping: bow_release on fire; arrow_whoosh on projectile launch or passing the camera; arrow_flesh_impact or arrow_shield_impact on hit; orc_attack on attack windup, orc_hurt on damage, orc_death once on death; orc_footstep on walk cycle.
- Play wave_start, victory and defeat once per event; forest_wind loops continuously at low volume.
- Suggested initial mixer gains: weapons 0.75, orc 0.65, buildings 0.80, UI 0.60, battle 0.80, ambience 0.25. Adjust by ear. For frequent cues use pitch variation around 0.96–1.04 and a per-cue concurrency cap of 3–5; debounce repetitive hits if needed.
- Browser audio needs a user gesture before AudioContext starts. Preload/decode buffers before starting a wave; reuse decoded buffers, not AudioBufferSourceNodes.

## Processing and QA
All sounds were generated independently with OpenAI Sound AI. No procedural audio synthesis or external sound assets were used. Source audio was preserved separately; delivery copies were trimmed by a relative energy threshold (except ambience), given short anti-click fades, adjusted toward per-category RMS targets, and capped at -3 dBFS peak. These settings preserve dynamics rather than compress every file to identical loudness; gain was limited to +36 dB. Two nearly silent first attempts (bow release and button click) were replaced with fresh AI takes and trimmed. Ambience uses a 250 ms wraparound crossfade (29.75 s final length).

Every file was verified to decode, contain nonzero samples, and not digitally clip; hashes and measurements are recorded in the manifest. Automated measurements cannot verify exact sound identity, stylistic fidelity or subjective loudness. Audition in-game and adjust mixer settings before shipping. Loop seam has not been assessed by listening.

## 資料夾
- weapons：弓箭、刀劍、命中與碰撞音
- orc：獸人怒吼、攻擊、受傷、死亡、腳步
- buildings：城門、石牆、撞擊、崩塌、升級
- ui：金幣、購買、按鈕、資源不足
- battle：波次開始、勝利、失敗
- ambience：森林風聲，循環播放

使用前請逐一試聽確認是否符合遊戲美術與玩法；正式公開或販售前，請確認 OpenAI 適用的使用條款。
