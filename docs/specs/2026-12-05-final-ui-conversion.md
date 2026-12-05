# Agent Meets the MCP Door final-UI conversion

**Status:** implementation independently approved; draft-PR CI and owner acceptance pending · **Owner:** curtismu7 · **Tier:** 2 (Demo used by colleagues)

## Goal

Convert the existing MCP-door sequence walkthrough to the final UI standard without changing its diagram-studio story, mock-token evidence, movable boxes, gateway-check refusal or presenter controls. Use immutable AI-DEMO-Standalone `da1b968c1eb3b4824cc2a685fb261a6a5669a052`, excluding shared `#865/#868/#874/#887`; only merged `#913`'s two accessible TopMenu stepper labels may be added.

## Acceptance criteria

1. Compare every carried shared header/modal/dialog/JSON/gateway/style file against the immutable snapshot. Identify legitimate older history, re-vendor byte-for-byte and regenerate documented pins; keep no hand-edited shared copy. Do not import the unused shared Flow package or turn on a Flow view.
2. Preserve the full-bleed shell, neutral Mock-only control, one View menu, version, Present, Talk track, Verify, Shelf, Help and Reset. Use canonical compact/phone adaptation, keyboard dismissal and focus restoration, with no tool lost at any supported width. Migrate old header test IDs.
3. Keep the same nine participants, 22 messages and nine hops, custom automatic layout, payloads/Form/JSON, movable participant boxes and refit, Simulate speed/play/pause/prev/next/stop/Reset, movie reel/details and participant modal. Do not replace them with generic StepperBar/EvidenceColumn APIs or change server/story data.
4. Keep Mock-only operation, first-open mode modal, unavailable Real explanation, gateway-check Mock/Real refusals, netguard and trace/reset behavior. No tenant, credential, outbound or server/protocol change; Mock is the only exercised mode.
5. Correct app-owned palette, accent selection, side stripes, small text and local CSS drift using canonical tokens, preserving readable actor/message evidence and reduced-motion behavior. AirGuard Airlines remains the fixed default in the story; `main` has no interactive vertical selector, so this conversion does not invent one.
6. Add failing-first regressions for final header/D16/M16/T20 structural/accessibility changes and each repaired defect. Prove them red against `origin/main` where they are not merely intentional selector updates; preserve executable baseline evidence.
7. Run all server/web/repository tests, production build, doctor, immutable pins/CSS/UI patterns/Shelf/content/no-attribution/diff gates. Exercise production Chromium at desktop/compact/phone in light/dark and large text, keyboard/focus, modal, stepper, payload, Reset and gateway refusal; inspect captures. Obtain independent exact-head review and fresh green CI on an unmerged draft PR.

## Unhappy paths

- Mode modal: present once per mode per browser session; Enter/Space and Escape close it without leaking Present shortcuts; focus returns reliably.
- Compact/phone: Menu exposes every destination/tool; crossing breakpoints or closing with Escape/outside click leaves no stale sheet or missing controls.
- Sequence: payload expansion/resize, final hop, refit and reset preserve custom bounds, message selection and moved-box reset; Reset is not duplicated in header and step bar.
- Unavailable Real and configured-door Mock remain refused with no outbound attempt. No gateway key is requested, displayed or logged.
- Long protocol payloads wrap or scroll rather than causing page-wide overflow; actor/message labels stay readable in both themes and larger text.

## Out of scope

Live/tenant operation, server/API/flow changes, new Story mode/video, generic Flow view, shared-source changes, deployment, submodule/compose changes, merging `#8/#15` or this conversion, and unrelated pre-existing conformance/readme issues.

## Classification and baseline

- Agent run **none**; business vertical **yes, already AirGuard default**; Story mode **no**; video **no**; actors **existing React Flow sequence**.
- Current main `13591a02d519b18be17b41cfec727dfdd284c2ea`; open `#15` retained as a parent but superseded by main, `#8` superseded by the canonical pin. Neither existing PR is modified.
- Carries TopMenu, ModeModal, floating-dialog, JsonPane and PrivilegeCheck; its sequence layout/stepper are app-owned. Baseline server and doctor pass; initial web/build stopped at two redundant invalid JSX comments carried from `#15`, now removed byte-for-byte against main. Remaining baseline results are recorded in the conversion record.
- Air is unreachable; locked dependency installation and local gates run explicitly on local Node 26 with isolated HOME/settings. All browser work uses only a server started for this worktree on a checked free port.

## Verification plan

Save all command output and screenshots in `/private/var/folders/mr/z8wwjmr13c30csw2p9btb1q00000gp/T/opencode/final-ui-next-four/`; walk each criterion with evidence in `docs/FINAL-UI-CONVERSION.md` and the draft PR. An independent reviewer receives the exact-head diff and this spec. Owner visual acceptance is required before any merge or deployment.
