import { createPortraitEngine } from "./engine";

// The browser owns real image decoding and GL drawing. This harness controls
// their completion so race conditions can be exercised without a GPU.
function fakeGl() {
  let serial = 0;
  let activeUnit = 100;
  const bound = new Map();
  const gl = {
    VERTEX_SHADER: 1,
    FRAGMENT_SHADER: 2,
    COMPILE_STATUS: 3,
    LINK_STATUS: 4,
    ARRAY_BUFFER: 5,
    ELEMENT_ARRAY_BUFFER: 6,
    STATIC_DRAW: 7,
    DYNAMIC_DRAW: 8,
    FLOAT: 9,
    TEXTURE_2D: 10,
    RGBA: 11,
    UNSIGNED_BYTE: 12,
    TEXTURE_WRAP_S: 13,
    TEXTURE_WRAP_T: 14,
    CLAMP_TO_EDGE: 15,
    TEXTURE_MIN_FILTER: 16,
    TEXTURE_MAG_FILTER: 17,
    LINEAR: 18,
    UNPACK_PREMULTIPLY_ALPHA_WEBGL: 19,
    COLOR_BUFFER_BIT: 20,
    TRIANGLES: 21,
    UNSIGNED_SHORT: 22,
    TEXTURE0: 100,
    TEXTURE1: 101,
    TEXTURE5: 105,
    createShader: jest.fn(() => ({ id: ++serial })),
    createProgram: jest.fn(() => ({ id: ++serial })),
    createBuffer: jest.fn(() => ({ id: ++serial })),
    createTexture: jest.fn(() => ({ id: ++serial })),
    getShaderParameter: jest.fn(() => true),
    getProgramParameter: jest.fn(() => true),
    getAttribLocation: jest.fn((_, name) => (name === "a" ? 0 : 1)),
    getUniformLocation: jest.fn((_, name) => name),
    activeTexture: jest.fn((unit) => {
      activeUnit = unit;
    }),
    bindTexture: jest.fn((_, texture) => {
      bound.set(activeUnit, texture);
    }),
    texImage2D: jest.fn((...args) => {
      const texture = bound.get(activeUnit);
      texture.state = args[5].src.split("/").pop().replace(".webp", "");
    }),
    drawElements: jest.fn(() => {
      gl.drawnState = bound.get(gl.TEXTURE1)?.state;
    }),
  };
  for (const method of [
    "shaderSource",
    "compileShader",
    "deleteShader",
    "attachShader",
    "linkProgram",
    "deleteProgram",
    "useProgram",
    "pixelStorei",
    "bindBuffer",
    "bufferData",
    "enableVertexAttribArray",
    "vertexAttribPointer",
    "uniform1i",
    "texParameteri",
    "deleteTexture",
    "viewport",
    "bufferSubData",
    "clear",
    "uniform1f",
    "uniform2f",
    "deleteBuffer",
  ]) {
    gl[method] = jest.fn();
  }
  return gl;
}

const flushPromises = async () => {
  for (let i = 0; i < 8; i++) await Promise.resolve();
};

describe("portrait lifecycle and input", () => {
  let restore, images, frames, gl, clock, surface, canvas, fallback;
  let onReady, onFailure, dispose;

  function replace(target, name, value) {
    const original = Object.getOwnPropertyDescriptor(target, name);
    Object.defineProperty(target, name, {
      configurable: true,
      writable: true,
      value,
    });
    restore.push(() => {
      if (original) Object.defineProperty(target, name, original);
      else delete target[name];
    });
  }

  beforeEach(() => {
    restore = [];
    images = [];
    frames = new Map();
    clock = 100;
    gl = fakeGl();
    let frameSerial = 0;
    replace(
      window,
      "matchMedia",
      jest.fn(() => ({ matches: false })),
    );
    replace(document, "hidden", false);
    replace(
      window,
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    replace(
      window,
      "IntersectionObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    replace(
      window,
      "requestAnimationFrame",
      jest.fn((callback) => {
        const id = ++frameSerial;
        frames.set(id, callback);
        return id;
      }),
    );
    replace(
      window,
      "cancelAnimationFrame",
      jest.fn((id) => frames.delete(id)),
    );
    replace(
      window,
      "Image",
      class {
        constructor() {
          images.push(this);
          this.completed = false;
        }
        finish() {
          this.completed = true;
          this.onload?.();
        }
      },
    );
    jest.spyOn(performance, "now").mockImplementation(() => clock);
    const alpha = new Uint8ClampedArray(128 * 128 * 4).fill(255);
    jest
      .spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockImplementation((kind) => {
        if (kind === "webgl") return gl;
        if (kind === "2d")
          return {
            drawImage: jest.fn(),
            getImageData: () => ({ data: alpha }),
          };
        return null;
      });

    surface = document.createElement("button");
    canvas = document.createElement("canvas");
    fallback = document.createElement("img");
    surface.append(fallback, canvas);
    document.body.appendChild(surface);
    const rect = {
      left: 0,
      top: 0,
      width: 640,
      height: 700,
      right: 640,
      bottom: 700,
    };
    surface.getBoundingClientRect = jest.fn(() => rect);
    canvas.getBoundingClientRect = jest.fn(() => rect);
    const captures = new Set();
    surface.setPointerCapture = jest.fn((id) => captures.add(id));
    surface.releasePointerCapture = jest.fn((id) => captures.delete(id));
    surface.hasPointerCapture = (id) => captures.has(id);
    fallback.style.visibility = "visible";
    canvas.style.opacity = "0";
    onReady = jest.fn();
    onFailure = jest.fn();
    dispose = createPortraitEngine({
      surface,
      canvas,
      fallback,
      baseUrl: "/portrait",
      onReady,
      onFailure,
    });
  });

  afterEach(() => {
    dispose?.();
    document.body.replaceChildren();
    jest.restoreAllMocks();
    restore.reverse().forEach((fn) => fn());
  });

  function imageFor(state) {
    const image = images.find(
      (item) => item.src === `/portrait/${state}.webp` && !item.completed,
    );
    expect(image).toBeDefined();
    return image;
  }

  async function ready() {
    imageFor("rest").finish();
    await flushPromises();
    imageFor("closed").finish();
    await flushPromises();
    expect(onReady).toHaveBeenCalledTimes(1);
  }

  async function finishAllImages() {
    // Sequential gaze warmup may enqueue another image after each resolution.
    for (let turn = 0; turn < 100; turn++) {
      images
        .filter((image) => !image.completed)
        .forEach((image) => image.finish());
      await flushPromises();
      if (images.every((image) => image.completed)) return;
    }
    throw new Error("Image loading did not settle");
  }

  function runFrame(time) {
    clock = time;
    const entry = frames.entries().next().value;
    expect(entry).toBeDefined();
    frames.delete(entry[0]);
    entry[1](time);
  }

  function pointer(target, type, id, options = {}) {
    const { pointerType = "mouse", ...mouse } = options;
    const event = new MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      button: 0,
      clientX: 320,
      clientY: 400,
      ...mouse,
    });
    Object.defineProperties(event, {
      pointerId: { value: id },
      pointerType: { value: pointerType },
    });
    target.dispatchEvent(event);
  }

  test.each(["rest", "closed"])(
    "context loss while %s is loading keeps the static fallback visible",
    async (state) => {
      if (state === "closed") {
        imageFor("rest").finish();
        await flushPromises();
      }
      const pending = imageFor(state);
      const uploadsBeforeLoss = gl.createTexture.mock.calls.length;
      canvas.dispatchEvent(new Event("webglcontextlost", { cancelable: true }));
      pending.finish();
      await flushPromises();

      expect(onFailure).toHaveBeenCalledTimes(1);
      expect(onReady).not.toHaveBeenCalled();
      expect(gl.createTexture).toHaveBeenCalledTimes(uploadsBeforeLoss);
      expect(fallback.style.visibility).toBe("visible");
      expect(canvas.style.opacity).toBe("0");
      expect(frames.size).toBe(0);
    },
  );

  test("another finger cannot replace or release an active portrait drag", async () => {
    await ready();
    pointer(surface, "pointerdown", 7, { pointerType: "touch" });
    pointer(surface, "pointerdown", 8, { pointerType: "touch" });
    pointer(window, "pointerup", 8);
    pointer(window, "pointercancel", 8);

    expect(surface.setPointerCapture).toHaveBeenCalledTimes(1);
    expect(surface.setPointerCapture).toHaveBeenCalledWith(7);
    expect(surface.releasePointerCapture).not.toHaveBeenCalled();
    expect(surface.classList.contains("is-grabbing")).toBe(true);

    pointer(window, "pointercancel", 7);
    expect(surface.releasePointerCapture).toHaveBeenCalledWith(7);
    expect(surface.classList.contains("is-grabbing")).toBe(false);
  });

  test("an expression clock starts after its images load, including assistive click activation", async () => {
    await ready();
    await finishAllImages();
    surface.dispatchEvent(
      new MouseEvent("click", { bubbles: true, detail: 0 }),
    );
    expect(imageFor("winkl")).toBeDefined();
    runFrame(1000);
    expect(gl.drawnState).toBe("rest");

    // Simulate a slow cold load; the first expression must still be displayed.
    clock = 5000;
    await finishAllImages();
    runFrame(5000);
    expect(gl.drawnState).toBe("winkl");
    runFrame(5301);
    expect(gl.drawnState).toBe("tongue");
  });

  test("new pointer input cancels an expression still waiting for image decoding", async () => {
    await ready();
    await finishAllImages();
    surface.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: " ",
        bubbles: true,
        cancelable: true,
      }),
    );
    expect(imageFor("winkl")).toBeDefined();
    clock = 101;
    pointer(window, "pointermove", 1, { clientX: 320, clientY: 364 });
    await finishAllImages();
    runFrame(200);
    expect(gl.drawnState).toBe("rest");
  });
});
