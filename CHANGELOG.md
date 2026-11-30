# Changelog

## Unreleased

- Default cast is now AirGuard Airlines (program AirGuard Miles, host `airguard`), was Northwind Air; story, content pack and talk track regenerated with `npm run content-pack`; a test sweeps the rendered default run for retired brand names. This lab has no vertical packs, so there is no selector or `finance`/`retail` id to keep: `customer.config.json` still overrides the three cast values.
- Verification mark in the header: the shared `VerifyMark` (vendored byte for byte from AI-DEMO-Standalone `shared/verify-mark`, pinned) shows this lab's Verified / In progress mark from the demo shelf, inside the top menu beside the Shelf link. It reads the same `GET /api/shelf` call the Shelf link makes (with the same `x-workspace` header), so it shows through the lab-proxy and nothing when the lab is opened on its own port, when the shelf has no mark for it, or when the shelf is unreachable.

## 0.2.0 (LAB conversion)

- Imported without history as agent-mcp-door-demo-LAB; hosted-build material removed (Docker only), hosts and notes scrubbed.
- Story is now `diagram-studio/1` data loaded by name, with `{{castBrand}}`, `{{castProgram}}` and `{{castHost}}` tokens.
- Participant boxes are movable; Simulate, Speed, Reset (restores boxes) and the movie reel.
- Mock / Live toggle on every view (Live disabled: no live backend), `MODE` setting, shared settings loader (own keys only), workspace id, mock W3C `traceparent` per hop.
- Vendored shared stylesheet and the CSS standard; fonts bundled.
- Netguard mutation test, doctor and reset by workspace, talk track and content pack generated from the story, hosted-runner CI on Node 26.

## 0.1.0

- Catalog pattern opening (9 participants, 22 messages, 9 hops), payloads and mock tokens, talk track, presenter mode, Reset, doctor, health (demo-health/1), content pack.
- Mock only: no tenant, no outbound network (netguard with a self-test), loopback bind, same-origin writes.
