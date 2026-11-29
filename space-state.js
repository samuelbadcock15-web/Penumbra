// =========================================================================
// SPACE STATION STATE, TARDIS POCKET INTERIOR & FUTURE ALIEN HOOKS
// =========================================================================

let spaceInteriorActive = false;
let spaceInteriorBuilt = false;
let spaceInteriorGroup = null;
let spaceInteriorColliders = [];
let spaceCoreMesh = null;
let spaceAirlockBeacon = null;

// Exterior Alpha-9 Airlock Portal (on main landing deck)
const SPACE_AIRLOCK_POS = new THREE.Vector3(
    SPACE_STATION_CENTER.x,
    SPACE_DECK_Y,
    SPACE_STATION_CENTER.z - 55
);

// TARDIS Pocket Interior Origin (far above exterior deck so interiors feel huge & self-contained)
const SPACE_INTERIOR_ORIGIN = new THREE.Vector3(0, 1400, 0);
const SPACE_INTERIOR_FLOOR_Y = SPACE_INTERIOR_ORIGIN.y;

// Interior Airlock / Return Portal position inside the TARDIS foyer
const SPACE_INTERIOR_EXIT_POS = new THREE.Vector3(
    SPACE_INTERIOR_ORIGIN.x,
    SPACE_INTERIOR_FLOOR_Y,
    SPACE_INTERIOR_ORIGIN.z + 56
);

// Station systems & room tracking (expandable for rooms, doors, consoles, and later aliens)
const spaceStationState = {
    powerOnline: true,
    airlockSealed: false,
    currentZone: 'EXTERIOR_DECK', // 'EXTERIOR_DECK' | 'TARDIS_FOYER' | 'CORE_ATRIUM' | 'WEST_WING' | 'EAST_WING' | 'COMMAND_BRIDGE'
    interactables: [], // Populated by space-station.js / space-loop.js
    // Reserved for very last phase — kept inactive until aliens are implemented
    aliensEnabled: false,
    aliens: []
};

function registerSpaceInteriorBox(minX, maxX, minZ, maxZ, height = 26) {
    spaceInteriorColliders.push({ minX, maxX, minZ, maxZ, height });
}

function getSpaceInteriorZoneAt(pos) {
    if (!spaceInteriorActive) return 'EXTERIOR_DECK';
    const dx = pos.x - SPACE_INTERIOR_ORIGIN.x;
    const dz = pos.z - SPACE_INTERIOR_ORIGIN.z;

    if (dz > 28) return 'TARDIS_FOYER';
    if (dz < -32 && Math.abs(dx) < 36) return 'COMMAND_BRIDGE';
    if (dx < -28 && Math.abs(dz) < 36) return 'WEST_WING';
    if (dx > 28 && Math.abs(dz) < 36) return 'EAST_WING';
    return 'CORE_ATRIUM';
}

function resetSpaceStationState() {
    spaceInteriorActive = false;
    spaceStationState.powerOnline = true;
    spaceStationState.airlockSealed = false;
    spaceStationState.currentZone = 'EXTERIOR_DECK';
    spaceStationState.aliensEnabled = false;
    spaceStationState.aliens = [];
}
