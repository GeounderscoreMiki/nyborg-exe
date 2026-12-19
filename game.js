import { PUZZLES, CORRUPTED_LOG, BRAILLE_TRANSMISSION } from "./puzzles.js";
import { EASTER_EGGS, EASTER_COMMANDS } from "./eastereggs.js";

const CONFIG = window.NYBORG_CONFIG;
if (!CONFIG) throw new Error("NYBORG_CONFIG was not loaded. Check the relative config.js path.");

const STORAGE_KEY = "nyborg-exe-system-lockdown-v1";
const LEVELS = [
  ["S"], ["A", "B"], ["C", "D"], ["E", "F"],
  ["G", "H", "I", "J"], ["K", "L"], ["M", "N"],
  ["O", "P"], ["X"]
];
const LEVEL_X = LEVELS.map((_, i) => 40 + i * 80);
const $ = (selector) => document.querySelector(selector);
const puzzleEl = $("#puzzle");
const navEl = $("#missionNav");
const noticeEl = $("#notice");
let notice = "";
let audioContext;
let booting = false;
let skipBootRequested = false;
let resetConfirmationPending = false;
let missionStarting = false;

function randomInt(max) {
  if (window.crypto?.getRandomValues) {
    const bytes = new Uint32Array(1);
    window.crypto.getRandomValues(bytes);
    return bytes[0] % max;
  }
  return Math.floor(Math.random() * max);
}

function shuffled(values) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function toggleMatrix(matrix, index) {
  const row = Math.floor(index / 4);
  const col = index % 4;
  for (const [dr, dc] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const r = row + dr;
    const c = col + dc;
    if (r >= 0 && r < 4 && c >= 0 && c < 4) {
      const position = r * 4 + c;
      matrix[position] = matrix[position] ? 0 : 1;
    }
  }
  return matrix;
}

function matrixIsSolvable(cells) {
  let target = cells.reduce((mask, cell, index) => mask | (cell << index), 0);
  const basis = new Map();
  for (let press = 0; press < 16; press++) {
    const row = Math.floor(press / 4);
    const col = press % 4;
    let effect = 0;
    for (const [dr, dc] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const r = row + dr;
      const c = col + dc;
      if (r >= 0 && r < 4 && c >= 0 && c < 4) effect |= 1 << (r * 4 + c);
    }
    for (let bit = 15; bit >= 0; bit--) {
      if ((effect & (1 << bit)) === 0) continue;
      if (basis.has(bit)) effect ^= basis.get(bit);
      else {
        basis.set(bit, effect);
        break;
      }
    }
  }
  for (let bit = 15; bit >= 0; bit--) {
    if ((target & (1 << bit)) === 0) continue;
    if (!basis.has(bit)) return false;
    target ^= basis.get(bit);
  }
  return target === 0;
}

function createMatrix(previous = "") {
  for (let attempt = 0; attempt < 100; attempt++) {
    const start = Array(16).fill(0);
    const presses = shuffled(Array.from({ length: 16 }, (_, i) => i)).slice(0, 6);
    for (const position of presses) toggleMatrix(start, position);
    const signature = start.join("");
    if (start.some(Boolean) && signature !== previous) {
      return { start, active: [...start], presses: 0 };
    }
  }
  throw new Error("Unable to generate a distinct solvable security matrix.");
}

function buildEdges() {
  const connections = [
    ["S", "A"], ["S", "B"],
    ["A", "C"], ["B", "D"],
    ["C", "E"], ["D", "F"],
    ["E", "G"], ["E", "H"], ["F", "I"], ["F", "J"],
    ["G", "K"], ["H", "K"], ["I", "L"], ["J", "L"],
    ["K", "M"], ["L", "N"],
    ["M", "O"], ["N", "P"],
    ["O", "X"], ["P", "X"]
  ];
  return connections.map(([from, to]) => ({ from, to, cost: 12 }));
}

function enumerateRoutes(edges) {
  const outgoing = new Map();
  for (const edge of edges) {
    if (!outgoing.has(edge.from)) outgoing.set(edge.from, []);
    outgoing.get(edge.from).push(edge.to);
  }
  const routes = [];
  const visit = (node, route) => {
    if (node === "X") {
      routes.push([...route]);
      return;
    }
    for (const next of outgoing.get(node) || []) visit(next, [...route, next]);
  };
  visit("S", ["S"]);
  return routes;
}

function generateNetwork(previousRoute = []) {
  const previousNetwork = Array.isArray(previousRoute) ? null : previousRoute;
  const previousSolution = Array.isArray(previousRoute) ? previousRoute : previousNetwork?.solution || [];
  const previousCosts = previousNetwork?.edges?.map((edge) => edge.cost).join(",") || "";
  const baseEdges = buildEdges();
  const routes = enumerateRoutes(baseEdges);
  const previous = previousSolution.join(",");
  let routeOptions = routes.filter((route) => route.join(",") !== previous);
  if (routeOptions.length === 0) routeOptions = routes;
  const solution = routeOptions[randomInt(routeOptions.length)];
  const routeCosts = shuffled([2, 2, 3, 3, 4, 4, 5, 7]);
  const edgeOn = (edge, route) => route.some((node, i) => node === edge.from && route[i + 1] === edge.to);

  const routeEnergy = (route, edges) =>
    route.slice(0, -1).reduce((sum, node, index) =>
      sum + edges.find((edge) => edge.from === node && edge.to === route[index + 1]).cost, 0
    );

  for (let attempt = 0; attempt < 200; attempt++) {
    let costIndex = 0;
    const edges = baseEdges.map((edge) => ({
      ...edge,
      cost: edgeOn(edge, solution) ? routeCosts[costIndex++] : 3 + randomInt(10)
    }));
    const affordable = enumerateRoutes(edges).filter((route) => routeEnergy(route, edges) <= 30);
    if (
      affordable.length === 1 &&
      affordable[0].join(",") === solution.join(",") &&
      edges.map((edge) => edge.cost).join(",") !== previousCosts
    ) {
      return { edges, solution, route: ["S"], energy: 30, lastRoute: previousSolution };
    }
  }

  const safeEdges = baseEdges.map((edge) => {
    const index = solution.findIndex((node, i) => node === edge.from && solution[i + 1] === edge.to);
    return { ...edge, cost: index >= 0 ? routeCosts[index] : 12 };
  });
  const verified = enumerateRoutes(safeEdges).filter((route) => routeEnergy(route, safeEdges) <= 30);
  if (
    verified.length !== 1 ||
    verified[0].join(",") !== solution.join(",") ||
    safeEdges.map((edge) => edge.cost).join(",") === previousCosts
  ) {
    throw new Error("Generated network failed uniqueness validation.");
  }
  return { edges: safeEdges, solution, route: ["S"], energy: 30, lastRoute: previousSolution };
}

function createMastermind(previousCode = "") {
  let code = "";
  do {
    code = shuffled("0123456789".split("")).slice(0, 6).join("");
  } while (code === previousCode);
  return { code, attempts: [], entry: Array(6).fill("") };
}

function freshState() {
  return {
    completed: [],
    current: 0,
    started: false,
    hints: [0, 0, 0, 0, 0],
    eggs: [],
    sound: true,
    noMotion: false,
    travelBugDiscovered: false,
    network: generateNetwork(),
    matrix: createMatrix(),
    mastermind: createMastermind()
  };
}

function loadState() {
  const initial = freshState();
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return initial;
    const parsed = JSON.parse(saved);
    if (!parsed || typeof parsed !== "object") return initial;
    const state = {
      ...initial,
      completed: Array.isArray(parsed.completed) ? parsed.completed.filter((n) => Number.isInteger(n) && n >= 0 && n < 5) : [],
      current: Number.isInteger(parsed.current) && parsed.current >= 0 && parsed.current < 5 ? parsed.current : 0,
      started: typeof parsed.started === "boolean" ? parsed.started : (Array.isArray(parsed.completed) && parsed.completed.length > 0),
      hints: Array.isArray(parsed.hints) && parsed.hints.length === 5
        ? parsed.hints.map((n) => Number.isInteger(n) ? Math.min(3, Math.max(0, n)) : 0)
        : initial.hints,
      eggs: Array.isArray(parsed.eggs)
        ? [...new Set(parsed.eggs.map((egg) => egg === "gps" ? "satellite" : egg).filter((egg) => EASTER_COMMANDS.includes(egg)))]
        : [],
      sound: typeof parsed.sound === "boolean" ? parsed.sound : true,
      noMotion: typeof parsed.noMotion === "boolean" ? parsed.noMotion : false,
      travelBugDiscovered: parsed.travelBugDiscovered === true
    };
    const savedNetworkValid = isValidNetwork(parsed.network);
    if (savedNetworkValid) state.network = parsed.network;
    if (isValidMatrix(parsed.matrix)) state.matrix = parsed.matrix;
    if (isValidMastermind(parsed.mastermind)) state.mastermind = parsed.mastermind;
    if (!state.completed.includes(state.current) && state.current > 0 && !state.completed.includes(state.current - 1)) state.current = 0;
    if ((Array.isArray(parsed.eggs) && parsed.eggs.includes("gps")) || (parsed.network && !savedNetworkValid)) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (error) {
        console.warn("Could not persist local progress migration.", error);
      }
    }
    return state;
  } catch (error) {
    console.warn("NYBORG.EXE local progress was missing or damaged; starting safely.", error);
    return initial;
  }
}

function isValidNetwork(value) {
  if (!value || !Array.isArray(value.edges) || !Array.isArray(value.solution) || !Array.isArray(value.route)) return false;
  const validNodes = new Set(LEVELS.flat());
  const expectedEdges = buildEdges();
  if (value.edges.length !== expectedEdges.length || value.solution.length !== 9 || value.solution[0] !== "S" || value.solution.at(-1) !== "X" || value.route[0] !== "S") return false;
  if (value.edges.some((edge) => !edge || !validNodes.has(edge.from) || !validNodes.has(edge.to) || !Number.isInteger(edge.cost) || edge.cost < 2 || edge.cost > 12)) return false;
  if (expectedEdges.some((expected) => value.edges.filter((edge) => edge.from === expected.from && edge.to === expected.to).length !== 1)) return false;
  const levelOf = new Map(LEVELS.flatMap((level, index) => level.map((node) => [node, index])));
  if (value.edges.some((edge) => levelOf.get(edge.to) !== levelOf.get(edge.from) + 1)) return false;
  if (value.edges.some((edge) => value.edges.filter((candidate) => candidate.from === edge.from).length > 2)) return false;
  const isConnected = (path) => path.every((node, index) => index === 0 || value.edges.some((edge) => edge.from === path[index - 1] && edge.to === node));
  if (!isConnected(value.solution) || !isConnected(value.route) || !value.solution.every((node) => validNodes.has(node)) || !value.route.every((node) => validNodes.has(node))) return false;
  const routes = enumerateRoutes(value.edges);
  if (routes.some((route) => route.length !== 9)) return false;
  if (new Set(routes.flat()).size !== validNodes.size) return false;
  const solutionCost = value.solution.slice(0, -1).reduce((sum, node, index) =>
    sum + value.edges.find((edge) => edge.from === node && edge.to === value.solution[index + 1]).cost, 0
  );
  if (solutionCost !== 30) return false;
  const spent = value.route.slice(1).reduce((sum, node, index) => sum + value.edges.find((edge) => edge.from === value.route[index] && edge.to === node).cost, 0);
  if (!Number.isInteger(value.energy) || value.energy < 0 || value.energy > 30 || value.energy !== 30 - spent) return false;
  const affordable = routes.filter((route) =>
    route.reduce((sum, node, index) => index === route.length - 1 ? sum : sum + value.edges.find((edge) => edge.from === node && edge.to === route[index + 1]).cost, 0) <= 30
  );
  return affordable.length === 1 && affordable[0].join(",") === value.solution.join(",");
}

function isValidMatrix(value) {
  return value && Array.isArray(value.start) && value.start.length === 16 &&
    Array.isArray(value.active) && value.active.length === 16 &&
    [...value.start, ...value.active].every((cell) => cell === 0 || cell === 1) &&
    matrixIsSolvable(value.start) && matrixIsSolvable(value.active) &&
    Number.isInteger(value.presses) && value.presses >= 0;
}

function isValidMastermind(value) {
  return value && typeof value.code === "string" && /^\d{6}$/.test(value.code) &&
    new Set(value.code).size === 6 && Array.isArray(value.attempts) &&
    value.attempts.every((attempt) => attempt && typeof attempt.guess === "string" && /^\d{6}$/.test(attempt.guess)) &&
    Array.isArray(value.entry) && value.entry.length === 6 &&
    value.entry.every((digit) => digit === "" || /^[0-9]$/.test(digit));
}

let state = loadState();
function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    $("#saveStatus").textContent = "PROGRESS SAVED LOCALLY";
  } catch (error) {
    console.error("Could not save NYBORG.EXE progress.", error);
    $("#saveStatus").textContent = "LOCAL SAVE FAILED — CHECK BROWSER STORAGE";
    $("#saveStatus").classList.add("error");
  }
}

function beep(frequency = 540, duration = 0.07) {
  if (!state.sound) return;
  try {
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === "suspended") audioContext.resume();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.frequency.value = frequency;
    oscillator.type = "square";
    gain.gain.setValueAtTime(0.035, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
  } catch (error) {
    console.warn("Audio is unavailable in this browser.", error);
  }
}

function setNotice(text, kind = "success") {
  notice = text;
  noticeEl.className = `notice ${kind}`;
  noticeEl.textContent = text;
}

function canOpen(index) {
  return index === 0 || state.completed.includes(index - 1);
}

function renderNav() {
  navEl.innerHTML = PUZZLES.map((puzzle, index) => {
    const done = state.completed.includes(index);
    const locked = !canOpen(index);
    const current = state.current === index;
    return `<button type="button" class="${done ? "done" : ""} ${locked || !state.started ? "locked" : ""}" data-task="${index}" ${locked || !state.started ? "disabled" : ""} ${current ? 'aria-current="step"' : ""}>
      <span class="nav-title">${String(index + 1).padStart(2, "0")} ${puzzle.title.split("— ")[1]}</span>
      <span class="nav-state">${done ? "ACCESS GRANTED" : locked ? "LOCKED" : current ? "IN PROGRESS" : "AVAILABLE"}</span>
    </button>`;
  }).join("");
  $("#missionStatus").textContent = `SECURITY LAYERS: ${state.completed.length}/5`;
}

function hintMarkup(index, dynamicThird = "") {
  const used = state.hints[index];
  let content = "";
  if (used > 0) {
    content += `<p><strong>HINT 1:</strong> ${PUZZLES[index].hints[0]}</p>`;
  }
  if (used > 1) {
    content += `<p><strong>HINT 2:</strong> ${PUZZLES[index].hints[1]}</p>`;
  }
  if (used > 2) {
    content += `<p><strong>HINT 3:</strong> ${dynamicThird || PUZZLES[index].hints[2]}</p>`;
  }
  const next = used < 3
    ? `<button type="button" class="hint-button" data-action="hint">REVEAL HINT ${used + 1}/3</button>`
    : `<span class="dim">ALL THREE HINTS REVEALED</span>`;
  return `<section class="hint-block" aria-label="Hints"><h3>HINTS · NO PENALTY</h3>${content}${next}</section>`;
}

function challengeHeader(index) {
  return `<div class="eyebrow">SECURITY LAYER ${String(index + 1).padStart(2, "0")} / 05</div>
    <h1>${PUZZLES[index].title}</h1><p>${PUZZLES[index].description}</p>`;
}

function actionMarkup(index) {
  return `<div class="challenge-actions"><button type="button" data-action="reset-task" data-task-index="${index}">RESET THIS TASK</button></div>`;
}

function renderPuzzle() {
  noticeEl.textContent = notice;
  noticeEl.className = `notice ${notice.startsWith("ERROR") ? "error" : "success"}`;
  if (!state.started) {
    renderHome();
    renderNav();
    return;
  }
  switch (state.current) {
    case 0: renderCorruptedFile(); break;
    case 1: renderTransmission(); break;
    case 2: renderNetwork(); break;
    case 3: renderMatrix(); break;
    case 4: renderMastermind(); break;
  }
  renderNav();
}

function renderHome() {
  const completed = state.completed.length;
  puzzleEl.innerHTML = `<div class="eyebrow">SYSTEM ONLINE · ${completed}/5 SECURITY LAYERS RECOVERED</div>
    <h1>${CONFIG.projectName} — ${CONFIG.subtitle}</h1>
    <p>Five security layers protect the recovered geocache data. There is no time limit and no limit on attempts.</p>
    <p class="success">Type <code>start</code> in the system terminal to begin or resume your mission.</p>
    <p class="dim">Use <code>help</code> to view system commands. The separate Secret Archive can be explored at any time.</p>`;
}

function renderCorruptedFile() {
  const solved = state.completed.includes(0);
  puzzleEl.innerHTML = `${challengeHeader(0)}
    <pre class="system-log">${CORRUPTED_LOG}</pre>
    <form class="answer-row" data-form="answer">
      <label class="sr-only" for="answerInput">Adgangskode</label>
      <input id="answerInput" type="text" autocomplete="off" spellcheck="false" placeholder="ENTER ACCESS CODE" aria-label="Access code">
      <button type="submit">AUTHENTICATE</button>
    </form>
    ${solved ? '<p class="success">ACCESS GRANTED</p>' : ""}
    ${actionMarkup(0)}${hintMarkup(0)}`;
}

function renderTransmission() {
  const solved = state.completed.includes(1);
  const cells = BRAILLE_TRANSMISSION.map((active) => {
    const visualOrder = [1, 4, 2, 5, 3, 6];
    const dots = visualOrder.map((position) =>
      `<span class="braille-dot ${active.includes(position) ? "active" : ""}" aria-hidden="true"></span>`
    ).join("");
    return `<div class="braille-cell" role="img" aria-label="Six-point Braille cell">${dots}</div>`;
  }).join("");
  puzzleEl.innerHTML = `${challengeHeader(1)}
    <p class="dim">TRANSMISSION: 7 CELLS · READ LEFT TO RIGHT<br>DOT POSITIONS: 1 4 / 2 5 / 3 6</p>
    <div class="braille-cells">${cells}</div>
    <form class="answer-row" data-form="answer">
      <label class="sr-only" for="answerInput">Afkodet transmission</label>
      <input id="answerInput" type="text" autocomplete="off" spellcheck="false" placeholder="DECODE TRANSMISSION" aria-label="Decoded transmission">
      <button type="submit">DECODE</button>
    </form>
    ${solved ? '<p class="success">TRANSMISSION DECRYPTED · ACCESS GRANTED</p>' : ""}
    ${actionMarkup(1)}${hintMarkup(1)}`;
}

function routeCost(from, to, network = state.network) {
  return network.edges.find((edge) => edge.from === from && edge.to === to)?.cost;
}

function networkShortestToCore() {
  const distance = { X: 0 };
  for (let level = LEVELS.length - 2; level >= 0; level--) {
    for (const node of LEVELS[level]) {
      const options = state.network.edges.filter((edge) => edge.from === node && distance[edge.to] !== undefined);
      if (options.length) distance[node] = Math.min(...options.map((edge) => edge.cost + distance[edge.to]));
    }
  }
  return distance;
}

function networkSvg() {
  const network = state.network;
  const current = network.route.at(-1);
  const selected = new Set(network.route.slice(0, -1).map((node, index) => `${node}>${network.route[index + 1]}`));
  const solutionEdges = new Set(network.solution.slice(0, -1).map((node, index) => `${node}>${network.solution[index + 1]}`));
  const hintEdges = state.hints[2] >= 3
    ? network.edges.filter((edge) => !solutionEdges.has(`${edge.from}>${edge.to}`)).sort((a, b) => b.cost - a.cost).slice(0, 5)
    : [];
  const hintSet = new Set(hintEdges.map((edge) => `${edge.from}>${edge.to}`));
  const outgoing = network.edges.filter((edge) => edge.from === current);
  const nodes = new Map();
  LEVELS.forEach((level, levelIndex) => level.forEach((name, index) => {
    const y = level.length === 4 ? [140, 286, 434, 580][index]
      : level.length === 2 ? [260, 460][index]
        : 360;
    nodes.set(name, { x: LEVEL_X[levelIndex], y });
  }));
  const labelBoxes = [];
  const pointInRect = (x, y, box, padding = 0) =>
    x >= box.x - padding && x <= box.x + box.width + padding &&
    y >= box.y - padding && y <= box.y + box.height + padding;
  const orientation = (ax, ay, bx, by, cx, cy) =>
    (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  const segmentsIntersect = (ax, ay, bx, by, cx, cy, dx, dy) => {
    const abC = orientation(ax, ay, bx, by, cx, cy);
    const abD = orientation(ax, ay, bx, by, dx, dy);
    const cdA = orientation(cx, cy, dx, dy, ax, ay);
    const cdB = orientation(cx, cy, dx, dy, bx, by);
    const epsilon = 0.001;
    const straddles = (first, second) =>
      (first <= epsilon && second >= -epsilon) ||
      (first >= -epsilon && second <= epsilon);
    if (straddles(abC, abD) && straddles(cdA, cdB)) return true;
    return false;
  };
  const segmentIntersectsRect = (ax, ay, bx, by, box, padding = 0) => {
    const x1 = box.x - padding;
    const y1 = box.y - padding;
    const x2 = box.x + box.width + padding;
    const y2 = box.y + box.height + padding;
    if (pointInRect(ax, ay, box, padding) || pointInRect(bx, by, box, padding)) return true;
    return segmentsIntersect(ax, ay, bx, by, x1, y1, x2, y1) ||
      segmentsIntersect(ax, ay, bx, by, x2, y1, x2, y2) ||
      segmentsIntersect(ax, ay, bx, by, x2, y2, x1, y2) ||
      segmentsIntersect(ax, ay, bx, by, x1, y2, x1, y1);
  };
  const labelOverlaps = (box, ownEdge) => {
    if (labelBoxes.some((placed) =>
      box.x < placed.x + placed.width + 5 &&
      box.x + box.width > placed.x - 5 &&
      box.y < placed.y + placed.height + 5 &&
      box.y + box.height > placed.y - 5
    )) return true;
    if ([...nodes.values()].some((node) =>
      box.x < node.x + 30 &&
      box.x + box.width > node.x - 30 &&
      box.y < node.y + 30 &&
      box.y + box.height > node.y - 30
    )) return true;
    return network.edges.some((edge) => {
      if (`${edge.from}>${edge.to}` === ownEdge) return false;
      const from = nodes.get(edge.from);
      const to = nodes.get(edge.to);
      return segmentIntersectsRect(
        from.x + 24, from.y, to.x - 24, to.y, box, 4
      );
    });
  };
  const edges = network.edges.map((edge) => {
    const from = nodes.get(edge.from);
    const to = nodes.get(edge.to);
    const key = `${edge.from}>${edge.to}`;
    const enabled = outgoing.some((candidate) => candidate.to === edge.to);
    const midX = (from.x + to.x) / 2;
    const midY = (from.y + to.y) / 2;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const distance = Math.hypot(dx, dy) || 1;
    const normalX = -dy / distance;
    const normalY = dx / distance;
    let labelX = midX;
    let labelY = midY;
    const tangentX = dx / distance;
    const tangentY = dy / distance;
    const candidates = [];
    for (const along of [-96, -72, -48, -24, 0, 24, 48, 72, 96]) {
      for (const across of [-96, -72, -48, -24, 0, 24, 48, 72, 96]) {
        candidates.push([
          midX + tangentX * along + normalX * across,
          midY + tangentY * along + normalY * across
        ]);
      }
    }
    const makeBox = (candidateX, candidateY) => ({
      x: candidateX - 23,
      y: candidateY - 18,
      width: 46,
      height: 36
    });
    let selectedCandidate = null;
    let selectedBox = null;
    for (const [candidateX, candidateY] of candidates) {
      const box = makeBox(candidateX, candidateY);
      if (box.x < 0 || box.y < 0 || box.x + box.width > 720 || box.y + box.height > 720) continue;
      if (!labelOverlaps(box, key)) {
        selectedCandidate = [candidateX, candidateY];
        selectedBox = box;
        break;
      }
    }
    if (!selectedCandidate) {
      const fallbackBox = makeBox(midX, midY);
      selectedCandidate = [midX, midY];
      selectedBox = fallbackBox;
    }
    labelX = selectedCandidate[0];
    labelY = selectedCandidate[1];
    labelBoxes.push(selectedBox);
    return `<g aria-hidden="true">
      <line class="network-edge ${selected.has(key) ? "selected" : ""} ${hintSet.has(key) ? "hint-edge" : ""}" x1="${from.x + 24}" y1="${from.y}" x2="${to.x - 24}" y2="${to.y}"></line>
      <rect class="edge-label-bg" x="${labelX - 23}" y="${labelY - 18}" width="46" height="36" rx="3"></rect>
      <text class="edge-label" x="${labelX}" y="${labelY}" dominant-baseline="central" text-anchor="middle">${edge.cost}</text>
    </g>`;
  }).join("");
  const serverNodes = LEVELS.flatMap((level) => level.map((name) => {
    const { x, y } = nodes.get(name);
    const enabled = outgoing.some((edge) => edge.to === name);
    const visited = network.route.includes(name);
    const currentClass = name === current ? "current" : "";
    const nodeName = name === "S" ? "START" : name === "X" ? "CORE" : "";
    const accessibleName = nodeName || `Security server ${LEVELS.flat().indexOf(name) + 1}`;
    return `<g class="server ${currentClass} ${visited ? "visited" : ""}" data-node="${name}" role="button" aria-label="${accessibleName}${enabled ? ", available connection" : ""}" aria-disabled="${!enabled}" tabindex="${enabled ? "0" : "-1"}">
      ${currentClass ? `<circle class="current-ring" cx="${x}" cy="${y}" r="32"></circle>` : ""}
      <circle class="server-hit-area" cx="${x}" cy="${y}" r="50"></circle>
      <circle class="server-node" cx="${x}" cy="${y}" r="24"></circle>
      ${nodeName ? `<text class="server-label" x="${x}" y="${y + 53}" text-anchor="middle">${nodeName}</text>` : ""}
    </g>`;
  })).join("");
  return `<svg class="network-svg" viewBox="0 0 720 720" role="group" aria-label="Network map with 18 servers">${edges}${serverNodes}</svg>`;
}

function renderNetwork() {
  const network = state.network;
  const current = network.route.at(-1);
  const solved = state.completed.includes(2);
  let distanceMarkup = "";
  if (state.hints[2] > 1) {
    const distance = networkShortestToCore();
    distanceMarkup = `<span class="dim"><br>LOWEST REMAINING ENERGY TO CORE:<br>${Object.entries(distance).map(([node, cost]) => `${node}: ${cost}`).join(" · ")}</span>`;
  }
  const dynamicHint = `Fem forkerte forbindelser er markeret med røde, stiplede linjer.${distanceMarkup}`;
  puzzleEl.innerHTML = `${challengeHeader(2)}
    <div class="network-stats"><span>CURRENT SERVER: ${current === "S" ? "START" : current === "X" ? "CORE" : "ACTIVE"}</span><span>ENERGY REMAINING: ${network.energy}/30</span><span>SERVERS: 18</span></div>
    <div class="network-wrap">${networkSvg()}</div>
    ${solved ? '<p class="success">CORE REACHED · SYSTEM ACCESS GRANTED</p>' : ""}
    ${actionMarkup(2)}${hintMarkup(2, dynamicHint)}`;
}

function renderMatrix() {
  const active = state.matrix.active;
  const count = active.filter(Boolean).length;
  const solved = state.completed.includes(3);
  const cells = active.map((isActive, index) =>
    `<button type="button" class="module ${isActive ? "active" : "inactive"}" data-cell="${index}" aria-label="Security module ${index + 1}, ${isActive ? "active, locked" : "inactive, unlocked"}">${isActive ? "🔒" : "🔓"}</button>`
  ).join("");
  puzzleEl.innerHTML = `${challengeHeader(3)}
    <div class="network-stats"><span>ACTIVE MODULES: ${count}/16</span><span>BUTTON PRESSES: ${state.matrix.presses}</span></div>
    <div class="matrix" role="group" aria-label="4 by 4 security matrix">${cells}</div>
    ${solved ? '<p class="success">ALL MODULES DISABLED · SECURITY OVERRIDE ACCEPTED</p>' : ""}
    ${actionMarkup(3)}${hintMarkup(3)}`;
}

function indicatorMarkup(guess, code) {
  let green = 0;
  let yellow = 0;
  for (let index = 0; index < 6; index++) {
    if (guess[index] === code[index]) green++;
    else if (code.includes(guess[index])) yellow++;
  }
  const colors = [...Array(green).fill("green"), ...Array(yellow).fill("yellow"), ...Array(6 - green - yellow).fill("dark")];
  return `<span class="indicators" aria-label="${green} green, ${yellow} yellow">${colors.map((color) => `<span class="indicator ${color}" aria-hidden="true"></span>`).join("")}</span>`;
}

function renderMastermind() {
  const game = state.mastermind;
  const solved = state.completed.includes(4);
  const inputs = game.entry.map((digit, index) =>
    `<input class="master-digit" data-digit="${index}" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="1" value="${digit}" aria-label="Digit ${index + 1} of 6">`
  ).join("");
  const history = game.attempts.length
    ? game.attempts.map((attempt) => `<div class="attempt"><span>${attempt.guess.split("").join(" ")}</span>${indicatorMarkup(attempt.guess, game.code)}</div>`).join("")
    : '<p class="dim">NO ATTEMPTS YET</p>';
  const revealed = game.code.split("").map((digit, index) => index === 1 || index === 4 ? digit : "_").join(" ");
  const dynamicHint = `Systemet har genskabt en del af adgangskoden: <span class="hint-code">${revealed}</span>`;
  const keys = `${"1234567890".split("").map((digit) => `<button type="button" data-key="${digit}" aria-label="Enter ${digit}">${digit}</button>`).join("")}
    <button type="button" data-key="clear">CLEAR</button><button type="button" data-key="del">DEL</button>
    <button type="button" class="execute-key" data-action="guess">EXECUTE OVERRIDE</button>`;
  puzzleEl.innerHTML = `${challengeHeader(4)}
    <p class="dim">SIX UNIQUE DIGITS · 0–9 · NO REPEATS</p>
    <div class="master-inputs" role="group" aria-label="Six-digit code">${inputs}</div>
    <div class="keypad" aria-label="Numeric keypad">${keys}</div>
    <p>ATTEMPTS: ${game.attempts.length}</p>
    <h3>ATTEMPT HISTORY</h3><div class="attempt-list">${history}</div>
    ${solved ? '<p class="success">MASTER OVERRIDE ACCEPTED</p>' : ""}
    ${actionMarkup(4)}${hintMarkup(4, dynamicHint)}`;
}

function renderFinalReward() {
  const finalPanel = $("#mainReward");
  finalPanel.hidden = false;
  finalPanel.innerHTML = `<h2>SYSTEM UNLOCKED</h2><p class="success">ALL SECURITY LAYERS DEACTIVATED<br>GPS MODULE AVAILABLE<br>RETURN TO TERMINAL</p>`;
}

function markComplete(index, message) {
  if (!state.completed.includes(index)) state.completed.push(index);
  if (index < 4) state.current = index + 1;
  notice = message;
  saveState();
  beep(880, 0.12);
  render();
}

function render() {
  document.body.classList.toggle("no-motion", state.noMotion);
  document.title = `${CONFIG.projectName} – ${CONFIG.subtitle}`;
  $("#brand").textContent = CONFIG.projectName;
  $("#subbrand").textContent = `${CONFIG.subtitle} · ${CONFIG.developer} INDUSTRIES © 1986`;
  $("#credit").textContent = `Created by ${CONFIG.developer} 🇬🇱`;
  $("#soundToggle").textContent = `SND:${state.sound ? "ON" : "OFF"}`;
  $("#soundToggle").setAttribute("aria-pressed", String(state.sound));
  $("#motionToggle").textContent = `FX:${state.noMotion ? "OFF" : "ON"}`;
  $("#motionToggle").setAttribute("aria-pressed", String(!state.noMotion));
  renderPuzzle();
  if (state.completed.length === PUZZLES.length) renderFinalReward();
  else $("#mainReward").hidden = true;
  renderEggs();
}

function hintText(index, hintIndex) {
  if (index === 2 && hintIndex === 1) {
    const distance = networkShortestToCore();
    return `${PUZZLES[index].hints[hintIndex]} ${Object.entries(distance).map(([node, cost]) => `${node}: ${cost}`).join(" · ")}`;
  }
  if (index === 2 && hintIndex === 2) {
    return "Fem forbindelser, der ikke indgår i løsningsruten, er markeret med røde, stiplede linjer.";
  }
  if (index === 4 && hintIndex === 2) {
    const code = state.mastermind.code;
    return `Systemet har genskabt en del af adgangskoden: ${code[1]} _ _ ${code[4]}`;
  }
  return PUZZLES[index].hints[hintIndex];
}

function revealHint() {
  const index = state.current;
  const used = state.hints[index];
  if (used >= 3) return `ALL THREE HINTS ALREADY REVEALED FOR LAYER ${index + 1}.`;
  state.hints[index] += 1;
  saveState();
  beep(460, 0.05);
  render();
  return `HINT ${used + 1}/3: ${hintText(index, used)}`;
}

function checkAnswer(value) {
  const answer = value.trim().toUpperCase();
  if (state.current === 0 && answer === "ACCESS") {
    state.started = true;
    markComplete(0, "ACCESS GRANTED");
    return true;
  } else if (state.current === 1 && answer === "DECRYPT") {
    state.started = true;
    markComplete(1, "TRANSMISSION DECRYPTED");
    return true;
  } else {
    setNotice("ERROR: ACCESS DENIED — TRY AGAIN", "error");
    beep(170, 0.1);
    return false;
  }
}

function selectNetworkNode(name) {
  const network = state.network;
  const from = network.route.at(-1);
  const edge = network.edges.find((item) => item.from === from && item.to === name);
  if (!edge) return;
  if (edge.cost > network.energy) {
    setNotice("ERROR: INSUFFICIENT ENERGY — GENERATE A NEW NETWORK", "error");
    render();
    return;
  }
  network.energy -= edge.cost;
  network.route.push(name);
  saveState();
  beep(620, 0.06);
  if (name === "X") {
    if (network.energy === 0) markComplete(2, "CORE REACHED WITH EXACTLY ZERO ENERGY");
    else {
      setNotice(`ERROR: CORE REACHED WITH ${network.energy} ENERGY REMAINING — RESET THIS TASK`, "error");
      render();
    }
    return;
  }
  render();
}

function pressModule(index) {
  toggleMatrix(state.matrix.active, index);
  state.matrix.presses += 1;
  saveState();
  beep(450 + (index % 4) * 35, 0.04);
  if (state.matrix.active.every((cell) => cell === 0)) markComplete(3, "ALL SECURITY MODULES DISABLED");
  else render();
}

function submitGuess() {
  const game = state.mastermind;
  const guess = game.entry.join("");
  if (guess.length !== 6 || !/^\d{6}$/.test(guess)) {
    setNotice("ERROR: ENTER ALL SIX DIGITS", "error");
    return;
  }
  game.attempts.push({ guess });
  game.entry = Array(6).fill("");
  saveState();
  if (guess === game.code) {
    markComplete(4, "MASTER OVERRIDE ACCEPTED");
  } else {
    setNotice("CODE REJECTED — FEEDBACK RECORDED", "error");
    beep(250, 0.08);
    render();
  }
}

function updateDigit(index, value) {
  const digit = value.replace(/\D/g, "").slice(-1);
  state.mastermind.entry[index] = digit;
  saveState();
  const next = $("#puzzle").querySelector(`[data-digit="${index + 1}"]`);
  if (digit && next) next.focus();
}

function setKeypadDigit(key) {
  const entry = state.mastermind.entry;
  if (key === "clear") {
    state.mastermind.entry = Array(6).fill("");
  } else if (key === "del") {
    let index = -1;
    for (let cursor = entry.length - 1; cursor >= 0; cursor--) {
      if (entry[cursor] !== "") { index = cursor; break; }
    }
    if (index < 0) index = 5;
    state.mastermind.entry[index] = "";
  } else {
    const index = entry.findIndex((digit) => digit === "");
    if (index >= 0) entry[index] = key;
  }
  saveState();
  render();
  const firstEmpty = state.mastermind.entry.findIndex((digit) => digit === "");
  const focusIndex = firstEmpty < 0 ? 5 : firstEmpty;
  $(`[data-digit="${focusIndex}"]`)?.focus();
}

function resetTask(index) {
  state.hints[index] = 0;
  if (index === 2) state.network = generateNetwork(state.network);
  if (index === 3) state.matrix = createMatrix(state.matrix.start.join(""));
  if (index === 4) state.mastermind = createMastermind(state.mastermind.code);
  if (index < 2) setNotice("TASK RESET — COMPLETED SECURITY LAYERS REMAIN UNCHANGED");
  else setNotice("NEW CHALLENGE GENERATED — OTHER PROGRESS REMAINS UNCHANGED");
  saveState();
  render();
}

function renderEggs() {
  const found = new Set(state.eggs);
  $("#eggCount").textContent = `EASTER EGGS DISCOVERED: ${found.size}/15`;
  $("#eggStatus").textContent = `EASTER EGGS: ${found.size}/15`;
  $("#eggProgress").style.width = `${(found.size / 15) * 100}%`;
  $(".progress-track").setAttribute("aria-valuenow", String(found.size));
  $("#eggIcons").innerHTML = EASTER_COMMANDS.map((command) =>
    `<span class="egg-icon ${found.has(command) ? "found" : ""}" aria-label="${found.has(command) ? "Easter egg found" : "Undiscovered easter egg"}">${found.has(command) ? "✦" : "▣"}</span>`
  ).join("");
  const unlocked = found.size === 15;
  $("#rewardStatus").textContent = unlocked ? "TRAVEL BUG REWARD: UNLOCKED" : "TRAVEL BUG REWARD: LOCKED";
  const panel = $("#rewardPanel");
  panel.hidden = !unlocked;
  if (unlocked) {
    panel.innerHTML = `<strong class="success">SECRET HUNTER<br>ALL EASTER EGGS DISCOVERED<br>TRAVEL BUG REWARD UNLOCKED</strong>
      <p class="reward-code" id="bugCode"></p>
      <div class="reward-actions">
        <button type="button" data-action="copy-bug">COPY TRACKING CODE</button>
        <a href="${CONFIG.trackablesUrl}" target="_blank" rel="noopener noreferrer">OPEN GEOCACHING TRACKABLES</a>
        <button type="button" data-action="bug-discovered">${state.travelBugDiscovered ? "TRAVEL BUG MARKED DISCOVERED" : "MARK TRAVEL BUG DISCOVERED"}</button>
      </div>`;
    $("#bugCode").textContent = CONFIG.travelBugCode;
    $("[data-action='bug-discovered']").disabled = state.travelBugDiscovered;
  }
}

function appendTerminalLine(text, tone = "") {
  const line = document.createElement("div");
  line.className = `line${tone ? ` terminal-${tone}` : ""}`;
  line.textContent = text;
  $("#commandOutput").append(line);
  $("#commandOutput").scrollTop = $("#commandOutput").scrollHeight;
  return line;
}

function appendTerminalHtml(html, className = "") {
  const line = document.createElement("div");
  line.className = `effect ${className}`.trim();
  line.innerHTML = html;
  $("#commandOutput").append(line);
  $("#commandOutput").scrollTop = $("#commandOutput").scrollHeight;
}

function helpText() {
  return [
    "AVAILABLE SYSTEM COMMANDS:",
    "  HELP          Show this command list",
    "  START         Start or resume the mission",
    "  STATUS        Show security and archive progress",
    "  MISSION <1-5> Open an unlocked security layer",
    "  NEXT / BACK   Navigate between unlocked layers",
    "  HINT          Reveal the next hint for the current layer",
    "  UNLOCK <code> Submit an answer to the current layer",
    "  GPS           Recover coordinates after all five layers",
    "  CLEAR / CLS   Clear terminal history only",
    "  RESET         Reset all local progress after confirmation",
    "  SOUND         Toggle terminal sound",
    "  ABOUT         Show system information",
    "  REBOOT        Replay startup without losing progress",
    "  EXIT          Return to the main terminal"
  ];
}

function missionStatusText() {
  const currentName = PUZZLES[state.current].title.split("— ")[1];
  return [
    `SECURITY LAYERS: ${state.completed.length}/5`,
    `EASTER EGGS: ${state.eggs.length}/15`,
    `CURRENT LAYER: ${String(state.current + 1).padStart(2, "0")} — ${currentName}`,
    `MISSION: ${state.completed.length === 5 ? "COMPLETE" : state.started ? "IN PROGRESS" : "READY"}`
  ];
}

function navigateToTask(index) {
  if (!Number.isInteger(index) || index < 0 || index >= PUZZLES.length) {
    appendTerminalLine("USAGE: MISSION <1-5>", "warning");
    return false;
  }
  if (!canOpen(index)) {
    appendTerminalLine(`SECURITY LAYER ${index + 1} IS LOCKED. COMPLETE THE PREVIOUS LAYER FIRST.`, "error");
    return false;
  }
  state.current = index;
  state.started = true;
  notice = "";
  saveState();
  render();
  appendTerminalLine(`OPENING SECURITY LAYER ${String(index + 1).padStart(2, "0")}.`, "success");
  return true;
}

function submitTerminalGuess(value) {
  const guess = value.trim();
  if (!/^\d{6}$/.test(guess)) {
    appendTerminalLine("USAGE: ENTER A SIX-DIGIT GUESS.", "warning");
    return;
  }
  state.mastermind.entry = guess.split("");
  saveState();
  const solved = guess === state.mastermind.code;
  submitGuess();
  appendTerminalLine(solved ? "MASTER OVERRIDE ACCEPTED." : "GUESS RECORDED. CHECK THE INDICATORS.", solved ? "success" : "warning");
}

let gpsSequenceRunning = false;
async function runGpsCommand() {
  if (state.completed.length !== PUZZLES.length) {
    appendTerminalLine("[ERROR] ACCESS DENIED", "error");
    appendTerminalLine("Security layers still active.", "error");
    appendTerminalLine("GPS coordinates encrypted.", "warning");
    appendTerminalLine("Complete all five security challenges.", "warning");
    return;
  }
  if (gpsSequenceRunning) {
    appendTerminalLine("GPS CONNECTION ALREADY IN PROGRESS.", "warning");
    return;
  }

  gpsSequenceRunning = true;
  const sequence = [
    ["[OK] ACCESS GRANTED", "success"],
    ["Connecting to satellites...", ""],
    ["Establishing GPS connection...", ""],
    ["Decrypting coordinates...", ""],
    ["[OK] LOCATION RECOVERED", "success"]
  ];
  const reducedMotion = state.noMotion || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  for (const [line, tone] of sequence) {
    appendTerminalLine(line, tone);
    if (!reducedMotion) await sleep(350);
  }

  appendTerminalLine(`${CONFIG.finalNorth} · ${CONFIG.finalEast}`, "success");
  const copyButton = document.createElement("button");
  copyButton.type = "button";
  copyButton.dataset.action = "copy-coordinates";
  copyButton.className = "copy-button";
  copyButton.textContent = "COPY COORDINATES";
  $("#commandOutput").append(copyButton);
  appendTerminalLine("MISSION COMPLETE", "success");
  appendTerminalLine("HAPPY CACHING!", "success");
  appendTerminalLine(`/${CONFIG.developer}`, "success");
  $("#commandOutput").scrollTop = $("#commandOutput").scrollHeight;
  gpsSequenceRunning = false;
}

function executeCommand(command) {
  const trimmed = command.trim();
  if (!trimmed || booting || missionStarting) return;
  const normalized = trimmed.toLowerCase();
  const output = $("#commandOutput");
  appendTerminalLine(`root@nyborg:~$ ${trimmed}`, "command");
  beep(540, 0.035);

  if (resetConfirmationPending) {
    if (normalized === "yes") {
      resetConfirmationPending = false;
      fullReset();
    } else if (normalized === "no") {
      resetConfirmationPending = false;
      appendTerminalLine("FULL SYSTEM RESET CANCELLED. ALL PROGRESS IS INTACT.", "success");
    } else {
      appendTerminalLine("TYPE YES TO CONFIRM THE FULL SYSTEM RESET OR NO TO CANCEL.", "warning");
    }
    return;
  }

  const egg = Object.hasOwn(EASTER_EGGS, normalized) ? EASTER_EGGS[normalized] : null;
  if (egg) {
    const result = egg(CONFIG.developer);
    appendTerminalHtml(result.html, result.className);
    if (!state.eggs.includes(normalized)) {
      state.eggs.push(normalized);
      saveState();
      renderEggs();
      appendTerminalLine("[+] SECRET DISCOVERED", "success");
      appendTerminalLine(`EASTER EGGS: ${state.eggs.length}/15`, "success");
      beep(760, 0.1);
    } else {
      appendTerminalLine(`SECRET ALREADY RECORDED · EASTER EGGS: ${state.eggs.length}/15`, "dim");
      beep(520, 0.06);
    }
    return;
  }

  const [word, ...rest] = normalized.split(/\s+/);
  const argument = rest.join(" ");
  switch (word) {
    case "help":
      helpText().forEach((line) => appendTerminalLine(line));
      break;
    case "start":
      startMission();
      break;
    case "status":
      missionStatusText().forEach((line) => appendTerminalLine(line, "success"));
      break;
    case "gps":
      runGpsCommand();
      break;
    case "mission":
    case "open":
    case "goto":
      navigateToTask(Number(argument) - 1);
      break;
    case "next":
      navigateToTask(state.current + 1);
      break;
    case "back":
      navigateToTask(state.current - 1);
      break;
    case "hint":
      if (!state.started) {
        state.started = true;
        render();
      }
      state.started = true;
      saveState();
      appendTerminalLine(revealHint(), "warning");
      break;
    case "unlock":
      if (!argument) appendTerminalLine("USAGE: UNLOCK <ANSWER>", "warning");
      else if (state.current < 2) {
        const accepted = checkAnswer(argument);
        appendTerminalLine(accepted ? "ACCESS GRANTED." : "ACCESS DENIED — TRY AGAIN.", accepted ? "success" : "error");
      } else if (state.current === 4) {
        submitTerminalGuess(argument);
      } else {
        appendTerminalLine("THIS SECURITY LAYER USES ITS ON-SCREEN INTERFACE.", "warning");
      }
      break;
    case "clear":
    case "cls":
      output.replaceChildren();
      appendTerminalLine("TERMINAL HISTORY CLEARED. PLAYER PROGRESS IS UNCHANGED.", "dim");
      break;
    case "reset":
      requestFullReset();
      break;
    case "sound":
      state.sound = !state.sound;
      saveState();
      render();
      appendTerminalLine(`SOUND ${state.sound ? "ENABLED" : "DISABLED"}.`, "success");
      if (state.sound) beep(640, 0.08);
      break;
    case "about":
      appendTerminalLine(`${CONFIG.projectName} — ${CONFIG.subtitle}`);
      appendTerminalLine(`SYSTEM DEVELOPER: ${CONFIG.developer}`);
      appendTerminalLine("TWO INDEPENDENT MISSIONS · LOCAL PROGRESS STORAGE");
      break;
    case "reboot":
      state.started = false;
      saveState();
      render();
      runBootSequence();
      break;
    case "exit":
      state.started = false;
      saveState();
      render();
      appendTerminalLine("RETURNED TO MAIN TERMINAL. TYPE START TO RESUME.", "success");
      break;
    default:
      if ((state.current === 0 || state.current === 1) && !normalized.includes(" ")) {
        const accepted = checkAnswer(trimmed);
        appendTerminalLine(accepted ? "ACCESS GRANTED." : "ACCESS DENIED — TRY AGAIN.", accepted ? "success" : "error");
      } else if (state.current === 4 && /^\d{6}$/.test(trimmed)) {
        submitTerminalGuess(trimmed);
      } else {
        appendTerminalLine("UNKNOWN COMMAND", "error");
        beep(180, 0.06);
      }
  }
}

async function copyText(value, label) {
  try {
    await navigator.clipboard.writeText(value);
    setNotice(`${label} COPIED TO CLIPBOARD`);
  } catch (error) {
    console.error(`Could not copy ${label.toLowerCase()}.`, error);
    setNotice(`ERROR: COULD NOT COPY ${label} — CHECK BROWSER PERMISSIONS`, "error");
  }
}

function requestFullReset() {
  resetConfirmationPending = true;
  appendTerminalLine("[WARNING] FULL SYSTEM RESET REQUESTED", "warning");
  appendTerminalLine("All mission progress and discovered easter eggs will be deleted.", "warning");
  appendTerminalLine("Type YES to confirm or NO to cancel.", "warning");
}

function fullReset() {
  state = freshState();
  notice = "";
  saveState();
  $("#commandOutput").replaceChildren();
  render();
  appendTerminalLine("FULL SYSTEM RESET CONFIRMED.", "warning");
  runBootSequence();
}

async function startMission() {
  if (missionStarting) return;
  const nextIncomplete = PUZZLES.findIndex((_, index) => !state.completed.includes(index));
  if (nextIncomplete >= 0) state.current = nextIncomplete;
  state.started = true;
  saveState();
  missionStarting = true;
  const input = $("#commandInput");
  const submit = $("#commandForm").querySelector("button[type='submit']");
  input.disabled = true;
  submit.disabled = true;
  const sequence = [
    ["[OK] MISSION INITIALIZED", "success"],
    ["Establishing secure connection...", ""],
    ["Loading security layer...", ""],
    ["ACCESS GRANTED", "success"]
  ];
  const reducedMotion = state.noMotion || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  for (const [line, tone] of sequence) {
    appendTerminalLine(line, tone);
    if (!reducedMotion) await sleep(220);
  }
  render();
  missionStarting = false;
  input.disabled = false;
  submit.disabled = false;
  input.focus();
}

function sleep(milliseconds) {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

async function runBootSequence() {
  if (booting) return;
  booting = true;
  skipBootRequested = false;
  const input = $("#commandInput");
  const submit = $("#commandForm").querySelector("button[type='submit']");
  const skip = $("#skipBoot");
  input.disabled = true;
  submit.disabled = true;
  skip.hidden = false;
  $("#commandOutput").replaceChildren();
  const lines = [
    { text: `${CONFIG.projectName} — ${CONFIG.subtitle}`, tone: "success" },
    { text: "[OK] Initializing system...", tone: "success" },
    { text: "[OK] Loading network protocols...", tone: "success" },
    { text: "[OK] Establishing connection...", tone: "success" },
    { text: "[WARNING] Security breach detected", tone: "warning" },
    { text: "[LOCKED] Five security layers active", tone: "warning" },
    { text: "" },
    { text: "Type 'help' to display available commands.", tone: "dim" },
    { text: "root@nyborg:~$", tone: "success" }
  ];
  const reducedMotion = state.noMotion || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  for (const { text, tone } of lines) {
    const line = appendTerminalLine("", tone || "");
    if (reducedMotion || skipBootRequested) {
      line.textContent = text;
      continue;
    }
    for (const character of text) {
      if (skipBootRequested) {
        line.textContent = text;
        break;
      }
      line.textContent += character;
      $("#commandOutput").scrollTop = $("#commandOutput").scrollHeight;
      await sleep(12);
    }
    await sleep(90);
  }
  skip.hidden = true;
  input.disabled = false;
  submit.disabled = false;
  booting = false;
  input.focus();
}

$("#skipBoot").addEventListener("click", () => { skipBootRequested = true; });
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && booting) skipBootRequested = true;
});

navEl.addEventListener("click", (event) => {
  const button = event.target.closest("[data-task]");
  if (!button || button.disabled || !state.started) return;
  state.current = Number(button.dataset.task);
  state.started = true;
  notice = "";
  saveState();
  render();
});

puzzleEl.addEventListener("click", (event) => {
  const node = event.target.closest("[data-node]");
  if (node) {
    selectNetworkNode(node.dataset.node);
    return;
  }
  const button = event.target.closest("button");
  if (button?.dataset.action === "hint") revealHint();
  if (button?.dataset.action === "reset-task") resetTask(Number(button.dataset.taskIndex));
  if (button?.dataset.action === "guess") submitGuess();
  if (button?.dataset.key) setKeypadDigit(button.dataset.key);
  if (button?.dataset.cell !== undefined) pressModule(Number(button.dataset.cell));
});

puzzleEl.addEventListener("keydown", (event) => {
  const node = event.target.closest("[data-node]");
  if (node && (event.key === "Enter" || event.key === " ")) {
    event.preventDefault();
    selectNetworkNode(node.dataset.node);
  }
  const digit = event.target.closest("[data-digit]");
  if (digit && event.key === "Enter") {
    event.preventDefault();
    submitGuess();
  }
});

puzzleEl.addEventListener("input", (event) => {
  const input = event.target.closest("[data-digit]");
  if (!input) return;
  const index = Number(input.dataset.digit);
  const value = input.value.replace(/\D/g, "").slice(-1);
  input.value = value;
  updateDigit(index, value);
});

puzzleEl.addEventListener("submit", (event) => {
  if (event.target.dataset.form === "answer") {
    event.preventDefault();
    checkAnswer(event.target.querySelector("input").value);
  }
});

$("#commandForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = $("#commandInput");
  const command = input.value;
  input.value = "";
  executeCommand(command);
});
$("#soundToggle").addEventListener("click", () => {
  state.sound = !state.sound;
  saveState();
  render();
});
$("#motionToggle").addEventListener("click", () => {
  state.noMotion = !state.noMotion;
  saveState();
  render();
});
$("#rewardPanel").addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  if (button.dataset.action === "copy-bug") copyText(CONFIG.travelBugCode, "TRACKING CODE");
  if (button.dataset.action === "bug-discovered") {
    state.travelBugDiscovered = true;
    saveState();
    renderEggs();
  }
});
$("#commandOutput").addEventListener("click", async (event) => {
  if (!event.target.closest("[data-action='copy-coordinates']")) return;
  try {
    await navigator.clipboard.writeText(`${CONFIG.finalNorth} ${CONFIG.finalEast}`);
    appendTerminalLine("COORDINATES COPIED TO CLIPBOARD.", "success");
  } catch (error) {
    console.error("Could not copy coordinates.", error);
    appendTerminalLine("ERROR: COULD NOT COPY COORDINATES — CHECK BROWSER PERMISSIONS.", "error");
  }
});

render();
runBootSequence();
