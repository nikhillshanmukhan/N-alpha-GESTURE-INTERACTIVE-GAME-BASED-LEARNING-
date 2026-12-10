import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

class FakeElement {
  constructor(id = "") {
    this.id = id;
    this.listeners = {};
    this.children = [];
    this.dataset = {};
    this.style = {};
    this.attributes = {};
    this.textContent = "";
    this.hidden = false;
    this.disabled = false;
    this.checked = false;
    this.className = "";
    this.value = "";
    this.srcObject = null;
    this.readyState = 0;
    this.currentTime = 0;
    this.stopped = false;
    const classes = new Set();
    this.classList = {
      add: (...items) => items.forEach((item) => classes.add(item)),
      remove: (...items) => items.forEach((item) => classes.delete(item)),
      contains: (item) => classes.has(item),
      toggle: (item, force) => {
        const shouldAdd = force === undefined ? !classes.has(item) : force;
        if (shouldAdd) classes.add(item); else classes.delete(item);
        return shouldAdd;
      }
    };
  }
  addEventListener(type, callback) {
    (this.listeners[type] ||= []).push(callback);
  }
  dispatch(type, event = {}) {
    return (this.listeners[type] || []).map((callback) => callback({
      target: this,
      preventDefault() {},
      ...event
    })).at(-1);
  }
  setAttribute(name, value) { this.attributes[name] = value; }
  append(...items) { this.children.push(...items); }
  replaceChildren(...items) { this.children = [...items]; }
  querySelectorAll(selector) { return selector === "button" ? this.children : []; }
  setPointerCapture() {}
  async play() {}
}

const elements = new Map();
const getElement = (id) => {
  if (!elements.has(id)) elements.set(id, new FakeElement(id));
  return elements.get(id);
};
const body = getElement("body");
const stoppedTracks = [];
const fakeStream = {
  getTracks: () => [{
    stop() { stoppedTracks.push(true); }
  }]
};
let cameraRequests = 0;

const document = {
  body,
  getElementById: getElement,
  createElement: (tag) => new FakeElement(tag),
  addEventListener() {},
  querySelectorAll(selector) {
    if (selector === ".number-tile") return getElement("tile-tray").children;
    if (selector === ".modal-backdrop.is-open") {
      return ["game-modal", "result-modal", "info-modal", "settings-modal"]
        .map(getElement).filter((node) => node.classList.contains("is-open"));
    }
    return [];
  }
};
const context = {
  document,
  window: { isSecureContext: true, scrollTo() {} },
  navigator: {
    mediaDevices: {
      async getUserMedia() {
        cameraRequests += 1;
        return fakeStream;
      }
    }
  },
  localStorage: {
    getItem() { return null; },
    setItem() {}
  },
  console: { log() {}, warn() {}, error() {} },
  setTimeout() { return 1; },
  clearTimeout() {},
  requestAnimationFrame() { return 1; },
  cancelAnimationFrame() {},
  performance: { now: () => 1 },
  Date,
  Math,
  JSON
};

getElement("camera-panel").hidden = true;
getElement("camera-placeholder").hidden = false;

const source = fs.readFileSync("app.js", "utf8");
vm.runInNewContext(source + "\nglobalThis.__gestureTest = { mapHandToGamePoint, getPinchRatio };", context, { filename: "app.js" });

const mapped = context.__gestureTest.mapHandToGamePoint({ x: 0.2, y: 0.25 }, { left: 100, top: 50, width: 400, height: 600 });
assert.equal(mapped.x, 420, "Mirrored hand X should map to the game area");
assert.equal(mapped.y, 200, "Hand Y should map to the game area");
const landmarks = Array.from({ length: 10 }, () => ({ x: 0, y: 0 }));
landmarks[0] = { x: 0, y: 0 };
landmarks[9] = { x: 0, y: 0.2 };
landmarks[8] = { x: 0.05, y: 0.05 };
landmarks[4] = { x: 0.06, y: 0.05 };
assert.ok(context.__gestureTest.getPinchRatio(landmarks) < 0.30, "Closed pinch should pass the palm-relative threshold");
landmarks[8] = { x: 0.30, y: 0.05 };
assert.ok(context.__gestureTest.getPinchRatio(landmarks) > 0.49, "Open fingers should release a pinch");
assert.equal(getElement("stat-stars").textContent, 0, "App should initialise progress from defaults");
assert.equal(getElement("stat-completed").textContent, 0, "App should initialise completed count");
assert.equal(typeof getElement("continue-button").listeners.click?.[0], "function", "Continue button should be wired");

// Exercise a full first-round answer, not just JavaScript parsing.
getElement("continue-button").dispatch("click");
assert.equal(getElement("game-modal").classList.contains("is-open"), true, "Continue should open the game");
assert.equal(getElement("tile-tray").children.length, 4, "Question should render four answer tiles");
const correctTile = getElement("tile-tray").children.find((tile) => tile.dataset.value === "1");
assert.ok(correctTile, "First safari round should include the correct answer");
correctTile.dispatch("click");
getElement("check-answer").dispatch("click");
assert.match(getElement("game-feedback").textContent, /Brilliant|right|Wonderful/i, "Correct answer should show feedback");
assert.equal(getElement("stat-stars").textContent, 1, "Correct answer should award a star");

// The home-page gesture action must request camera access immediately.
const cameraLaunch = getElement("gesture-home-button").dispatch("click");
assert.equal(typeof cameraLaunch?.then, "function", "Home camera action should return the camera startup promise");
await cameraLaunch;
assert.equal(cameraRequests, 1, "Camera permission should be requested");
assert.equal(getElement("camera-video").srcObject, fakeStream, "Camera preview should receive the stream");
assert.equal(getElement("camera-video").style.display, "block", "Camera preview should be visible");
assert.equal(getElement("camera-placeholder").hidden, true, "Camera placeholder should disappear after permission");
assert.match(getElement("camera-status").textContent, /camera is working/i, "Camera should remain usable if the optional tracking CDN is unavailable");

getElement("stop-camera").dispatch("click");
assert.equal(stoppedTracks.length, 1, "Stop should release the camera stream");

console.log("Runtime checks passed: app boot, game launch, answer selection, star award, camera permission, camera fallback, shutdown, mirrored cursor mapping and palm-relative pinch thresholds.");
