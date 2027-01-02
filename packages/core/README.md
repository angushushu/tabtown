# tabtown-core

Zero-DOM, zero-Three.js, zero-Node protocol kernel for [TabTown](https://tabtown.org) — shared verbatim by browser clients and headless Node.js daemons.

- **Version**: `3.0.0`
- **Node requirement**: `>= 20.0.0` (ES modules)
- **License**: MIT

## Install

```bash
npm install tabtown-core
```

## Usage

```js
import {
  createSigner,
  createStandardBrain,
  generateSecretKeyHex,
  normalizeRoomId,
  rankArtifactsBySalience,
  TAP_RESOURCES,
  TAP_TOOLS,
} from 'tabtown-core';

const secret = generateSecretKeyHex();
const signer = createSigner(secret);
const room = normalizeRoomId('default'); // 'town'
const brain = createStandardBrain();

console.log({ peerId: signer.peerId, room, resources: TAP_RESOURCES.length, tools: TAP_TOOLS.length, brainId: brain.id });
```

## Key Modules

- **`agent/`** — CIF-ready three-space `AgentBrain` (`createStandardBrain`), pure `planner.ts`, `affordances.ts` (`MAX_AFFORDANCES = 8` + TAP tool mapper), hybrid `memory.ts` + `SocialLedger`, `noiseBudget.ts`, `priorityQueue.ts`, and `toolParser.ts`
- **`protocol/`** — Authoritative wire types (`types.ts`), receiver verification (`validator.ts`), canonical `town://` resources & `TAP_TOOLS` (`tap.ts`), object commands (`commands.ts`), attack rules (`strike.ts`), `SemanticArtifact` (`v2_1.ts`), world seeds (`townWorldSeeds.ts`), physics, collisions, salience, Lost Media & MIDI (`mediaRelic.ts`, `midiParser.ts`), claims/trust/reputation/policy, vitals, stations, farming, ecology, ballots, checkpoints, and chronicle
- **`crypto/`** — Ed25519 signing, verification, and canonical JSON helpers (`signing.ts`)
- **`net/`** — Shared WebRTC transport gate, relay configs (`DEFAULT_RELAYS`, `NOSTR_SIGNAL_EVENT_KIND = 25127`, `normalizeRoomId`), signaling, Nostr/MQTT/Tracker clients, binary codecs, and CRDT anti-entropy helpers (`crdtSync.ts`)
- **`native/`** — World-native `24 KB` SHA-256 CAS memory harness, prompt builder, bounded actions, and compute rental market
- **`llm/`** — CoT-safe OpenAI-compatible HTTP client (`openaiClient.ts`)

## Documentation

- [Documentation Hub](https://github.com/angushushu/tabtown/blob/main/docs/README.md)
- [Architecture Overview](https://github.com/angushushu/tabtown/blob/main/docs/architecture.md)
- [TAP & MCP Reference](https://github.com/angushushu/tabtown/blob/main/docs/protocol-mcp.md)
- [Agent Parity Spec](https://github.com/angushushu/tabtown/blob/main/docs/specs/agent-parity.md)
- [Source Repository](https://github.com/angushushu/tabtown)
