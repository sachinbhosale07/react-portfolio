import { ACTIONS, ALL_STATES, GAZE, gazeDirection, zoneAt } from "./states";
import { createMesh } from "./mesh";
import manifest from "./manifest.json";

test("gaze selects all sixteen distinct directions and a neutral dead zone", () => {
  expect(gazeDirection(0.01, 0.02)).toBe("rest");
  expect(new Set(GAZE).size).toBe(16);
  for (let i = 0; i < 16; i++) {
    const theta = (i * Math.PI) / 8;
    expect(gazeDirection(Math.cos(theta), -Math.sin(theta))).toBe(GAZE[i]);
  }
});
test("face hit regions ignore the surrounding transparent space", () => {
  expect(zoneAt(0, 0)).toBeNull();
  expect(zoneAt(1, 1)).toBeNull();
  expect(zoneAt(0.5, 0.2)).toBe("wrap");
  expect(zoneAt(0.5, 0.7)).toBe("mouth");
  expect(zoneAt(0.378, 0.45)).toBe("eyeL");
  expect(zoneAt(0.62, 0.45)).toBe("eyeR");
  expect(zoneAt(0.5, 0.56)).toBe("nose");
});
test("all interaction sequences refer to complete known portrait states", () => {
  expect(ALL_STATES).toHaveLength(59);
  expect([...ALL_STATES].sort()).toEqual(manifest);
  for (const sequence of Object.values(ACTIONS))
    for (const [name, duration] of sequence) {
      expect(ALL_STATES).toContain(name);
      expect(duration).toBeGreaterThan(0);
    }
});
test("extreme dragging stays bounded, finite and cannot reverse mesh row or column order", () => {
  const mesh = createMesh(20),
    M = 21,
    span = 1.7 / 20;
  mesh.hold(0.5, 0.5);
  expect(mesh.pull(500, -500)).toBeLessThanOrEqual(0.24);
  for (let i = 0; i < 720; i++) mesh.step();
  const data = mesh.frame();
  expect([...data].every(Number.isFinite)).toBe(true);
  for (let j = 0; j < M; j++)
    for (let i = 1; i < M; i++) {
      const k = j * M + i;
      expect(data[k * 3] - data[(k - 1) * 3] + span).toBeGreaterThan(0);
    }
  for (let j = 1; j < M; j++)
    for (let i = 0; i < M; i++) {
      const k = j * M + i;
      expect(data[k * 3 + 1] - data[(k - M) * 3 + 1] + span).toBeGreaterThan(0);
    }
  mesh.release();
  for (let i = 0; i < 2400; i++) mesh.step();
  const settled = mesh.frame();
  expect(
    Math.max(...[...settled].filter((_, i) => i % 3 !== 2).map(Math.abs)),
  ).toBeLessThan(0.01);
});
