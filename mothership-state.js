// =========================================================================
// STEALTH ALIEN MOTHERSHIP STATE, AIRLOCK & INTERIOR BOUNDS
// =========================================================================

// Note: currentMap, spaceInteriorActive, spaceStationState, SPACE_DECK_Y,
// and SPACE_STATION_CENTER are defined in game-state.js / space-state.js.

const MOTHERSHIP_CENTER = new THREE.Vector3(0, 340, -1400);
const MOTHERSHIP_DECK_Y = 326;
const MOTHERSHIP_AIRLOCK_POS = new THREE.Vector3(
    MOTHERSHIP_CENTER.x,
    MOTHERSHIP_DECK_Y,
    MOTHERSHIP_CENTER.z + 165
);

const MOTHERSHIP_INTERIOR_ORIGIN = new THREE.Vector3(0, 3200, -1400);
const MOTHERSHIP_INTERIOR_FLOOR_Y = 3200;
const MOTHERSHIP_INTERIOR_EXIT_POS = new THREE.Vector3(
    MOTHERSHIP_INTERIOR_ORIGIN.x,
    MOTHERSHIP_INTERIOR_FLOOR_Y,
    MOTHERSHIP_INTERIOR_ORIGIN.z + 115
);
const MOTHERSHIP_REACTOR_CORE_POS = new THREE.Vector3(
    MOTHERSHIP_INTERIOR_ORIGIN.x,
    MOTHERSHIP_INTERIOR_FLOOR_Y,
    MOTHERSHIP_INTERIOR_ORIGIN.z - 55
);

let mothershipGroup = null;
let mothershipBuilt = false;
let mothershipColliders = [];
let mothershipAirlockBeacon = null;

let mothershipInteriorGroup = null;
let mothershipInteriorBuilt = false;
let mothershipInteriorActive = false;
let mothershipInteriorColliders = [];
let mothershipCoreRing = null;
let mothershipCoreBeacon = null;

const mothershipState = {
    zone: 'EXTERIOR_HULL', // 'EXTERIOR_HULL' | 'MOTHERSHIP_BAY'
    coreStabilized: false,
    interactables: []
};

function registerMothershipExteriorBox(minX, maxX, minZ, maxZ, minY = MOTHERSHIP_DECK_Y - 40, maxY = MOTHERSHIP_DECK_Y + 95) {
    mothershipColliders.push({
        minX,
        maxX,
        minZ,
        maxZ,
        minY,
        maxY
    });
}

function registerMothershipInteriorBox(minX, maxX, minZ, maxZ, height = 45, baseY = MOTHERSHIP_INTERIOR_FLOOR_Y) {
    mothershipInteriorColliders.push({
        minX,
        maxX,
        minZ,
        maxZ,
        minY: baseY - 2,
        maxY: baseY + height
    });
}
