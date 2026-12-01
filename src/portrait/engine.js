import { createMesh } from "./mesh";
import {
  ACTIONS,
  COLORS,
  GAZE,
  HOVER,
  TAP,
  clamp,
  gazeDirection,
  zoneAt,
} from "./states";

// All expression images are whole portraits. At most two textures participate
// in a short crossfade; no eyes or mouths are composited over another face.
export function createPortraitEngine({
  surface,
  canvas,
  fallback,
  baseUrl,
  onReady,
  onFailure,
}) {
  const gl = canvas.getContext("webgl", {
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
  });
  if (!gl) {
    onFailure();
    return () => {};
  }
  let disposed = false,
    contextLost = false,
    visible = true,
    frameId = 0,
    lastTime = 0,
    accumulator = 0;
  const cleanups = [],
    textures = new Map(),
    inFlight = new Map(),
    failed = new Set(),
    pinned = new Set(),
    mesh = createMesh();
  const fly = surface.querySelector(".portrait-fly"),
    hand = surface.querySelector(".portrait-hand");
  const cap = window.matchMedia("(max-width: 700px)").matches ? 10 : 20;
  const listen = (target, name, fn, options) => {
    target.addEventListener(name, fn, options);
    cleanups.push(() => target.removeEventListener(name, fn, options));
  };
  function shader(type, source) {
    const item = gl.createShader(type);
    gl.shaderSource(item, source);
    gl.compileShader(item);
    if (!gl.getShaderParameter(item, gl.COMPILE_STATUS)) {
      gl.deleteShader(item);
      throw new Error("Portrait shader unavailable");
    }
    return item;
  }
  const program = gl.createProgram(),
    shaders = [];
  try {
    shaders.push(
      shader(
        gl.VERTEX_SHADER,
        "attribute vec2 a; attribute vec3 d; varying vec2 uv; uniform vec2 lean; void main(){uv=a; vec2 p=a+d.xy+lean; gl_Position=vec4((p.x-.5)*2./1.7,(.5-p.y)*2./1.7,0.,1.);}",
      ),
    );
    shaders.push(
      shader(
        gl.FRAGMENT_SHADER,
        "precision mediump float; varying vec2 uv; uniform sampler2D faceA; uniform sampler2D faceB; uniform float fade; void main(){if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.){gl_FragColor=vec4(0.);return;} vec4 c=mix(texture2D(faceA,uv),texture2D(faceB,uv),fade); if(c.a<.02){gl_FragColor=vec4(0.);return;} gl_FragColor=c;}",
      ),
    );
    shaders.forEach((s) => gl.attachShader(program, s));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error("Portrait program unavailable");
  } catch {
    shaders.forEach((s) => gl.deleteShader(s));
    gl.deleteProgram(program);
    onFailure();
    return () => {};
  }
  gl.useProgram(program);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const restBuffer = gl.createBuffer(),
    dynamicBuffer = gl.createBuffer(),
    indexBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, restBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.rest, gl.STATIC_DRAW);
  const a = gl.getAttribLocation(program, "a");
  gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, dynamicBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.dynamic, gl.DYNAMIC_DRAW);
  const d = gl.getAttribLocation(program, "d");
  gl.enableVertexAttribArray(d);
  gl.vertexAttribPointer(d, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
  const uniform = Object.fromEntries(
    ["faceA", "faceB", "fade", "lean"].map((key) => [
      key,
      gl.getUniformLocation(program, key),
    ]),
  );
  gl.uniform1i(uniform.faceA, 0);
  gl.uniform1i(uniform.faceB, 1);
  let current = "rest",
    previous = "rest",
    desired = "rest",
    fadeStart = 0,
    ready = false,
    alpha = null;
  let pointer = [0.5, 0.5],
    awake = false,
    lastInput = performance.now(),
    nextBlink = 0,
    blinkStart = 0;
  let reaction = null,
    reactionUntil = 0,
    zone = null,
    zoneTime = 0,
    colorIndex = 0,
    scrollUntil = 0;
  let pressed = null,
    pulls = [],
    activity = null,
    activityName = null,
    activityIndex = 0,
    activityStart = 0,
    idleIndex = 0;
  let leanX = 0,
    leanY = 0,
    shake = 0,
    previousPointer = null;
  let nextIdle = 30000 + Math.random() * 15000;
  const acts = Object.keys(ACTIONS);

  function trimCache() {
    if (textures.size <= cap) return;
    for (const [name, entry] of [...textures].sort(
      (a, b) => a[1].used - b[1].used,
    )) {
      if (
        [current, previous, desired, "rest", "half", "closed"].includes(name) ||
        pinned.has(name)
      )
        continue;
      gl.deleteTexture(entry.texture);
      textures.delete(name);
      if (textures.size <= cap) break;
    }
  }
  function load(name) {
    if (disposed || contextLost || failed.has(name))
      return Promise.resolve(false);
    if (textures.has(name)) {
      textures.get(name).used = performance.now();
      return Promise.resolve(true);
    }
    if (inFlight.has(name)) return inFlight.get(name);
    const promise = new Promise((resolve) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        if (disposed || contextLost) {
          resolve(false);
          return;
        }
        const texture = gl.createTexture();
        gl.activeTexture(gl.TEXTURE5);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          img,
        );
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        textures.set(name, { texture, used: performance.now() });
        if (name === "rest") {
          try {
            const c = document.createElement("canvas");
            c.width = c.height = 128;
            const ctx = c.getContext("2d", { willReadFrequently: true });
            ctx.drawImage(img, 0, 0, 128, 128);
            alpha = ctx.getImageData(0, 0, 128, 128).data;
          } catch {
            alpha = null;
          }
        }
        trimCache();
        resolve(true);
      };
      img.onerror = () => {
        failed.add(name);
        resolve(false);
      };
      img.src = `${baseUrl}/${name}.webp`;
    }).finally(() => inFlight.delete(name));
    inFlight.set(name, promise);
    return promise;
  }
  function show(name, now) {
    desired = name;
    if (!textures.has(name)) {
      load(name);
      return;
    }
    if (name !== current) {
      previous = now - fadeStart < 35 ? previous : current;
      current = name;
      fadeStart = now;
    }
    textures.get(name).used = now;
  }
  const point = (e) => {
    const r = surface.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  };
  const solid = (u, v) =>
    u >= 0 &&
    v >= 0 &&
    u < 1 &&
    v < 1 &&
    (alpha
      ? alpha[(((v * 128) | 0) * 128 + ((u * 128) | 0)) * 4 + 3] > 96
      : !!zoneAt(u, v));
  let pendingAct = 0;
  function endActivity() {
    pendingAct++;
    pinned.clear();
    if (activityName === "tug") mesh.release();
    activity = null;
    activityName = null;
    if (fly) fly.style.opacity = "0";
    if (hand) hand.style.opacity = "0";
    trimCache();
  }
  function wake(now) {
    awake = true;
    lastInput = now;
    endActivity();
    nextIdle = 30000 + Math.random() * 15000;
  }
  function react(name, duration = 1000) {
    reaction = name;
    reactionUntil = performance.now() + duration;
    load(name);
  }
  function act(name) {
    endActivity();
    const sequence = ACTIONS[name];
    if (!sequence) return;
    const generation = pendingAct;
    sequence.forEach(([state]) => pinned.add(state));
    Promise.all(sequence.map(([state]) => load(state))).then((results) => {
      if (
        disposed ||
        contextLost ||
        generation !== pendingAct ||
        !results.every(Boolean)
      )
        return;
      activity = sequence;
      activityName = name;
      activityIndex = 0;
      activityStart = performance.now();
    });
  }
  function release(cancelled = false) {
    if (!pressed) return;
    const was = pressed,
      distance = mesh.pullDistance,
      now = performance.now();
    pressed = null;
    mesh.release();
    if (surface.hasPointerCapture?.(was.id))
      surface.releasePointerCapture(was.id);
    surface.classList.remove("is-grabbing");
    if (cancelled || was.scrolling) return;
    if (distance < 0.025 && now - was.time < 450) {
      if (was.zone === "wrap") {
        colorIndex = (colorIndex + 1) % COLORS.length;
        react(COLORS[colorIndex], 900);
      } else {
        const response = TAP[was.zone];
        if (ACTIONS[response]) act(response, now);
        else if (response) react(response);
      }
    } else {
      pulls = pulls.filter((t) => now - t < 14000);
      pulls.push(now);
      react(
        pulls.length >= 8
          ? "cry"
          : pulls.length >= 5
            ? "angry"
            : distance > 0.17
              ? "dizzy"
              : "scrunch",
        1300,
      );
    }
  }
  function onMove(e) {
    if (!visible || document.hidden) return;
    if (pressed && e.pointerId !== pressed.id) return;
    const now = performance.now(),
      p = point(e);
    pointer = p;
    if (previousPointer)
      shake = Math.min(
        2,
        shake +
          Math.hypot(
            e.clientX - previousPointer[0],
            e.clientY - previousPointer[1],
          ) *
            0.0007,
      );
    previousPointer = [e.clientX, e.clientY];
    wake(now);
    const nextZone = solid(...p) ? zoneAt(...p) : null;
    if (nextZone !== zone) {
      zone = nextZone;
      zoneTime = now;
    }
    if (pressed) {
      if (
        pressed.touch &&
        Math.abs(e.clientY - pressed.y) > Math.abs(e.clientX - pressed.x) + 7
      ) {
        pressed.scrolling = true;
        release(true);
        return;
      }
      mesh.pull(...p);
    }
  }
  listen(window, "pointermove", onMove, { passive: true });
  listen(surface, "pointerdown", (e) => {
    if (e.button !== 0 || !ready || pressed) return;
    const p = point(e);
    if (!solid(...p)) return;
    const now = performance.now();
    wake(now);
    reaction = null;
    mesh.hold(...p);
    pressed = {
      id: e.pointerId,
      time: now,
      zone: zoneAt(...p),
      x: e.clientX,
      y: e.clientY,
      touch: e.pointerType === "touch",
    };
    surface.setPointerCapture(e.pointerId);
    surface.classList.add("is-grabbing");
    if (e.pointerType !== "touch") e.preventDefault();
  });
  listen(window, "pointerup", (e) => {
    if (pressed && e.pointerId === pressed.id) release();
  });
  listen(window, "pointercancel", (e) => {
    if (pressed && e.pointerId === pressed.id) release(true);
  });
  listen(window, "blur", () => release(true));
  listen(surface, "pointerleave", () => {
    zone = null;
  });
  listen(surface, "keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      wake(performance.now());
      colorIndex = (colorIndex + 1) % COLORS.length;
      react(COLORS[colorIndex], 1000);
    }
    if (e.key === " ") {
      e.preventDefault();
      wake(performance.now());
      act("cheeky", performance.now());
    }
    if (e.key === "Escape") {
      release(true);
      endActivity();
      reaction = null;
      colorIndex = 0;
    }
  });
  listen(surface, "click", (e) => {
    if (e.detail === 0) {
      wake(performance.now());
      act("cheeky");
    }
  });
  document.querySelectorAll("[data-portrait-contact]").forEach((button) => {
    const enter = () => {
      wake(performance.now());
      react("hearts", 60000);
    };
    const leave = () => react("grin", 800);
    listen(button, "pointerenter", enter);
    listen(button, "pointerleave", leave);
    listen(button, "focus", enter);
    listen(button, "blur", leave);
  });
  listen(
    window,
    "scroll",
    () => {
      if (visible) {
        wake(performance.now());
        scrollUntil = performance.now() + 400;
      }
    },
    { passive: true },
  );
  function resize() {
    const r = canvas.getBoundingClientRect(),
      ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(1, Math.round(r.width * ratio));
    canvas.height = Math.max(1, Math.round(r.height * ratio));
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  cleanups.push(() => resizeObserver.disconnect());
  const observer = new IntersectionObserver(
    (entries) => {
      visible = entries[0].isIntersecting;
      if (!visible) release(true);
      schedule();
    },
    { rootMargin: "40px" },
  );
  observer.observe(surface);
  cleanups.push(() => observer.disconnect());
  listen(document, "visibilitychange", () => {
    if (document.hidden) release(true);
    schedule();
  });
  listen(canvas, "webglcontextlost", (e) => {
    e.preventDefault();
    contextLost = true;
    ready = false;
    endActivity();
    fallback.style.visibility = "visible";
    canvas.style.opacity = "0";
    cancelAnimationFrame(frameId);
    onFailure();
  });
  function schedule() {
    if (!disposed && ready && visible && !document.hidden && !frameId) {
      lastTime = 0;
      frameId = requestAnimationFrame(frame);
    }
  }
  function frame(now) {
    frameId = 0;
    if (disposed || !ready || !visible || document.hidden) return;
    const dt = lastTime ? Math.min(0.04, (now - lastTime) / 1000) : 1 / 60;
    lastTime = now;
    shake *= Math.exp(-dt * 5);
    if (!activity && now - lastInput > nextIdle) {
      act(acts[idleIndex++ % acts.length], now);
      lastInput = now;
    }
    if (activity && now - activityStart > activity[activityIndex][1]) {
      activityIndex++;
      activityStart = now;
      if (activityIndex === activity.length) endActivity();
      else if (["sneeze2", "gumpop"].includes(activity[activityIndex][0]))
        mesh.poke(0.5, 0.65, 0, -0.7, 0.18);
    }
    if (activityName === "fly" && fly) {
      const path = [
        [0.95, 0.15],
        [0.15, 0.25],
        [0.5, 0.6],
        [0.5, 0.6],
        [1.2, 0.1],
        [1.3, 0.1],
      ];
      const here = path[Math.min(activityIndex, path.length - 1)],
        before = path[Math.max(0, activityIndex - 1)],
        t = clamp((now - activityStart) / 500, 0, 1);
      fly.style.opacity = activityIndex < 5 ? "1" : "0";
      fly.style.left = `${(before[0] + (here[0] - before[0]) * t) * 100}%`;
      fly.style.top = `${(before[1] + (here[1] - before[1]) * t) * 100}%`;
    }
    if (activityName === "tug" && hand) {
      const t = clamp((now - activityStart) / 700, 0, 1);
      if (activityIndex === 2) {
        if (t < 0.05) mesh.hold(0.67, 0.65);
        mesh.pull(0.67 + 0.18 * t, 0.65 - 0.03 * t);
      } else mesh.release();
      hand.style.opacity = activityIndex < 4 ? "1" : "0";
      hand.style.left = `${(activityIndex === 2 ? 0.67 + 0.18 * t : 0.67) * 100}%`;
      hand.style.top = "65%";
    }
    let face = colorIndex
      ? COLORS[colorIndex]
      : !awake
        ? "closed"
        : gazeDirection(pointer[0] - 0.5, pointer[1] - 0.45);
    if (awake && !colorIndex) {
      if (blinkStart) {
        const phase = now - blinkStart;
        if (phase < 55) face = "half";
        else if (phase < 120) face = "closed";
        else if (phase < 180) face = "half";
        else blinkStart = 0;
      } else if (now > nextBlink) {
        blinkStart = now;
        nextBlink = now + 2200 + Math.random() * 3400;
      }
      if (now < scrollUntil && !blinkStart) face = "down";
    }
    if (activity) face = activity[activityIndex][0];
    else if (pressed)
      face =
        mesh.pullDistance > 0.21
          ? "scared"
          : mesh.pullDistance > 0.08
            ? "ouch"
            : "shock";
    else if (reaction && now < reactionUntil) face = reaction;
    else if (shake > 0.5) face = shake > 1.2 ? "sick" : "wind";
    else if (zone && now - zoneTime > 150 && HOVER[zone]) face = HOVER[zone];
    show(face, now);
    const targetX = awake ? clamp(pointer[0] - 0.5, -1, 1) * 0.009 : 0,
      targetY = awake ? clamp(pointer[1] - 0.5, -1, 1) * 0.006 : 0;
    leanX += (targetX - leanX) * (1 - Math.exp(-dt * 7));
    leanY += (targetY - leanY) * (1 - Math.exp(-dt * 7));
    accumulator += dt;
    let steps = 0;
    while (accumulator >= 1 / 240 && steps < 10) {
      mesh.step();
      accumulator -= 1 / 240;
      steps++;
    }
    if (steps === 10) accumulator = 0;
    gl.bindBuffer(gl.ARRAY_BUFFER, dynamicBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.frame());
    const from = textures.get(previous) || textures.get("rest"),
      to = textures.get(current) || textures.get("rest");
    if (from && to) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, from.texture);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, to.texture);
      gl.uniform1f(uniform.fade, clamp((now - fadeStart) / 70, 0, 1));
      gl.uniform2f(uniform.lean, leanX, leanY);
      gl.drawElements(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_SHORT, 0);
    }
    frameId = requestAnimationFrame(frame);
  }
  load("rest").then(async (success) => {
    if (!success || disposed || contextLost) {
      if (!disposed && !contextLost) onFailure();
      return;
    }
    await load("closed");
    if (disposed || contextLost) return;
    if (textures.has("closed")) current = previous = "closed";
    ready = true;
    fallback.style.visibility = "hidden";
    canvas.style.opacity = "1";
    onReady();
    resize();
    schedule();
    await load("half");
    for (const name of GAZE) {
      if (disposed) break;
      await load(name);
    }
  });
  return () => {
    disposed = true;
    ready = false;
    cancelAnimationFrame(frameId);
    cleanups.forEach((fn) => fn());
    mesh.release();
    for (const { texture } of textures.values()) gl.deleteTexture(texture);
    textures.clear();
    [restBuffer, dynamicBuffer, indexBuffer].forEach((buffer) =>
      gl.deleteBuffer(buffer),
    );
    shaders.forEach((s) => gl.deleteShader(s));
    gl.deleteProgram(program);
    fallback.style.visibility = "visible";
    canvas.style.opacity = "0";
  };
}
