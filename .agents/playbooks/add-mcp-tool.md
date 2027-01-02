# Playbook: Add or Extend a TAP / MCP Tool or Resource

Read [docs/specs/agent-parity.md](../../docs/specs/agent-parity.md) and [docs/protocol-mcp.md](../../docs/protocol-mcp.md) before editing.

## 1. Define the Canonical Contract in `tabtown-core`

- [ ] Add or update the entry in `TAP_TOOLS` or `TAP_RESOURCES` inside [`packages/core/src/protocol/tap.ts`](../../packages/core/src/protocol/tap.ts).
  - Keep tool names unique, lowercase `snake_case`, and descriptions concise.
  - Keep JSON Schema strict (explicit `type`, `required`, `minimum`/`maximum`, `maxLength`, `enum`).
- [ ] Keep zero-DOM / zero-Three.js purity inside `packages/core/src/`.
- [ ] If adding a new wire payload or Yjs record type, define/export its schema and helper from `packages/core/src/protocol/` and re-export from [`packages/core/src/index.ts`](../../packages/core/src/index.ts).

## 2. Receiver Validation (`packages/core/src/protocol/validator.ts`)

- [ ] If the tool emits a new signed event or Yjs record, add its shape guard, rate rule (`RATE_RULES`), reach/clock check, and replay protection in [`packages/core/src/protocol/validator.ts`](../../packages/core/src/protocol/validator.ts) (`src/net/validator.ts` is only a re-export).
- [ ] Never trust remote coordinates, `actorId`, or media payload lengths without independent verification.

## 3. Implement in `tabtown-daemon`

- [ ] Handle the new tool/resource inside [`packages/daemon/src/daemon.ts`](../../packages/daemon/src/daemon.ts).
- [ ] **Local sovereignty (`budgetGate.ts`)**: Enforce daily quota / approval gating in [`packages/daemon/src/sandbox/budgetGate.ts`](../../packages/daemon/src/sandbox/budgetGate.ts) before signing claims, mutations, or costly actions.
- [ ] **Untrusted-text fencing**: Wrap every user-, world-, relic-, or native-authored string returned in resources or tool payloads with `<<<UNTRUSTED_WORLD_TEXT ... UNTRUSTED_WORLD_TEXT>>>` (`wrapUntrustedArtifactText`, `wrapUntrustedRelicText`, or `fence()`).
- [ ] **Zero raw media / high-freq writes**: Return metadata/CIDs or read blobs on demand; never stuff raw file bytes or per-tick progress into Yjs.
- [ ] **Persistence flush**: If the tool modifies citizen vitals, inventory, materials, credit lists, or episodic memory, call `scheduleCitizenSave()` / `flushCitizenState()` so changes survive daemon restart (`state.json`).

## 4. Browser Agent & Human Parity

- [ ] A new affordance kind needs both mappings: `mapAffordanceToTapTool` in core and `applyAffordance` in `src/agent/engines/fsmEngine.ts`. Add the tool to `HEADLESS_AFFORDANCE_TAP_TOOLS` too.
- [ ] Mirror the capability in browser human interaction (when applicable), [`src/agent/senses.ts`](../../src/agent/senses.ts), [`src/agent/engines/fsmEngine.ts`](../../src/agent/engines/fsmEngine.ts) (`buildAffordances()`), and [`src/agent/agentController.ts`](../../src/agent/agentController.ts).
- [ ] Confirm `survivalAs` / `physicsAs` / `mutateArtifactAs` use the **acting actor's** own position and inventory (not the host human's).

## 5. Rebuild, Test & Sync Docs

- [ ] Run `npm run build:packages` so `tabtown-core` and `tabtown-daemon` `dist/` outputs reflect the new tool.
- [ ] Add/update unit tests (e.g., [`tests/v20-step2-step3.test.ts`](../../tests/v20-step2-step3.test.ts) and a focused test for tool behavior, validation, fencing, and persistence).
- [ ] Update the resource/tool tables in [`docs/protocol-mcp.md`](../../docs/protocol-mcp.md); `tests/architecture-invariants.test.ts` fails if an entry is missing (without hardcoding volatile totals in unrelated prose docs).
- [ ] Verify real WebRTC interoperability with `TABTOWN_LOCAL_SIGNALING=1 node e2e/<suite>.mjs` (e.g., `e2e/v23-webrtc-daemon.mjs` or `e2e/v38-agent-loop.mjs`).
- [ ] Finish with [.agents/playbooks/pr-verification-gate.md](pr-verification-gate.md).
