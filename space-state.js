// =========================================================================
// SPACE STATION, TARDIS POCKET INTERIOR & WARP SUB-WORLDS STATE
// =========================================================================

const SPACE_WARP_ALTITUDE = 320;
const SPACE_STATION_CENTER = new THREE.Vector3(0, 2200, -1200);
const SPACE_DECK_Y = 2200;
const SPACE_AIRLOCK_POS = new THREE.Vector3(0, SPACE_DECK_Y, -1245);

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
        subtitle: 'TACTICAL CONSOLE & DEEP-SPACE VIEWPORT',
        origin: new THREE.Vector3(-900, 2000, -180),
        floorY: 2000,
        portalPos: new THREE.Vector3(
            SPACE_INTERIOR_ORIGIN.x,
            SPACE_INTERIOR_FLOOR_Y,
            SPACE_INTERIOR_ORIGIN.z - 52
        ),
        portalRadius: 6.5,
        portalLabel: '[R] WARP TO COMMAND BRIDGE',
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
        subtitle: 'CREW QUARTERS, CRYO BAYS & COURTYARD',
        origin: new THREE.Vector3(0, 2000, -1100),
        floorY: 2000,
        portalPos: new THREE.Vector3(
            SPACE_INTERIOR_ORIGIN.x - 58,
            SPACE_INTERIOR_FLOOR_Y,
            SPACE_INTERIOR_ORIGIN.z
        ),
        portalRadius: 6.5,
        portalLabel: '[R] WARP TO WEST HABITATION WING',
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
        name: 'EAST ENGINEERING WING',
        subtitle: 'WARP TURBINES, REACTOR CONDUITS & CATWALKS',
        origin: new THREE.Vector3(900, 2000, -180),
        floorY: 2000,
        portalPos: new THREE.Vector3(
            SPACE_INTERIOR_ORIGIN.x + 58,
            SPACE_INTERIOR_FLOOR_Y,
            SPACE_INTERIOR_ORIGIN.z
        ),
        portalRadius: 6.5,
        portalLabel: '[R] WARP TO EAST ENGINEERING WING',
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

let spaceStationBuilt = false;
let spaceStationGroup = null;
let spaceStarfield = null;
let spaceStationColliders = [];
let spaceAirlockBeacon = null;

let spaceInteriorBuilt = false;
let spaceInteriorActive = false;
let spaceInteriorGroup = null;
let spaceInteriorColliders = [];
let spaceCoreMesh = null;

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

function registerSubWorldBox(worldId, minX, maxX, minZ, maxZ, height = 26, baseY = SPACE_INTERIOR_FLOOR_Y) {
    if (!subWorldColliders[worldId]) subWorldColliders[worldId] = [];
    subWorldColliders[worldId].push({
        minX,
        maxX,
        minZ,
        maxZ,
        minY: baseY - 2,
        maxY: baseY + height
    });
}
