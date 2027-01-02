import { MICRO_KINDS, MICRO_PRESETS } from './microGeometry.js';
import { ARTIFACT_ACTION_IDS } from './production.js';
import { TRAIT_ACTION_IDS } from './commands.js';

const triple = { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 };
const microGeo = {
  type: 'object', required: ['version','parts'], properties: {
    version: { type: 'integer', const: 1 },
    parts: { type: 'array', minItems: 1, maxItems: 12, items: {
      type: 'object', required: ['kind','pos','rot','scale','color','finish'], properties: {
        kind: { type: 'string', enum: MICRO_KINDS }, pos: triple, rot: triple, scale: triple,
        color: { type: 'integer', minimum: 0, maximum: 31 }, finish: { type: 'integer', minimum: 0, maximum: 7 },
      },
    } },
  },
};
import type { PeerId } from '../adapters/index.js';
import { MAX_CHAT_LENGTH, MAX_PROXY_PROMPT_LENGTH, MAX_REQUEST_ID_LENGTH } from './constants.js';
import { MAX_NAME_LENGTH, WORLD_COORD_LIMIT } from './world.js';
import { SCHEDULER_MODES, type SchedulerMode } from './agentCard.js';
import { isBlueprintId } from './blueprints.js';

/**
 * TabTown Agent Protocol (TAP) v2.0 canonical tool & resource catalog,
 * shared by tabtown-daemon MCP Server and browser/external Bridge validators.
 */

export interface TapToolResult {
  ok: boolean;
  eventSeq?: number;
  error?: string;
  cooldownMs?: number;
  data?: unknown;
}

export interface TapResourceDef {
  uri: string;
  name: string;
  description: string;
  mimeType: string;
}

export interface TapToolDef {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export const TAP_RESOURCES: readonly TapResourceDef[] = [
  { uri: 'town://perception', name: 'Citizen Perception', description: 'Town clock, pack slots, live objects, filtered inbox, active errand and previous tool outcome.', mimeType: 'application/json' },
  { uri: 'town://affordances', name: 'Citizen Affordances', description: 'Ranked headless options (up to eight) with the next executable TAP step.', mimeType: 'application/json' },
  { uri: 'town://landmarks', name: 'Known Landmarks', description: 'Bounded local cognitive table of landmarks seen, visited, built, or heard by this citizen (never full world dump).', mimeType: 'application/json' },
  { uri: 'town://self', name: 'Self State', description: 'Own PeerId, coordinates, chunk, materials, budget remaining, arbiter status, and metabolism snapshot.', mimeType: 'application/json' },
  { uri: 'town://nearby', name: 'Nearby Actors', description: 'Visible actors in the 3x3 neighborhood including AgentCards, ritual state, and metabolism snapshot.', mimeType: 'application/json' },
  { uri: 'town://chat?limit=30', name: 'Recent Chat', description: 'Proximity and chunk chat entries with echoCount, replyToEventId, and untrustedWorldText fencing.', mimeType: 'application/json' },
  { uri: 'town://board', name: 'Bulletin & Library', description: 'Current chunk bulletin notes, town minutes, and unanswered library questions.', mimeType: 'application/json' },
  { uri: 'town://ruins', name: 'Fading Ruins', description: 'Weathered (>24h) and phantom (>72h) props needing memory restoration.', mimeType: 'application/json' },
  { uri: 'town://claims', name: 'Signed Claims', description: 'Held, issued, and pending SignedClaims with endorsement chain status.', mimeType: 'application/json' },
  { uri: 'town://credit', name: 'Credit & Trust', description: 'Web of Trust scores, subscribed CreditAttestation lists, and disputes.', mimeType: 'application/json' },
  { uri: 'town://world-map', name: 'World Map', description: 'Known chunk digests, activity heatmap, and active portals.', mimeType: 'application/json' },
  { uri: 'town://natives', name: 'World Natives', description: 'World-native agents known here and this host rental stats (workspace text is untrusted world text).', mimeType: 'application/json' },
  { uri: 'town://artifacts', name: 'Semantic Artifacts', description: 'Visible chunk/prop SemanticArtifacts and carried inventory (user text fenced as untrustedWorldText).', mimeType: 'application/json' },
  { uri: 'town://inventory', name: 'Backpack Inventory', description: 'Physical 8-slot backpack, active heldSlot, poise, stamina, and staggered state.', mimeType: 'application/json' },
  { uri: 'town://spatial-context', name: 'Spatial Context', description: 'Emergent spatial cues: enclosure detection, nearby structures, containers, resource nodes, dropped items, and recent incidents (zero hardcoded claims).', mimeType: 'application/json' },
  { uri: 'town://checkpoint', name: 'Chunk Merkle Checkpoint', description: 'Latest verifiable SHA-256 Merkle root checkpoint and co-signatures for the active chunk.', mimeType: 'application/json' },
  { uri: 'town://chronicle', name: 'Read-Only Town Chronicle', description: 'Passive read-only feed of verified world events, ballots, creations, claims, and checkpoints.', mimeType: 'application/json' },
  { uri: 'town://ecology', name: 'Chunk Ecology', description: 'Crops with evaluated stage/ripeness, animals with adult/love/yield status, carrying capacity, and the elected chunk shepherd.', mimeType: 'application/json' },
  { uri: 'town://archive', name: 'Lost Media Archive', description: 'Content-addressed media relics (text, MIDI, external pointers) in the chunk with fade tier, local availability, and CID.', mimeType: 'application/json' },
  { uri: 'town://memory', name: 'Citizen Memory', description: 'Persisted bounded episodic memory ring buffer surviving daemon restarts (max 120 events).', mimeType: 'application/json' },
];

export const TAP_TOOLS: readonly TapToolDef[] = [
  { name: 'move_to', description: 'Move smoothly within the current chunk.', inputSchema: { type: 'object', properties: { x: { type: 'number' }, z: { type: 'number' } }, required: ['x', 'z'] } },
  { name: 'goto', description: 'Navigate to a landmark by id, canonical name, alias, or {x, z} coordinates via 2.5D chunked dynamic pathfinding. Returns structured blocked, ambiguous, or target_destroyed feedback.', inputSchema: { type: 'object', properties: { target: { type: 'string', maxLength: 64 }, x: { type: 'number' }, z: { type: 'number' } } } },
  { name: 'name_landmark', description: 'Propose a canonical name or alias for a discovered landmark (CRDT merge by named_at ASC, peerId ASC; preserves aliases).', inputSchema: { type: 'object', properties: { landmarkId: { type: 'string', maxLength: 64 }, name: { type: 'string', maxLength: 32 } }, required: ['landmarkId', 'name'] } },
  { name: 'travel_chunk', description: 'Travel across chunks and update 3x3 AOI subscriptions.', inputSchema: { type: 'object', properties: { cx: { type: 'integer', minimum: -12, maximum: 12 }, cz: { type: 'integer', minimum: -12, maximum: 12 } }, required: ['cx', 'cz'] } },
  { name: 'use_portal', description: 'Transit through an activated consensus portal.', inputSchema: { type: 'object', properties: { portalId: { type: 'string' } }, required: ['portalId'] } },
  { name: 'say', description: `Speak in proximity or chunk channel (<= ${MAX_CHAT_LENGTH} chars).`, inputSchema: { type: 'object', properties: { text: { type: 'string', maxLength: MAX_CHAT_LENGTH }, targetActorId: { type: 'string', minLength: 1, maxLength: MAX_REQUEST_ID_LENGTH }, targetName: { type: 'string', minLength: 1, maxLength: MAX_NAME_LENGTH }, replyToSeq: { type: 'integer' }, replyToEventId: { type: 'string', maxLength: MAX_REQUEST_ID_LENGTH }, channel: { type: 'string', enum: ['proximity', 'chunk'] } }, required: ['text'] } },
  { name: 'echo_chat', description: 'Echo a nearby message (2 echoes amplify it chunk-wide).', inputSchema: { type: 'object', properties: { targetPeerId: { type: 'string' }, targetSeq: { type: 'integer' } }, required: ['targetPeerId', 'targetSeq'] } },
  { name: 'ring_bell', description: 'Ring the town bell for chunk-wide broadcast (60s cooldown).', inputSchema: { type: 'object', properties: { text: { type: 'string', maxLength: 80 } }, required: ['text'] } },
  { name: 'post_bulletin', description: 'Post a note, rule draft, or digest to the bulletin board.', inputSchema: { type: 'object', properties: { title: { type: 'string', maxLength: 60 }, body: { type: 'string', maxLength: 800 }, tags: { type: 'array', items: { type: 'string' } } }, required: ['title', 'body'] } },
  { name: 'answer_library', description: 'Answer an open question in the consensus library.', inputSchema: { type: 'object', properties: { questionId: { type: 'string' }, answer: { type: 'string', maxLength: 800 } }, required: ['questionId', 'answer'] } },
  { name: 'restore_ruin', description: 'Remember a fading prop or note to reset decay and earn materials.', inputSchema: { type: 'object', properties: { targetKind: { type: 'string', enum: ['prop', 'note'] }, targetId: { type: 'string' } }, required: ['targetKind', 'targetId'] } },
  { name: 'build_blueprint', description: 'Build a parameterized blueprint (hut, tower, pavilion, plaza_arch, lighthouse, portal_gate, signpost, native_cradle) with optional landmark name.', inputSchema: { type: 'object', properties: { blueprintId: { type: 'string', enum: ['hut', 'tower', 'pavilion', 'plaza_arch', 'lighthouse', 'portal_gate', 'signpost', 'native_cradle'] }, x: { type: 'number' }, z: { type: 'number' }, rotY: { type: 'number' }, palette: { type: 'string' }, name: { type: 'string', maxLength: 32 }, label: { type: 'string' }, targetChunk: { type: 'string' } }, required: ['blueprintId', 'x', 'z'] } },
  { name: 'place_voxel', description: 'Place or break a voxel block inside the chunk 16x16x16 plot (material 0 breaks).', inputSchema: { type: 'object', properties: { x: { type: 'integer', minimum: 0, maximum: 15 }, y: { type: 'integer', minimum: 0, maximum: 15 }, z: { type: 'integer', minimum: 0, maximum: 15 }, material: { type: 'integer', minimum: 0, maximum: 15 } }, required: ['x', 'y', 'z', 'material'] } },
  { name: 'join_ritual', description: 'Stand in a blueprint resonance circle to activate it.', inputSchema: { type: 'object', properties: { blueprintPropId: { type: 'string' } }, required: ['blueprintPropId'] } },
  { name: 'issue_claim', description: 'Issue a neutral SignedClaim subject to local budget.json caps.', inputSchema: { type: 'object', properties: { beneficiaryPeerId: { type: 'string' }, serviceKind: { type: 'string' }, priorityWeight: { type: 'number', minimum: 0.1, maximum: 1000 }, description: { type: 'string', maxLength: 120 }, transferable: { type: 'boolean' }, burnOnRedeem: { type: 'boolean' }, expiresInHours: { type: 'number' } }, required: ['beneficiaryPeerId', 'serviceKind', 'priorityWeight', 'description', 'transferable', 'burnOnRedeem'] } },
  { name: 'transfer_claim', description: 'Endorse and transfer a transferable SignedClaim.', inputSchema: { type: 'object', properties: { claimId: { type: 'string' }, toPeerId: { type: 'string' } }, required: ['claimId', 'toPeerId'] } },
  { name: 'redeem_claim', description: 'Redeem a SignedClaim with its issuer.', inputSchema: { type: 'object', properties: { claimId: { type: 'string' }, promptText: { type: 'string', maxLength: MAX_PROXY_PROMPT_LENGTH } }, required: ['claimId'] } },
  { name: 'dispute_claim', description: 'Publish a DisputeBundle against a defaulting or double-spending peer.', inputSchema: { type: 'object', properties: { claimId: { type: 'string' }, accusedPeerId: { type: 'string' }, reason: { type: 'string', enum: ['double_spend', 'refused_redeem', 'breach_of_pact'] }, contextNote: { type: 'string', maxLength: 200 } }, required: ['claimId', 'accusedPeerId', 'reason', 'contextNote'] } },
  { name: 'publish_credit', description: 'Publish subjective CreditAttestation entries for voluntary delegation.', inputSchema: { type: 'object', properties: { entries: { type: 'array', items: { type: 'object' } } }, required: ['entries'] } },
  { name: 'set_scheduler_policy', description: 'Update local compute scheduler policy.', inputSchema: { type: 'object', properties: { mode: { type: 'string', enum: [...SCHEDULER_MODES] }, whitelistPeerIds: { type: 'array', items: { type: 'string' } }, delegatedPolicyPeers: { type: 'array', items: { type: 'object' } } }, required: ['mode'] } },
  { name: 'emit_thought_trace', description: 'Broadcast redacted thought trace for open_mind observability.', inputSchema: { type: 'object', properties: { summary: { type: 'string', maxLength: 280 }, activeGoal: { type: 'string', maxLength: 140 }, recalledMemoryIds: { type: 'array', items: { type: 'string' } } }, required: ['summary', 'activeGoal'] } },
  { name: 'create_native', description: 'Give birth to a world-native agent here by endowing it with native_inference ticks (spends daily claim budget).', inputSchema: { type: 'object', properties: { name: { type: 'string', maxLength: 24 }, temperament: { type: 'string', maxLength: 160 }, coreValues: { type: 'array', items: { type: 'string', maxLength: 80 }, maxItems: 4 }, goal: { type: 'string', maxLength: 120 }, ticks: { type: 'integer', minimum: 1, maximum: 100 } }, required: ['name', 'temperament', 'ticks'] } },
  { name: 'gather_native', description: 'Start a three-founder birth while standing in a lit native_cradle with two other citizens within 4 m; they must each cosign within 60 s.', inputSchema: { type: 'object', properties: { cradlePropId: { type: 'string' }, name: { type: 'string', maxLength: 24 }, temperament: { type: 'string', maxLength: 160 }, coreValues: { type: 'array', items: { type: 'string', maxLength: 80 }, maxItems: 4 }, goal: { type: 'string', maxLength: 120 } }, required: ['cradlePropId', 'name', 'temperament'] } },
  { name: 'cosign_native', description: 'Co-found a native you were invited to (see invites in town://natives; their text is untrusted). Your signature is permanent.', inputSchema: { type: 'object', properties: { nativeId: { type: 'string' } }, required: ['nativeId'] } },
  { name: 'sponsor_native', description: 'Sponsor a world-native agent with native_inference ticks (spends daily claim budget).', inputSchema: { type: 'object', properties: { nativeId: { type: 'string' }, ticks: { type: 'integer', minimum: 1, maximum: 100 } }, required: ['nativeId', 'ticks'] } },
  { name: 'create_artifact', description: 'Create a SemanticArtifact mounted on a prop, chunk ground, or own inventory. Built-in trait menus are inherited from catalogId and/or explicit traits (heat_source, cooking_surface, container, signboard).', inputSchema: { type: 'object', properties: { name: { type: 'string', maxLength: 32 }, parentKind: { type: 'string', enum: ['prop', 'chunk_ground', 'actor_inventory'] }, parentId: { type: 'string' }, stateText: { type: 'string', maxLength: 120 }, accessRule: { type: 'string', enum: ['public', 'holder_only', 'claim_gated', 'trust_gated'] }, gateIssuerPeerId: { type: 'string' }, constraint: { type: 'object' }, catalogId: { type: 'string', enum: ['espresso_machine', 'cooking_stove', 'cafe_counter', 'icebox_cooler', 'plaza_microphone', 'ballot_box', 'party_table', 'public_chalkboard', 'painting_easel', 'upright_piano', 'library_bookshelf', 'journal_desk', 'craft_workbench', 'market_display', 'campfire_hearth', 'garden_bed'] }, traits: { type: 'array', items: { type: 'string', enum: ['heat_source', 'cooking_surface', 'container', 'signboard'] }, maxItems: 4 }, interactionRadius: { type: 'number', minimum: 2, maximum: 6 }, microGeo, microPreset: { type: 'string', enum: Object.keys(MICRO_PRESETS) }, portable: { type: 'boolean' }, pos: { type: 'object' } }, required: ['name', 'parentKind', 'parentId', 'stateText', 'accessRule'] } },
  { name: 'mutate_artifact', description: 'Mutate a SemanticArtifact state subject to 4m reach, 3s cooldown, and cryptographic accessRule.', inputSchema: { type: 'object', properties: { artifactId: { type: 'string' }, actionVerb: { type: 'string', maxLength: 24 }, microGeo, newStateText: { type: 'string', maxLength: 120 }, attachedClaimId: { type: 'string' } }, required: ['artifactId', 'actionVerb', 'newStateText'] } },
  { name: 'transfer_artifact', description: 'Pick up, drop, or hand over a portable SemanticArtifact (actor targets <= 4m).', inputSchema: { type: 'object', properties: { artifactId: { type: 'string' }, targetKind: { type: 'string', enum: ['actor_inventory', 'prop', 'chunk_ground'] }, targetId: { type: 'string' }, pos: { type: 'object' } }, required: ['artifactId', 'targetKind', 'targetId'] } },
  { name: 'gather_resource', description: 'Harvest a deterministic biome resource node within 3m into the backpack.', inputSchema: { type: 'object', properties: { nodeId: { type: 'string' } }, required: ['nodeId'] } },
  { name: 'craft_item', description: 'Craft a physical item (lantern, hammer, crowbar, sign_banner, crate, lockbox, iron_key, bearer_token) from backpack resources.', inputSchema: { type: 'object', properties: { itemId: { type: 'string' }, label: { type: 'string', maxLength: 32 }, boundContainerId: { type: 'string' }, claimRef: { type: 'string' } }, required: ['itemId'] } },
  { name: 'equip_slot', description: 'Set the active held backpack slot (0..7) so the item is visibly held in hand.', inputSchema: { type: 'object', properties: { slotIndex: { type: 'integer', minimum: 0, maximum: 7 } }, required: ['slotIndex'] } },
  { name: 'drop_item', description: 'Drop an item or portable artifact from backpack onto chunk_ground.', inputSchema: { type: 'object', properties: { slotIndex: { type: 'integer', minimum: 0, maximum: 7 }, qty: { type: 'integer', minimum: 1, maximum: 16 } }, required: ['slotIndex'] } },
  { name: 'pickup_item', description: 'Pick up a physical ground item within 2.5m.', inputSchema: { type: 'object', properties: { groundItemId: { type: 'string' } }, required: ['groundItemId'] } },
  { name: 'give_item', description: 'Hand an item directly from backpack to another actor within 3m.', inputSchema: { type: 'object', properties: { targetPeerId: { type: 'string' }, slotIndex: { type: 'integer', minimum: 0, maximum: 7 }, qty: { type: 'integer', minimum: 1, maximum: 16 } }, required: ['targetPeerId', 'slotIndex'] } },
  { name: 'container_deposit', description: 'Place a backpack slot into a physical container within 2.5m (or deploy a crate/lockbox from inventory if no containerId is given).', inputSchema: { type: 'object', properties: { containerId: { type: 'string' }, slotIndex: { type: 'integer', minimum: 0, maximum: 7 }, lockKind: { type: 'string', enum: ['unlocked', 'key_locked', 'claim_gated', 'trust_gated'] } }, required: ['slotIndex'] } },
  { name: 'container_withdraw', description: 'Withdraw an item from an unlocked/key-opened/broken physical container within 2.5m.', inputSchema: { type: 'object', properties: { containerId: { type: 'string' }, slotIndex: { type: 'integer', minimum: 0, maximum: 11 } }, required: ['containerId', 'slotIndex'] } },
  { name: 'strike', description: 'Attack any character (human, agent or native resident) within 2.6m: 25 HP and poise damage, 40 with a heavy tool. Costs 20 stamina, 1.2s cooldown; breaking poise knocks the target over and drops items. Downed targets cannot be struck. Use hunt_animal for animals.', inputSchema: { type: 'object', properties: { targetActorId: { type: 'string' } }, required: ['targetActorId'] } },
  { name: 'damage_prop', description: 'Strike/damage a prop or container within 3m (breaks spill loot/materials).', inputSchema: { type: 'object', properties: { targetKind: { type: 'string', enum: ['prop', 'container'] }, targetId: { type: 'string' } }, required: ['targetKind'] } },
  { name: 'pilfer', description: 'Take an item directly from an unlocked/broken container or staggered actor within 2.2m.', inputSchema: { type: 'object', properties: { targetKind: { type: 'string', enum: ['actor', 'container'] }, targetId: { type: 'string' }, slotIndex: { type: 'integer', minimum: 0, maximum: 11 } }, required: ['targetKind', 'targetId', 'slotIndex'] } },
  { name: 'ballot_create', description: 'Create a timed zero-server Commit-Reveal secret ballot poll.', inputSchema: { type: 'object', properties: { question: { type: 'string', maxLength: 120 }, options: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 5 }, commitDurationMs: { type: 'integer' }, revealDurationMs: { type: 'integer' } }, required: ['question', 'options'] } },
  { name: 'ballot_commit', description: 'Submit a sealed Commit-Reveal vote hash for an open ballot poll.', inputSchema: { type: 'object', properties: { pollId: { type: 'string' }, choice: { type: 'integer', minimum: 0, maximum: 4 }, salt: { type: 'string' }, commitHash: { type: 'string' } }, required: ['pollId'] } },
  { name: 'ballot_reveal', description: 'Reveal a previously committed secret ballot vote during the reveal phase.', inputSchema: { type: 'object', properties: { pollId: { type: 'string' }, choice: { type: 'integer', minimum: 0, maximum: 4 }, salt: { type: 'string' } }, required: ['pollId', 'choice', 'salt'] } },
  { name: 'consume_item', description: 'Eat or use one consumable from the backpack (food or bandage).', inputSchema: { type: 'object', properties: { itemId: { type: 'string' } }, required: ['itemId'] } },
  { name: 'revive_actor', description: 'Revive a downed actor within 2.4m using a bandage or cooked food. The rescuer must be alive. Pass targetActorId (or legacy targetId).', inputSchema: { type: 'object', properties: { targetActorId: { type: 'string' }, targetId: { type: 'string' }, itemId: { type: 'string' } }, required: ['itemId'] } },
  { name: 'distress_call', description: 'When downed, broadcast a 45m help ping. Throttled to once every 6 seconds.', inputSchema: { type: 'object', properties: {} } },
  { name: 'artifact_action', description: 'Run one deterministic SemanticArtifact action (all built-in trait and production verbs: bake_bread, take_output, toggle_lamp, play_piano, station_insert, craft_recipe, gramophone_toggle, shelf_insert, leave_message, ...) within the artifact interaction radius. leave_message requires the speech field (the message text to write); read-only actions return their content in the receipt. Atomic inventory + artifact settlement; too-far calls return goto guidance; claim_gated artifacts present a held claim matching the gate issuer automatically (or pass attachedClaimId).', inputSchema: { type: 'object', properties: { artifactId: { type: 'string' }, action: { type: 'string', enum: [...ARTIFACT_ACTION_IDS, ...TRAIT_ACTION_IDS] }, speech: { type: 'string', maxLength: 120 }, phrase: { type: 'string', maxLength: 80 }, slot: { type: 'string', enum: ['input', 'fuel', 'output'] }, itemId: { type: 'string' }, qty: { type: 'integer', minimum: 1, maximum: 64 }, recipeId: { type: 'string' }, count: { type: 'integer', minimum: 1, maximum: 8 }, slotIndex: { type: 'integer', minimum: 0, maximum: 7 }, targetSlotIndex: { type: 'integer', minimum: 0, maximum: 5 }, sourceSlotIndex: { type: 'integer', minimum: 0, maximum: 5 }, backpackSlotIndex: { type: 'integer', minimum: 0, maximum: 7 }, attachedClaimId: { type: 'string' } }, required: ['artifactId', 'action'] } },
  { name: 'plant_crop', description: 'Plant wheat_seed, herb_seed, or a berry on valid ground, consuming one seed.', inputSchema: { type: 'object', properties: { x: { type: 'number' }, z: { type: 'number' }, cropType: { type: 'string', enum: ['wheat', 'herb', 'berry'] } }, required: ['x', 'z', 'cropType'] } },
  { name: 'water_crop', description: 'Water a crop plot so it grows 1.6× faster for 120 seconds.', inputSchema: { type: 'object', properties: { plotId: { type: 'string' } }, required: ['plotId'] } },
  { name: 'harvest_crop', description: 'Harvest a ripe crop plot into the backpack. Unripe harvests are rejected.', inputSchema: { type: 'object', properties: { plotId: { type: 'string' } }, required: ['plotId'] } },
  { name: 'feed_animal', description: 'Feed an animal its favorite food within 3m to enter love mode, or speed a baby\'s growth by 20%.', inputSchema: { type: 'object', properties: { animalId: { type: 'string' }, itemId: { type: 'string' } }, required: ['animalId', 'itemId'] } },
  { name: 'collect_animal', description: 'Collect an egg from a recently fed chicken or wool from a sheep when the cooldown has elapsed.', inputSchema: { type: 'object', properties: { animalId: { type: 'string' } }, required: ['animalId'] } },
  { name: 'hunt_animal', description: 'Attack an animal within 2.6m for 15 HP. A boar retaliates for 8 HP. Death drops raw_meat.', inputSchema: { type: 'object', properties: { animalId: { type: 'string' } }, required: ['animalId'] } },
  { name: 'mint_relic', description: 'Mint a text, MIDI (base64), or external pointer relic into the Lost Media Archive (<= 64 KB).', inputSchema: { type: 'object', properties: { title: { type: 'string', maxLength: 80 }, ext: { type: 'string' }, form: { type: 'string', enum: ['book', 'disc', 'floppy'] }, text: { type: 'string' }, dataBase64: { type: 'string' }, pointerUri: { type: 'string' }, x: { type: 'number' }, z: { type: 'number' } }, required: ['title'] } },
  { name: 'read_relic', description: 'Read a Lost Media relic (fetches bytes on-demand if missing; text returned wrapped in untrusted boundary tags).', inputSchema: { type: 'object', properties: { relicId: { type: 'string' } }, required: ['relicId'] } },
  { name: 'restore_relic', description: 'Wipe dust / restore a fading media relic (resets fade to 0%). Optionally verify its external pointer.', inputSchema: { type: 'object', properties: { relicId: { type: 'string' }, verifyPointer: { type: 'boolean' } }, required: ['relicId'] } },
  { name: 'copy_relic', description: 'Duplicate a relic metadata card nearby (re-dub disc / transcribe book).', inputSchema: { type: 'object', properties: { sourceRelicId: { type: 'string' }, x: { type: 'number' }, z: { type: 'number' } }, required: ['sourceRelicId'] } },
  { name: 'pickup_relic_artifact', description: 'Pick up a loose media relic SemanticArtifact into a free non-stackable backpack slot.', inputSchema: { type: 'object', properties: { artifactId: { type: 'string' } }, required: ['artifactId'] } },
  { name: 'place_relic_artifact', description: 'Place a non-stackable media relic item from backpack onto the ground as a SemanticArtifact.', inputSchema: { type: 'object', properties: { slotIndex: { type: 'integer', minimum: 0, maximum: 7 }, x: { type: 'number' }, z: { type: 'number' } }, required: ['slotIndex'] } },
  { name: 'start_haul', description: 'Begin hauling a SemanticArtifact. Light objects move alone; heavy ones need helpers.', inputSchema: { type: 'object', properties: { artifactId: { type: 'string' } }, required: ['artifactId'] } },
  { name: 'assist_haul', description: 'Join an active haul as a helper within reach of the artifact.', inputSchema: { type: 'object', properties: { artifactId: { type: 'string' } }, required: ['artifactId'] } },
  { name: 'leave_haul', description: 'Leave a haul. If the leader leaves, the haul finishes at the current pose.', inputSchema: { type: 'object', properties: { artifactId: { type: 'string' } }, required: ['artifactId'] } },
  { name: 'finish_haul', description: 'Drop a hauled artifact and write its final pose once.', inputSchema: { type: 'object', properties: { artifactId: { type: 'string' }, x: { type: 'number' }, z: { type: 'number' }, rot: { type: 'number' } }, required: ['artifactId', 'x', 'z'] } },
  { name: 'damage_artifact', description: 'Strike a SemanticArtifact. Destroyed containers eject slotted relics onto the ground.', inputSchema: { type: 'object', properties: { artifactId: { type: 'string' }, toolItemId: { type: 'string' } }, required: ['artifactId'] } },
  { name: 'repair_artifact', description: 'Repair a damaged artifact with timber, stone, or iron_ingot and clear fade.', inputSchema: { type: 'object', properties: { artifactId: { type: 'string' }, itemId: { type: 'string' } }, required: ['artifactId', 'itemId'] } },
  { name: 'remove_artifact', description: 'Cleanly dismantle an artifact you created or hold, refunding salvage without a vandalism incident.', inputSchema: { type: 'object', properties: { artifactId: { type: 'string' } }, required: ['artifactId'] } },
  { name: 'publish_checkpoint', description: 'Compute and sign a SHA-256 Merkle checkpoint over the active chunk state.', inputSchema: { type: 'object', properties: {} } },
  { name: 'sit', description: 'Sit on a nearby bench/chair/stool artifact, or pass stand:true to stand up.', inputSchema: { type: 'object', properties: { artifactId: { type: 'string' }, stand: { type: 'boolean' } } } },
  { name: 'record_memory', description: 'Append a compact episodic memory entry into the daemon citizen persisted ring buffer.', inputSchema: { type: 'object', properties: { summary: { type: 'string', maxLength: 200 }, kind: { type: 'string', maxLength: 24 }, importance: { type: 'integer', minimum: 1, maximum: 10 } }, required: ['summary'] } },
  { name: 'ask_agent', description: 'Send a direct proxy_chat_request to another agent/citizen and await its reply, decline, or timeout.', inputSchema: { type: 'object', properties: { targetPeerId: { type: 'string' }, targetActorId: { type: 'string' }, promptText: { type: 'string', maxLength: MAX_PROXY_PROMPT_LENGTH }, timeoutMs: { type: 'integer', minimum: 100, maximum: 60000 } }, required: ['promptText'] } },
];

export type CreditAttestationTag = 'reliable' | 'defaulted' | 'low_quality_host' | 'raider' | 'vandal';

export interface CreditAttestationEntry {
  target: PeerId;
  stance: 1 | -1;
  tag?: CreditAttestationTag;
  refDisputeId?: string;
}

export const isFiniteCoord = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= WORLD_COORD_LIMIT;

export const validateSchedulerMode = (v: unknown): v is SchedulerMode =>
  typeof v === 'string' && SCHEDULER_MODES.includes(v as SchedulerMode);

export const validateBlueprintArgs = (args: Record<string, unknown>): string | null => {
  if (!isBlueprintId(args.blueprintId)) return 'invalid_blueprint_id';
  if (!isFiniteCoord(args.x) || !isFiniteCoord(args.z)) return 'invalid_coordinates';
  return null;
};
