GTA7.Block2 = {
BORDER_X: -380,
MONORAIL_Y: 26,
BOUNDS: {
minX: -3400,
maxX: -460,
minZ: -1400,
maxZ: 1400
},

// 10x scale road grid for New Leonida County
roadX: [-3200, -2600, -2000, -1400, -800],
roadZ: [-1200, -600, 0, 600, 1200],

jurisdiction: {
lspdStars: 0,
ncpdStars: 0
},

// Elevated Monorail loop at y = 26 so it clears all buildings
monorailRoute: [
{ x: -3200, z: -1200 },
{ x: -800, z: -1200 },
{ x: -800, z: 1200 },
{ x: -3200, z: 1200 }
],

metroBusRoute: [
{ x: -2606.5, z: -606.5 },
{ x: -806.5, z: -606.5 },
{ x: -806.5, z: 606.5 },
{ x: -2606.5, z: 606.5 }
],

buildings: [
{
name: 'CROFT MANOR ESTATE (SAFEHOUSE #401)',
x: -2900,
z: -950,
w: 140,
h: 34,
d: 110,
color: '#d6d3d1',
sky: false,
neon: 0xfacc15,
interiorType: 'mansion',
modal: 'house'
},
{
name: 'THE ROYAL MIRAGE CASINO & RESORT',
x: -1700,
z: -300,
w: 130,
h: 95,
d: 120,
color: '#4c0519',
sky: true,
neon: 0xf43f5e,
interiorType: 'casino',
modal: 'casino'
},
{
name: 'IRON TEMPLE PRO GYM',
x: -1100,
z: 300,
w: 68,
h: 26,
d: 62,
color: '#1e293b',
sky: false,
neon: 0x38bdf8,
interiorType: 'gym',
modal: 'gym'
},
// Positioned safely off the z = -600 and x = -800 roads (canopy is at z - 36 = -566)
{
name: 'RON OIL MEGA GAS & REPAIR',
x: -735,
z: -530,
w: 44,
h: 16,
d: 36,
color: '#7f1d1d',
sky: false,
neon: 0xfacc15,
interiorType: 'gas',
modal: 'gas'
},
{
name: 'NCPD COUNTY SHERIFF HQ',
x: -1700,
z: 300,
w: 84,
h: 42,
d: 76,
color: '#064e3b',
sky: false,
neon: 0x34d399,
interiorType: 'office'
},
{
name: 'AMMU-NATION WESTSIDE DEPOT',
x: -2300,
z: 300,
w: 62,
h: 24,
d: 56,
color: '#3f3f46',
sky: false,
neon: 0xf97316,
interiorType: 'gunstore',
modal: 'gunstore'
},
{
name: 'OUTLAW CUSTOMS & LIFT KITS',
x: -1100,
z: -900,
w: 58,
h: 22,
d: 54,
color: '#422006',
sky: false,
neon: 0xfacc15,
interiorType: 'customs',
modal: 'customs',
requiresVehicle: true
},
{
name: 'LEONIDA FINANCIAL CENTER',
x: -1700,
z: -900,
w: 82,
h: 220,
d: 82,
color: '#0f172a',
sky: true,
neon: 0x2dd4bf,
interiorType: 'office'
},
{
name: 'EMERALD BAY HOTEL',
x: -2300,
z: -300,
w: 76,
h: 165,
d: 76,
color: '#1e1b4b',
sky: true,
neon: 0xc084fc,
interiorType: 'office'
},
{
name: 'PORT LEONIDA FREIGHT HUB',
x: -2900,
z: 300,
w: 110,
h: 36,
d: 95,
color: '#334155',
sky: false,
neon: 0x38bdf8,
interiorType: 'office'
},
{
name: 'SAFEHOUSE #402 (SUNSET VILLA)',
x: -2900,
z: 900,
w: 56,
h: 24,
d: 52,
color: '#78350f',
sky: false,
neon: 0x4ade80,
interiorType: 'house',
modal: 'house'
}
],

getDistrictName(x, z) {
if (x > this.BORDER_X) return null;
if (x < -2550 && z < -600) return 'CROFT HILLS ESTATES (NCPD)';
if (x < -2550 && z > 0) return 'PORT LEONIDA HARBOR (NCPD)';
if (z < -600) return 'NORTH LEONIDA HEIGHTS (NCPD)';
if (Math.abs(z) <= 600 && x > -2100 && x < -1200) return 'ROYAL MIRAGE STRIP (NCPD)';
return 'NEW LEONIDA COUNTY (NCPD)';
},

syncJurisdiction(player) {
    if (!player) return;
    const S = GTA7.State;
    const inBlock2 = player.x <= this.BORDER_X;
    const currentStars = Math.max(player.wantedLevel || 0, (S && S.wantedLevel) || 0);

    if (this._wasInBlock2 === undefined) {
      this._wasInBlock2 = inBlock2;
      return;
    }

    if (inBlock2 !== this._wasInBlock2) {
      if (inBlock2) {
        this.jurisdiction.lspdStars = currentStars;
        const carryover = currentStars >= 4 ? 2 : Math.max(this.jurisdiction.ncpdStars, currentStars > 0 ? 1 : 0);
        player.wantedLevel = carryover;
      } else {
        this.jurisdiction.ncpdStars = currentStars;
        const carryover = currentStars >= 4 ? 2 : Math.max(this.jurisdiction.lspdStars, currentStars > 0 ? 1 : 0);
        player.wantedLevel = carryover;
      }
      this._wasInBlock2 = inBlock2;
    } else if (inBlock2) {
      this.jurisdiction.ncpdStars = currentStars;
      player.wantedLevel = currentStars;
    } else {
      this.jurisdiction.lspdStars = currentStars;
      player.wantedLevel = currentStars;
    }

    if (S) {
      S.wantedLevel = player.wantedLevel;
      S.wanted = player.wantedLevel;
    }
  }
};

block2-life.js
window.GTA7 = window.GTA7 || {};

GTA7.updateBlock2Life = function () {
const S = GTA7.State;
const B2 = GTA7.Block2;
if (!S || !B2 || !S.player) return;

const p = S.player;

// 1. Sync LSPD vs. NCPD jurisdiction wanted stars across the Golden Bay Bridge
if (typeof B2.syncJurisdiction === 'function') {
B2.syncJurisdiction(p);
}

// 2. Inject New Leonida County Radio Stations into GTA7.Audio once
if (GTA7.Audio && Array.isArray(GTA7.Audio.stations) && !B2._radioRegistered) {
B2._radioRegistered = true;
GTA7.Audio.stations.push(
{ id: 'ncpd_country', name: '104.3 NEW LEONIDA OUTLAW & SCANNER', bpm: 108, style: 'synth' },
{ id: 'gfunk', name: '96.1 WESTSIDE G-FUNK FM', bpm: 96, style: 'club' }
);
GTA7.Audio.djLines.ncpd_country = [
"You're crossing the Golden Bay Bridge onto one-oh-four point three New Leonida Outlaw FM! Leave your Vice-Neo felony warrants at the county line, partner!",
"Sheriff's Department reminder: NCPD deputies drive green-and-white interceptors and they do not appreciate high-speed donuts outside the Royal Mirage Casino!",
"Fuel prices at Ron Oil just hit a record high—please refrain from crashing stolen supercars into the gas pumps!"
];
GTA7.Audio.djLines.gfunk = [
"Ninety-six point one Westside G-Funk, broadcasting live from Croft Hills down to Port Leonida Harbor!",
"Shout out to everybody hitting the heavy bag at Iron Temple Gym and rolling out in lifted desert muscle cars!"
];
}

// Auto-tune to County Radio on first entry into Block 2 while driving
const inBlock2 = p.x <= B2.BORDER_X;
  if (inBlock2 && !B2._enteredOnce) {
    B2._enteredOnce = true;
    const audio = GTA7.Audio;
    const recapActive =
      audio &&
      typeof audio.isFourYearsLaterActive === 'function' &&
      audio.isFourYearsLaterActive() &&
      !audio._playedFourYearsEntryRecap;

    if (p.inVehicle && audio && Array.isArray(audio.stations) && !recapActive) {
      const idx = audio.stations.findIndex((st) => st.id === 'ncpd_country');
      if (idx !== -1 && !(window.speechSynthesis && window.speechSynthesis.speaking)) {
        audio.stationIdx = idx;
        audio.updateRadioHud();
        audio.speakRadioSegment('ncpd_country', true);
      }
    }
  }

// 3. Animate Elevated Monorail Sky-Train
const train = B2.monorailTrain;
if (train && train.mesh && B2.monorailRoute) {
const target = B2.monorailRoute[train.waypointIdx];
const dx = target.x - train.x;
const dz = target.z - train.z;
const dist = Math.hypot(dx, dz);

if (dist < 6) {
train.x = target.x;
train.z = target.z;
train.waypointIdx = (train.waypointIdx + 1) % B2.monorailRoute.length;
} else {
train.yaw = Math.atan2(dx, dz);
train.x += Math.sin(train.yaw) * train.speed;
train.z += Math.cos(train.yaw) * train.speed;
}
train.mesh.position.set(train.x, train.y, train.z);
train.mesh.rotation.y = train.yaw;
}

// 4. Explosive Ron Oil Fuel Pumps
if (Array.isArray(B2.fuelPumps)) {
for (const pump of B2.fuelPumps) {
if (pump.exploded) continue;

const hitByBullet = S.bullets.some((b) => Math.hypot(b.x - pump.x, b.z - pump.z) < 3.5);
const hitByFastCar = S.vehicles.some(
(v) => !v.exploded && Math.abs(v.speed) > 0.55 && Math.hypot(v.x - pump.x, v.z - pump.z) < 4.5
);

if (hitByBullet || hitByFastCar) {
pump.exploded = true;
if (typeof GTA7.triggerExplosion === 'function') {
GTA7.triggerExplosion(pump.x, pump.z, 34, 240);
}
// Respawn pump after 25 seconds
setTimeout(() => {
pump.exploded = false;
}, 25000);
}
}
}

// 5. 60 FPS Distance Culling across the 10x city footprint
const cullDist = 950;
for (const ped of S.pedestrians) {
if (ped.state === 'faded') continue;
const d = Math.hypot(ped.x - p.x, ped.z - p.z);
ped.mesh.visible = d < cullDist;
}

for (const v of S.vehicles) {
if (v.exploded || v === p.inVehicle) continue;
const d = Math.hypot(v.x - p.x, v.z - p.z);
v.mesh.visible = d < cullDist * 1.25;
}
};
