// Source: https://w22ndc.sknt.ru/pvp/ffa/calculations.json
export const ffaRules = {
  "caches": [
    {
      "id": "starter",
      "depth": 40,
      "offset": -10,
      "zone": "local",
      "guaranteed": {
        "hull-xs": 1,
        "jet": 1,
        "cell": 2,
        "cpu": 2,
        "radio": 2,
        "locator": 1,
        "hull-s": 1,
        "motor-light": 1,
        "left-light": 1,
        "right-light": 1
      }
    },
    {
      "id": "signal",
      "depth": 114,
      "offset": 24,
      "zone": "local",
      "guaranteed": {
        "wave": 1,
        "hull-m": 1
      }
    },
    {
      "id": "light",
      "depth": 94,
      "offset": -62,
      "zone": "local",
      "guaranteed": {
        "ammo-light": 2,
        "hull-s": 1,
        "jet": 1,
        "cell": 1,
        "cpu": 1,
        "radio": 1,
        "locator": 1,
        "gun-light": 1
      }
    },
    {
      "id": "drive",
      "depth": 163,
      "offset": 38,
      "zone": "middle",
      "guaranteed": {
        "motor-heavy": 2,
        "left-medium": 1,
        "right-medium": 1,
        "traction-cell": 1,
        "cpu": 1,
        "radio": 1,
        "locator": 1
      }
    },
    {
      "id": "medium",
      "depth": 195,
      "offset": -67,
      "zone": "middle",
      "guaranteed": {
        "gun-medium": 1,
        "ammo-medium": 2
      }
    },
    {
      "id": "heavy-drive",
      "depth": 300,
      "offset": -104,
      "zone": "core",
      "guaranteed": {
        "motor-heavy": 4,
        "left-large": 2,
        "right-large": 2,
        "traction-cell": 1
      }
    },
    {
      "id": "heavy-systems",
      "depth": 343,
      "offset": 116,
      "zone": "core",
      "guaranteed": {
        "motor-heavy": 4,
        "traction-cell": 1,
        "cpu": 1,
        "radio": 1,
        "locator": 1
      }
    },
    {
      "id": "heavy-hull",
      "depth": 349,
      "offset": 32,
      "zone": "core",
      "guaranteed": {
        "hull-l": 1
      }
    },
    {
      "id": "heavy-gun",
      "depth": 466,
      "offset": -48,
      "zone": "core",
      "guaranteed": {
        "gun-heavy": 1,
        "ammo-heavy": 2
      }
    },
    {
      "id": "conveyor-components",
      "depth": 154.2,
      "offset": -30,
      "zone": "middle",
      "guaranteed": {
        "conveyor-components": 1
      }
    },
    {
      "id": "bridge-crane",
      "depth": 481.4,
      "offset": 92,
      "zone": "core",
      "guaranteed": {
        "bridge-crane": 1
      }
    },
    {
      "id": "central",
      "depth": 824,
      "offset": 0,
      "zone": "center",
      "guaranteed": {
        "ammo-medium": 2,
        "ammo-heavy": 2
      }
    }
  ],
  "terrain": [
    {
      "depth": 117,
      "offset": 115,
      "width": 26,
      "depthMeters": 24,
      "height": 9
    },
    {
      "depth": 270,
      "offset": 114,
      "width": 34,
      "depthMeters": 23,
      "height": 11
    },
    {
      "depth": 326,
      "offset": -163,
      "width": 19,
      "depthMeters": 43,
      "height": 14
    },
    {
      "depth": 441,
      "offset": -84,
      "width": 28,
      "depthMeters": 16,
      "height": 2
    },
    {
      "depth": 524,
      "offset": 132,
      "width": 32,
      "depthMeters": 30,
      "height": 12
    },
    {
      "depth": 652,
      "offset": -72,
      "width": 26,
      "depthMeters": 19,
      "height": 1.5
    }
  ],
  "weapons": {
    "LIGHT": {
      "damage": 15,
      "range": 32,
      "cycleSeconds": 1.35,
      "rounds": 12,
      "weaponKg": 2.6,
      "weaponArea": 0.1045,
      "magazineKg": 1.4,
      "magazineArea": 0.1225,
      "roundKg": 0.08
    },
    "MEDIUM": {
      "damage": 42,
      "range": 56,
      "cycleSeconds": 1.75,
      "rounds": 10,
      "weaponKg": 62,
      "weaponArea": 0.95,
      "magazineKg": 12,
      "magazineArea": 0.28,
      "roundKg": 0.9
    },
    "HEAVY": {
      "damage": 110,
      "range": 92,
      "cycleSeconds": 2.8,
      "rounds": 8,
      "weaponKg": 185,
      "weaponArea": 3.6,
      "magazineKg": 56,
      "magazineArea": 0.85,
      "roundKg": 5.5
    }
  },
  "arena": {
    "size": 2048,
    "spawnRadius": 824,
    "sight": 54
  }
};
