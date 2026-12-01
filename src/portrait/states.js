export const GAZE = [
  "right",
  "ene",
  "upright",
  "nne",
  "up",
  "nnw",
  "upleft",
  "wnw",
  "left",
  "wsw",
  "downleft",
  "ssw",
  "down",
  "sse",
  "downright",
  "ese",
];
export const COLORS = ["rest", "pink", "blue", "blonde"];
export const ACTIONS = {
  flirt: [
    ["smug", 500],
    ["winkr", 400],
    ["kiss", 500],
    ["hearts", 800],
    ["shy", 600],
  ],
  roll: [
    ["left", 200],
    ["wnw", 70],
    ["upleft", 70],
    ["nnw", 70],
    ["up", 140],
    ["nne", 70],
    ["upright", 70],
    ["ene", 70],
    ["right", 220],
    ["deadpan", 600],
  ],
  yawn: [
    ["yawn1", 400],
    ["yawn2", 300],
    ["yawn", 900],
    ["yawn4", 650],
  ],
  sneeze: [
    ["sneeze1", 650],
    ["half", 160],
    ["sneeze1", 350],
    ["sneeze2", 260],
    ["dizzy", 600],
    ["shy", 500],
  ],
  gum: [
    ["gum1", 700],
    ["gum2", 500],
    ["gum3", 900],
    ["gumpop", 1000],
    ["deadpan", 600],
    ["laugh", 650],
  ],
  whistle: [
    ["whistle1", 650],
    ["whistle2", 650],
    ["whistle1", 550],
    ["whistle2", 650],
  ],
  doze: [
    ["half", 600],
    ["closed", 600],
    ["half", 200],
    ["snore", 2600],
    ["shock", 400],
  ],
  cheeky: [
    ["winkl", 300],
    ["tongue", 850],
    ["grin", 650],
  ],
  curious: [
    ["left", 450],
    ["right", 500],
    ["up", 500],
    ["raised", 650],
    ["smug", 700],
  ],
  cross: [
    ["cross", 700],
    ["fish", 700],
    ["puff", 650],
    ["laugh", 650],
  ],
  wow: [
    ["stars", 900],
    ["grin", 700],
  ],
  sad: [
    ["raised", 450],
    ["cry", 950],
    ["shy", 600],
  ],
  colors: [
    ["pink", 850],
    ["blue", 850],
    ["blonde", 850],
  ],
  fly: [
    ["right", 600],
    ["upleft", 600],
    ["cross", 700],
    ["whistle1", 400],
    ["whistle2", 600],
    ["smug", 650],
  ],
  tug: [
    ["downright", 500],
    ["shock", 300],
    ["ouch", 750],
    ["dizzy", 650],
    ["angry", 700],
  ],
};
export const ALL_STATES = [
  ...new Set([
    "rest",
    "half",
    "closed",
    ...GAZE,
    ...COLORS,
    ...Object.values(ACTIONS)
      .flat()
      .map(([name]) => name),
    "tongue",
    "angry",
    "scrunch",
    "winkr",
    "winkl",
    "puff",
    "kiss",
    "scared",
    "wind",
    "sick",
    "hearts",
  ]),
];
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export function gazeDirection(dx, dy) {
  if (Math.hypot(dx, dy) < 0.13) return "rest";
  const angle = (Math.atan2(-dy, dx) + Math.PI * 2) % (Math.PI * 2);
  return GAZE[Math.round(angle / (Math.PI / 8)) % 16];
}
export function zoneAt(u, v) {
  if (u < 0.12 || u > 0.88 || v < 0.04 || v > 0.94) return null;
  if (v >= 0.415 && v <= 0.49 && u >= 0.3 && u <= 0.46) return "eyeL";
  if (v >= 0.415 && v <= 0.49 && u >= 0.54 && u <= 0.7) return "eyeR";
  if (v < 0.335) return "wrap";
  if (v < 0.42) return "brow";
  if (v >= 0.49 && v <= 0.61 && Math.abs(u - 0.5) <= 0.06) return "nose";
  if (v >= 0.625 && v <= 0.715 && Math.abs(u - 0.5) < 0.14) return "mouth";
  return v > 0.79 ? "chin" : "cheek";
}
export const TAP = {
  brow: "angry",
  eyeL: "ouch",
  eyeR: "ouch",
  nose: "sneeze",
  mouth: "tongue",
  cheek: "puff",
  chin: "laugh",
};
export const HOVER = {
  eyeL: "winkl",
  eyeR: "winkr",
  nose: "cross",
  mouth: "kiss",
};
