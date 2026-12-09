// Source: https://w22ndc.sknt.ru/pvp/ffa/calculations.json
export const ffaRules = {
  "caches": [
    {
      "id": "starter",
      "depth": 18,
      "offset": -5,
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
        "right-light": 1,
        "manipulator": 2
      }
    },
    {
      "id": "signal",
      "depth": 29,
      "offset": 14,
      "zone": "local",
      "guaranteed": {
        "wave": 1,
        "hull-m": 1
      }
    },
    {
      "id": "light",
      "depth": 31,
      "offset": -23,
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
      "depth": 59,
      "offset": 16,
      "zone": "middle",
      "guaranteed": {
        "motor-heavy": 2,
        "left-medium": 1,
        "right-medium": 1
      }
    },
    {
      "id": "medium",
      "depth": 72,
      "offset": -32,
      "zone": "middle",
      "guaranteed": {
        "gun-medium": 1,
        "ammo-medium": 2
      }
    },
    {
      "id": "heavy-drive",
      "depth": 94,
      "offset": -31,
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
      "depth": 98,
      "offset": 29,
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
      "depth": 112,
      "offset": 18,
      "zone": "core",
      "guaranteed": {
        "hull-l": 1
      }
    },
    {
      "id": "heavy-gun",
      "depth": 123,
      "offset": -13,
      "zone": "core",
      "guaranteed": {
        "gun-heavy": 1,
        "ammo-heavy": 2
      }
    },
    {
      "id": "conveyor-components",
      "depth": 53,
      "offset": -14,
      "zone": "middle",
      "guaranteed": {
        "conveyor-components": 1
      }
    },
    {
      "id": "bridge-crane",
      "depth": 130,
      "offset": 10,
      "zone": "core",
      "guaranteed": {
        "bridge-crane": 1
      }
    },
    {
      "id": "field-spares",
      "depth": 13,
      "offset": -20,
      "zone": "local",
      "guaranteed": {
        "cell": 1,
        "cpu": 1,
        "radio": 1
      }
    },
    {
      "id": "sensors",
      "depth": 28,
      "offset": 36,
      "zone": "local",
      "guaranteed": {
        "locator": 1,
        "radio": 1
      }
    },
    {
      "id": "light-reserve",
      "depth": 44,
      "offset": -39,
      "zone": "local",
      "guaranteed": {
        "ammo-light": 2
      }
    },
    {
      "id": "drive-control",
      "depth": 68,
      "offset": 39,
      "zone": "middle",
      "guaranteed": {
        "traction-cell": 1,
        "cpu": 1,
        "radio": 1,
        "locator": 1,
        "manipulator": 2
      }
    },
    {
      "id": "middle-reserve",
      "depth": 79,
      "offset": 5,
      "zone": "middle",
      "guaranteed": {
        "ammo-medium": 1,
        "radio": 1
      }
    },
    {
      "id": "core-reserve",
      "depth": 108,
      "offset": -13,
      "zone": "core",
      "guaranteed": {
        "ammo-heavy": 1
      }
    },
    {
      "id": "inner-spares",
      "depth": 133,
      "offset": -4,
      "zone": "core",
      "guaranteed": {
        "locator": 1,
        "cell": 1
      }
    },
    {
      "id": "central",
      "depth": 154,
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
      "depth": 41,
      "offset": 30,
      "width": 8,
      "depthMeters": 6,
      "height": 9
    },
    {
      "depth": 49,
      "offset": -32,
      "width": 8,
      "depthMeters": 6,
      "height": 11
    },
    {
      "depth": 85,
      "offset": -48,
      "width": 9,
      "depthMeters": 7,
      "height": 14
    },
    {
      "depth": 86,
      "offset": 28,
      "width": 8,
      "depthMeters": 7,
      "height": 2
    },
    {
      "depth": 113,
      "offset": 28,
      "width": 7,
      "depthMeters": 9,
      "height": 12
    },
    {
      "depth": 103,
      "offset": -5,
      "width": 6,
      "depthMeters": 10,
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
    "size": 384,
    "spawnRadius": 154,
    "sight": 44
  }
};
