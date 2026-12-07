# Rally House Playground feature — published homepage preserved

December 7, 2026. Base: `5d7201dc62f7efac0fb8a274076afa43bc94cdb1`, the published portfolio source verified on GitHub. This replaces the earlier homepage-centered local draft.

The published homepage, its CSS, shared layout, project content, ORTHO Lab, application routes and existing game runtime are unchanged. The update inserts the reviewed Rally House gameplay feature at the beginning of Playground and removes its redundant older card. ORTHO Lab and its hospitalSIM link remain immediately below the new feature, followed by every other current card. More experiments advances to that retained collection. The native Anatomy Motion app is not promoted on either page.

The feature uses a fresh 15-second silent H.264 recording of the current released game, captured through actual UI play on December 7. Its source cuts, hashes and poster provenance are recorded in `media.json`; this is not human playtesting evidence. The desktop game loads on Play intent, with a return to the film and focus restoration. Compact/touch screens use direct full-page play. The film pauses offscreen and when hidden, honors reduced motion/data saving, and provides explicit play/pause.

## Executed verification

- All 17 targeted tests pass: the existing homepage selection regression, six feature interactions, five existing game-experience cases and five integration cases. Lint passes.
- Production build passes on the current dependencies, Next.js 15.5.29 and React 19.1.5, with all 41 generated routes retained.
- Homepage headings, destinations and layout height match the published site at 1440px and 393px. Homepage source and styles have no diff against the published-source commit.
- Playground checks at 1440px, 393px and 320px confirm all retained projects, no horizontal document overflow, no native Anatomy Motion promotion and no game runtime before intent.
- Actual desktop game entry reaches a match and a served rally without exposing debug diagnostics; return restores focus. Phone-sized entry opens the game as a full page.
- Reduced motion makes no automatic film request; manual play and pause work.
- All 50 checked page/application destinations return HTTP 200, including ORTHO Lab, hospitalSIM, REPLISOME, current research pages, anatomy apps and other games. These checks verify availability, not the full scientific or gameplay behavior of every app.
- Detailed browser reports, source preservation evidence and final desktop/mobile captures are under `.impeccable/review/playground-preserve-live/`.

Verification command:

```sh
node node_modules/vitest/vitest.mjs run --dir tests tests/home.test.tsx tests/rally-house-feature.test.tsx tests/rally-house-integration.test.ts tests/rally-house-experience.test.tsx --maxWorkers=1 --no-isolate
```

Physical-device gameplay performance, human enjoyment and the native Anatomy Motion app’s readiness remain outside this verification. Public deployment is not claimed by this local record.

Independent finish review: ship for the Playground insertion and current homepage/work preservation, with no material fixes. Paired homepage captures match composition and dimensions; exact pixel equality is not claimed.

The earlier draft reused an outdated gameplay recording and poster. Both have been replaced by fresh current-runtime captures with new dated URLs. The capture reached ten actual rally contacts through automated input; no score, pose or character model was manufactured. Existing published game files were not changed.

Fresh-media review: ship with no material fixes. The reviewer compared the obsolete toy-style film reference with newly captured current-runtime poster and video frames, confirming the updated characters, racquets and mesh net. Final prepublication checks again pass all 17 targeted tests, the production build, responsive film/play behavior and 50 retained destinations.
