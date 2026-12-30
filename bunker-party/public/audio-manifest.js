// Licensed existing music plus authored foley and optional alternate phase score. No continuous noise bed.
export const AUDIO_MANIFEST=Object.freeze({
  "enabled": true,
  "ambienceEnabled": false,
  "sfxEnabled": true,
  "scenarioMusic": {
    "10": "cosmic",
    "11": "cosmic",
    "12": "climate",
    "13": "climate",
    "14": "climate",
    "15": "conflict",
    "16": "technology",
    "17": "anomaly",
    "18": "mystery",
    "19": "technology",
    "20": "conflict",
    "21": "technology",
    "22": "anomaly",
    "23": "mystery",
    "24": "technology",
    "25": "cosmic",
    "26": "cosmic",
    "27": "anomaly",
    "28": "technology",
    "29": "anomaly",
    "30": "climate",
    "01": "mystery",
    "02": "conflict",
    "03": "mystery",
    "04": "mystery",
    "05": "climate",
    "06": "conflict",
    "07": "conflict",
    "08": "cosmic",
    "09": "technology"
  },
  "phaseMusic": {
    "lobby": "climate",
    "shelter": "mystery",
    "reveal": "mystery",
    "discussion": "anomaly",
    "final": "technology",
    "rules": "climate",
    "round": "mystery",
    "defense": "anomaly",
    "runoff": "tension",
    "threat": "conflict",
    "elimination": "cosmic",
    "vote": "tension"
  },
  "sfx": [
    "profession",
    "ability-reveal",
    "vote",
    "ready",
    "eliminated",
    "finale",
    "biology",
    "health",
    "hobby",
    "inventory",
    "fact",
    "ability-private",
    "ability-change",
    "ability-vote",
    "tally",
    "door",
    "dossier",
    "ballot-close",
    "rules",
    "round",
    "discussion",
    "shelter"
  ],
  "phaseProfile": "v2",
  "phaseMusicV2": {
    "lobby": "lobby-airlock",
    "rules": "lobby-airlock",
    "shelter": "shelter-roster",
    "round": "shelter-roster",
    "reveal": "shelter-roster",
    "discussion": "discussion-watch",
    "defense": "discussion-watch",
    "vote": "vote-countdown",
    "runoff": "vote-countdown"
  },
  "sfxVariants": {
    "profession": [
      "sfx-profession-v1.ogg",
      "sfx-profession-v2.ogg",
      "sfx-profession-v3.ogg"
    ],
    "biology": [
      "sfx-biology-v1.ogg",
      "sfx-biology-v2.ogg",
      "sfx-biology-v3.ogg"
    ],
    "health": [
      "sfx-health-v1.ogg",
      "sfx-health-v2.ogg",
      "sfx-health-v3.ogg"
    ],
    "hobby": [
      "sfx-hobby-v1.ogg",
      "sfx-hobby-v2.ogg",
      "sfx-hobby-v3.ogg"
    ],
    "inventory": [
      "sfx-inventory-v1.ogg",
      "sfx-inventory-v2.ogg",
      "sfx-inventory-v3.ogg"
    ],
    "fact": [
      "sfx-fact-v1.ogg",
      "sfx-fact-v2.ogg",
      "sfx-fact-v3.ogg"
    ],
    "dossier": [
      "sfx-dossier-v1.ogg",
      "sfx-dossier-v2.ogg",
      "sfx-dossier-v3.ogg"
    ],
    "ability-reveal": [
      "sfx-ability-reveal-v1.ogg",
      "sfx-ability-reveal-v2.ogg",
      "sfx-ability-reveal-v3.ogg"
    ],
    "ability-private": [
      "sfx-ability-private-v1.ogg",
      "sfx-ability-private-v2.ogg",
      "sfx-ability-private-v3.ogg"
    ],
    "ability-change": [
      "sfx-ability-change-v1.ogg",
      "sfx-ability-change-v2.ogg",
      "sfx-ability-change-v3.ogg"
    ],
    "ability-vote": [
      "sfx-ability-vote-v1.ogg",
      "sfx-ability-vote-v2.ogg",
      "sfx-ability-vote-v3.ogg"
    ],
    "ready": [
      "sfx-ready-v1.ogg",
      "sfx-ready-v2.ogg",
      "sfx-ready-v3.ogg"
    ],
    "vote": [
      "sfx-vote-v1.ogg",
      "sfx-vote-v2.ogg",
      "sfx-vote-v3.ogg"
    ],
    "tally": [
      "sfx-tally-v1.ogg",
      "sfx-tally-v2.ogg",
      "sfx-tally-v3.ogg"
    ],
    "ballot-close": [
      "sfx-ballot-close-v1.ogg",
      "sfx-ballot-close-v2.ogg",
      "sfx-ballot-close-v3.ogg"
    ],
    "door": [
      "sfx-door-v1.ogg",
      "sfx-door-v2.ogg",
      "sfx-door-v3.ogg"
    ],
    "eliminated": [
      "sfx-eliminated-v1.ogg",
      "sfx-eliminated-v2.ogg",
      "sfx-eliminated-v3.ogg"
    ],
    "finale": [
      "sfx-finale-v1.ogg",
      "sfx-finale-v2.ogg",
      "sfx-finale-v3.ogg"
    ],
    "rules": [
      "sfx-rules-v1.ogg",
      "sfx-rules-v2.ogg",
      "sfx-rules-v3.ogg"
    ],
    "round": [
      "sfx-round-v1.ogg",
      "sfx-round-v2.ogg",
      "sfx-round-v3.ogg"
    ],
    "discussion": [
      "sfx-discussion-v1.ogg",
      "sfx-discussion-v2.ogg",
      "sfx-discussion-v3.ogg"
    ],
    "shelter": [
      "sfx-shelter-v1.ogg",
      "sfx-shelter-v2.ogg",
      "sfx-shelter-v3.ogg"
    ]
  },
  "sfxDurationSec": {
    "sfx-profession-v1.ogg": 0.9073,
    "sfx-profession-v2.ogg": 0.9073,
    "sfx-profession-v3.ogg": 0.9073,
    "sfx-biology-v1.ogg": 0.6773,
    "sfx-biology-v2.ogg": 0.6773,
    "sfx-biology-v3.ogg": 0.6773,
    "sfx-health-v1.ogg": 0.7173,
    "sfx-health-v2.ogg": 0.7173,
    "sfx-health-v3.ogg": 0.7173,
    "sfx-hobby-v1.ogg": 0.7073,
    "sfx-hobby-v2.ogg": 0.7073,
    "sfx-hobby-v3.ogg": 0.7073,
    "sfx-inventory-v1.ogg": 0.7473,
    "sfx-inventory-v2.ogg": 0.7473,
    "sfx-inventory-v3.ogg": 0.7473,
    "sfx-fact-v1.ogg": 0.7273,
    "sfx-fact-v2.ogg": 0.7273,
    "sfx-fact-v3.ogg": 0.7273,
    "sfx-dossier-v1.ogg": 0.8673,
    "sfx-dossier-v2.ogg": 0.8673,
    "sfx-dossier-v3.ogg": 0.8893,
    "sfx-ability-reveal-v1.ogg": 1.2,
    "sfx-ability-reveal-v2.ogg": 1.2,
    "sfx-ability-reveal-v3.ogg": 1.2,
    "sfx-ability-private-v1.ogg": 0.5373,
    "sfx-ability-private-v2.ogg": 0.5373,
    "sfx-ability-private-v3.ogg": 0.5373,
    "sfx-ability-change-v1.ogg": 0.9673,
    "sfx-ability-change-v2.ogg": 0.9907,
    "sfx-ability-change-v3.ogg": 0.9673,
    "sfx-ability-vote-v1.ogg": 0.8673,
    "sfx-ability-vote-v2.ogg": 0.8893,
    "sfx-ability-vote-v3.ogg": 0.8673,
    "sfx-ready-v1.ogg": 0.4373,
    "sfx-ready-v2.ogg": 0.4373,
    "sfx-ready-v3.ogg": 0.4373,
    "sfx-vote-v1.ogg": 0.5907,
    "sfx-vote-v2.ogg": 0.5673,
    "sfx-vote-v3.ogg": 0.5907,
    "sfx-tally-v1.ogg": 1.03,
    "sfx-tally-v2.ogg": 1.03,
    "sfx-tally-v3.ogg": 1.03,
    "sfx-ballot-close-v1.ogg": 0.9073,
    "sfx-ballot-close-v2.ogg": 0.9073,
    "sfx-ballot-close-v3.ogg": 0.9073,
    "sfx-door-v1.ogg": 1.6,
    "sfx-door-v2.ogg": 1.6,
    "sfx-door-v3.ogg": 1.6,
    "sfx-eliminated-v1.ogg": 1.84,
    "sfx-eliminated-v2.ogg": 1.84,
    "sfx-eliminated-v3.ogg": 1.84,
    "sfx-finale-v1.ogg": 2.14,
    "sfx-finale-v2.ogg": 2.14,
    "sfx-finale-v3.ogg": 2.14,
    "sfx-rules-v1.ogg": 0.7773,
    "sfx-rules-v2.ogg": 0.7773,
    "sfx-rules-v3.ogg": 0.7773,
    "sfx-round-v1.ogg": 0.8873,
    "sfx-round-v2.ogg": 0.8873,
    "sfx-round-v3.ogg": 0.8873,
    "sfx-discussion-v1.ogg": 0.7373,
    "sfx-discussion-v2.ogg": 0.7373,
    "sfx-discussion-v3.ogg": 0.7373,
    "sfx-shelter-v1.ogg": 1.32,
    "sfx-shelter-v2.ogg": 1.32,
    "sfx-shelter-v3.ogg": 1.32
  }
});
