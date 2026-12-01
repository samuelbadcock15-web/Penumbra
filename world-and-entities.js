window.GTA7 = window.GTA7 || {};

GTA7.initWorld = function () {
  const S = GTA7.State;

  // 1. Road Grid (Horizontal & Vertical avenues)
  const roadCoords = [400, 1100, 1800, 2500];
  roadCoords.forEach((pos) => {
    S.roads.push({ x: 200, y: pos - 45, w: 2500, h: 90, dir: 'H' });
    S.roads.push({ x: pos - 45, y: 200, w: 90, h: 2500, dir: 'V' });
  });

  // 2. Tram Track Loop (Runs down the center of the main outer avenues)
  S.tramTrack = [
    { x: 400, y: 400 },
    { x: 2500, y: 400 },
    { x: 2500, y: 2500 },
    { x: 400, y: 2500 }
  ];

  S.tramStations = [
    { name: 'NORTH CENTRAL STATION', x: 1450, y: 340, w: 140, h: 35 },
    { name: 'AIRPORT GATEWAY STOP', x: 2535, y: 1450, w: 35, h: 140 },
    { name: 'SOUTH HARBOR STATION', x: 1450, y: 2535, w: 140, h: 35 },
    { name: 'WEST RESIDENTIAL STOP', x: 330, y: 1450, w: 35, h: 140 }
  ];

  // 3. Key Landmarks & Houses
  S.buildings = [
    // Police HQ
    { name: 'LSPD HQ', type: 'police', x: 1200, y: 520, w: 240, h: 160, color: '#1e3a8a' },
    // Central Hospital
    { name: 'ALL SAINTS HOSPITAL', type: 'hospital', x: 1920, y: 520, w: 260, h: 170, color: '#dc2626' },
    // Downtown Skyscrapers
    { name: 'MAZE TOWER', type: 'skyscraper', x: 520, y: 520, w: 220, h: 220, color: '#334155' },
    { name: 'ARCADE PLAZA', type: 'skyscraper', x: 800, y: 520, w: 200, h: 190, color: '#475569' },
    { name: 'FIB BUILDING', type: 'skyscraper', x: 1200, y: 1200, w: 230, h: 230, color: '#1e293b' },
    // Residential Houses (West & South blocks)
    { name: 'HOUSE #101', type: 'house', x: 520, y: 1200, w: 120, h: 100, color: '#9a3412' },
    { name: 'HOUSE #102', type: 'house', x: 700, y: 1200, w: 120, h: 100, color: '#b45309' },
    { name: 'HOUSE #103', type: 'house', x: 880, y: 1200, w: 120, h: 100, color: '#7c2d12' },
    { name: 'HOUSE #201', type: 'house', x: 520, y: 1900, w: 130, h: 100, color: '#854d0e' },
    { name: 'HOUSE #202', type: 'house', x: 720, y: 1900, w: 130, h: 100, color: '#a16207' },
    // GTA 7 International Airport Terminal
    { name: 'GTA 7 INTL TERMINAL', type: 'airport', x: 2780, y: 650, w: 240, h: 750, color: '#0f766e' }
  ];

  // 4. Spawn Vehicles (Cars, Police, Ambulance, Tram, Airport Jet)
  S.vehicles = [
    // Civilian Cars
    GTA7.createVehicle('sedan', 'Banshee GT', 1100, 950, 0, '#ef4444', 38, 20, 8.2),
    GTA7.createVehicle('sedan', 'Comet S2', 1100, 1450, Math.PI / 2, '#3b82f6', 38, 20, 8.5),
    GTA7.createVehicle('sedan', 'Taxi Cab', 1800, 1300, Math.PI, '#eab308', 40, 20, 7.2),
    GTA7.createVehicle('sedan', 'SUV Patriot', 600, 1100, 0, '#10b981', 44, 22, 6.8),

    // Police Cruisers
    GTA7.createVehicle('police', 'Police Interceptor', 1320, 720, 0, '#111827', 40, 20, 8.8),
    GTA7.createVehicle('police', 'Police Patrol', 1800, 900, Math.PI / 2, '#111827', 40, 20, 8.8),

    // Ambulance
    GTA7.createVehicle('ambulance', 'EMS Ambulance', 2040, 730, 0, '#f8fafc', 46, 22, 7.8),

    // City Public Transport Tram
    GTA7.createVehicle('tram', 'Metro Line 1 Tram', 400, 400, 0, '#0284c7', 110, 26, 5.2),

    // Airport Commercial Jet
    GTA7.createVehicle('plane', 'GTA-747 Airliner', 3350, 750, Math.PI / 2, '#e2e8f0', 110, 85, 14.5)
  ];

  // 5. Spawn Pedestrians
  const shirtColors = ['#f472b6', '#a78bfa', '#34d399', '#fbbf24', '#60a5fa', '#fb923c'];
  for (let i = 0; i < 38; i++) {
    const px = 450 + Math.random() * 2000;
    const py = 450 + Math.random() * 2000;
    S.pedestrians.push({
      x: px,
      y: py,
      angle: Math.random() * Math.PI * 2,
      speed: 1.1 + Math.random() * 0.6,
      color: shirtColors[i % shirtColors.length],
      state: 'walking', // 'walking' | 'injured'
      turnTimer: 60 + Math.floor(Math.random() * 120)
    });
  }
};

GTA7.createVehicle = function (type, name, x, y, angle, color, length, width, maxSpeed) {
  return {
    type,
    name,
    x,
    y,
    angle,
    color,
    length,
    width,
    speed: 0,
    maxSpeed,
    sirenOn: false,
    aiState: type === 'tram' ? 'tram_route' : 'patrol',
    tramWaypointIndex: 1,
    tramStopTimer: 0,
    targetPed: null,
    altitude: 0 // Used for planes
  };
};

GTA7.toggleVehicle = function () {
  const S = GTA7.State;
  const p = S.player;

  // Exit current vehicle
  if (p.inVehicle) {
    const v = p.inVehicle;
    p.x = v.x + Math.cos(v.angle + Math.PI / 2) * (v.width + 18);
    p.y = v.y + Math.sin(v.angle + Math.PI / 2) * (v.width + 18);
    p.inVehicle = null;
    if (v.type === 'tram') v.aiState = 'tram_route';
    return;
  }

  // Enter nearest vehicle within range
  let closest = null;
  let minDist = 75;

  for (const v of S.vehicles) {
    const dist = Math.hypot(v.x - p.x, v.y - p.y);
    if (dist < minDist) {
      minDist = dist;
      closest = v;
    }
  }

  if (closest) {
    p.inVehicle = closest;
    closest.aiState = 'player_driven';

    // Stealing a police car gives an instant 2-star wanted level
    if (closest.type === 'police' && p.wantedLevel < 2) {
      p.wantedLevel = 2;
      closest.sirenOn = true;
    }
  }
};

GTA7.getDistrictName = function (x, y) {
  if (x > 2650) return 'GTA 7 INTL AIRPORT';
  if (x < 1050 && y > 1050) return 'WEST RESIDENTIAL';
  if (x > 1750 && y < 1050) return 'MEDICAL DISTRICT';
  return 'DOWNTOWN CENTRAL';
};
