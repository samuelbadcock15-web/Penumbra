// =========================================================================
// SPACE STATION, TARDIS POCKET INTERIOR, EAST HANGAR & WARP SUB-WORLDS STATE
// =========================================================================

// Note: SPACE_WARP_ALTITUDE, SPACE_STATION_CENTER, SPACE_DECK_Y,
// spaceStationGroup, spaceStationBuilt, spaceStationColliders, and
// spaceStarfield are already declared in game-state.js.

const SPACE_AIRLOCK_POS = new THREE.Vector3(0, SPACE_DECK_Y, -45);

const SPACE_INTERIOR_ORIGIN = new THREE.Vector3(0, 2000, -180);
const SPACE_INTERIOR_FLOOR_Y = 2000;
const SPACE_INTERIOR_EXIT_POS = new THREE.Vector3(
    SPACE_INTERIOR_ORIGIN.x,
    SPACE_INTERIOR_FLOOR_Y,
    SPACE_INTERIOR_ORIGIN.z + 52
);

const SPACE_SUB_WORLDS = {
    bridge: {
        id: 'bridge',
        name: 'COMMAND BRIDGE',
        subtitle: 'BREACHED BRIDGE // HULL SCARS & FLICKERING CONSOLES',
        origin: new THREE.Vector3(-900, 2000, -180),
        floorY: 2000,
        portalPos: new THREE.Vector3(
            SPACE_INTERIOR_ORIGIN.x,
            SPACE_INTERIOR_FLOOR_Y,
            SPACE_INTERIOR_ORIGIN.z - 52
        ),
        portalRadius: 6.5,
        portalLabel: '[R] ENTER COMMAND BRIDGE HATCH',
        spawnOffset: new THREE.Vector3(0, 0, 52),
        returnPos: new THREE.Vector3(
            SPACE_INTERIOR_ORIGIN.x,
            SPACE_INTERIOR_FLOOR_Y,
            SPACE_INTERIOR_ORIGIN.z - 42
        ),
        returnYaw: Math.PI,
        accentColor: 0xffaa00,
        skyColor: 0x040b16
    },
    west_wing: {
        id: 'west_wing',
        name: 'WEST HABITATION WING',
        subtitle: 'STASIS CONTAINMENT // ALIEN SPECIMEN BAY',
        origin: new THREE.Vector3(0, 2000, -1100),
        floorY: 2000,
        portalPos: new THREE.Vector3(
            SPACE_INTERIOR_ORIGIN.x - 58,
            SPACE_INTERIOR_FLOOR_Y,
            SPACE_INTERIOR_ORIGIN.z
        ),
        portalRadius: 6.5,
        portalLabel: '[R] ENTER WEST HABITATION HATCH',
        spawnOffset: new THREE.Vector3(52, 0, 0),
        returnPos: new THREE.Vector3(
            SPACE_INTERIOR_ORIGIN.x - 46,
            SPACE_INTERIOR_FLOOR_Y,
            SPACE_INTERIOR_ORIGIN.z
        ),
        returnYaw: -Math.PI / 2,
        accentColor: 0x20c20e,
        skyColor: 0x03110b
    },
    east_wing: {
        id: 'east_wing',
        name: 'EAST ENGINEERING HANGAR',
        subtitle: 'STARFIGHTER BAY // MAIN HANGAR DOOR & JET LAUNCH',
        origin: new THREE.Vector3(900, 2000, -180),
        floorY: 2000,
        portalPos: new THREE.Vector3(
            SPACE_INTERIOR_ORIGIN.x + 58,
            SPACE_INTERIOR_FLOOR_Y,
            SPACE_INTERIOR_ORIGIN.z
        ),
        portalRadius: 6.5,
        portalLabel: '[R] ENTER EAST ENGINEERING HATCH',
        spawnOffset: new THREE.Vector3(-52, 0, 0),
        returnPos: new THREE.Vector3(
            SPACE_INTERIOR_ORIGIN.x + 46,
            SPACE_INTERIOR_FLOOR_Y,
            SPACE_INTERIOR_ORIGIN.z
        ),
        returnYaw: Math.PI / 2,
        accentColor: 0x00ffff,
        skyColor: 0x030e17
    }
};

let spaceAirlockBeacon = null;

let spaceInteriorBuilt = false;
let spaceInteriorActive = false;
let spaceInteriorGroup = null;
let spaceInteriorColliders = [];
let spaceCoreMesh = null;

// Alien attack aftermath state
let flickeringSpaceLights = [];
let woundedSoldierGroup = null;
let woundedSoldierTorso = null;
let woundedSoldierHead = null;
let woundedSoldierAlive = true;
let woundedSoldierTriggered = false;
const WOUNDED_SOLDIER_POS = new THREE.Vector3(
    SPACE_INTERIOR_ORIGIN.x + 18,
    SPACE_INTERIOR_FLOOR_Y,
    SPACE_INTERIOR_ORIGIN.z + 24
);

// East Engineering Hangar: dying crewman, hangar door button, hangar jet & derelict craft
let eastCrewmanGroup = null;
let eastCrewmanHead = null;
let eastCrewmanAlive = true;
const EAST_CREWMAN_LOCAL_POS = new THREE.Vector3(-12, 0.08, 34);

let hangarDoorOpen = false;
let hangarDoorProgress = 0; // 0 = closed, 1 = open
let hangarLeftPanel = null;
let hangarRightPanel = null;
let hangarButtonMesh = null;
let hangarDoorColliderIndex = -1;
const HANGAR_DOOR_LOCAL_Z = -94;
const HANGAR_BUTTON_LOCAL_POS = new THREE.Vector3(24, 2.2, HANGAR_DOOR_LOCAL_Z + 6);

let hangarJetGroup = null;
let hangarJetLaunched = false;
const HANGAR_JET_LOCAL_POS = new THREE.Vector3(0, 0, -24);

let derelictShipGroup = null;
let derelictShipDetected = false;
const DERELICT_SHIP_POS = new THREE.Vector3(0, SPACE_DECK_Y + 35, -720);

const subWorldBuilt = {
    bridge: false,
    west_wing: false,
    east_wing: false
};
const subWorldGroups = {};
const subWorldColliders = {
    bridge: [],
    west_wing: [],
    east_wing: []
};
const subWorldSpinners = {
    bridge: [],
    west_wing: [],
    east_wing: []
};
const tardisPortalBeacons = [];

const spaceStationState = {
    currentZone: 'EXTERIOR_DECK',
    activeSubWorld: null,
    interactables: []
};

function registerSpaceInteriorBox(minX, maxX, minZ, maxZ, height = 26, baseY = SPACE_INTERIOR_FLOOR_Y) {
    spaceInteriorColliders.push({
        minX,
        maxX,
        minZ,
        maxZ,
        minY: baseY - 2,
        maxY: baseY + height
    });
}

function registerSubWorldBox(worldId, minX, maxX, minZ, maxZ, height = 28, baseY = SPACE_INTERIOR_FLOOR_Y) {
    if (!subWorldColliders[worldId]) subWorldColliders[worldId] = [];
    subWorldColliders[worldId].push({
        minX,
        maxX,
        minZ,
        maxZ,
        minY: baseY - 2,
        maxY: baseY + height
    });
    return subWorldColliders[worldId].length - 1;
}
