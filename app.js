const load = async src => {const img = new Image(); img.src = src; await img.decode(); return img;};
const wax = document.querySelector("#wax");
const ctx = wax.getContext("2d");
const glassContext = document.querySelector("#glass").getContext("2d");
const play = document.querySelector("#play");
const seek = document.querySelector("#time");
const position = document.querySelector("#position");
let time = 13.5;
let playing = true;
let previous;
Promise.all([load("assets/glass.jpg"), load("assets/wax-pool.png"), load("assets/stretch.png"), load("assets/companion-stretch.png")]).then(([glass, pool, atlas, companions]) => {
  const encounters = [
    {partner: 1, start: 14.2, duration: 6, angle: 2.65, sweep: 0.92, depth: 36, drift: 0},
    {partner: 3, start: 7.5, duration: 6.8, angle: 0.76, sweep: -1.25, depth: 28, drift: 24},
    {partner: 1, start: 14.8, duration: 7, angle: 3.58, sweep: -1.12, depth: 42, drift: -28}
  ];
  let encounterIndex = 0;
  const drops = [
    {shape: 1, lane: 297, offset: 0.03, direction: -1, size: 0.70, sway: 74, stretchStart: 0.29, stretchEnd: 0.55},
    {shape: 5, lane: 531, offset: 0.28, direction: 1, size: 0.95, sway: 92, stretchStart: 0.45, stretchEnd: 0.69},
    {shape: 10, hero: true, lane: 768, offset: 0.53, direction: -1, size: 0.70, sway: 97},
    {shape: 8, lane: 999, offset: 0.78, direction: 1, size: 0.54, sway: 75, stretchStart: 0.37, stretchEnd: 0.59}
  ];
  const turn = 2 * Math.PI;
  glassContext.drawImage(glass, 0, 0);
  function drawWax(image, x, y, width, height) {
    ctx.drawImage(image, Math.trunc(x - 192 * width), Math.trunc(y - 192 * height), 384 * width, 384 * height);
  }
  function resetProgress() {
    for (const drop of drops) drop.progress = undefined;
  }
  function readMask(image) {
    const layer = document.createElement("canvas");
    layer.width = image.width;
    layer.height = image.height;
    const mask = layer.getContext("2d");
    mask.drawImage(image, 0, 0);
    return mask.getImageData(0, 0, layer.width, layer.height);
  }
  const largeMask = readMask(atlas);
  const smallMask = readMask(companions);
  function edgeDistance(blob, dx, dy, distance) {
    const {mask, sx, sy, cellWidth, cellHeight, width, height} = blob;
    for (let step = 0; step <= distance; step += 2) {
      const x = Math.floor((0.5 + dx * step / width) * cellWidth);
      const y = Math.floor((0.5 + dy * step / height) * cellHeight);
      if (x < 0 || y < 0 || x >= cellWidth || y >= cellHeight ||
          mask.data[((sy + y) * mask.width + sx + x) * 4 + 3] < 128) return step;
    }
    return distance;
  }
  function smoothstep(value) {
    const amount = Math.max(0, Math.min(1, value));
    return amount * amount * (3 - 2 * amount);
  }
  function mergePlaybackRate(time, encounter) {
    const enter = smoothstep((time - encounter.start + 2.2) / 2.6);
    const leave = smoothstep((encounter.start + encounter.duration + 2.2 - time) / 2.6);
    return 1 - 0.40 * enter * leave;
  }
  function guideMerge(blobs, time, encounter) {
    const progress = (time - encounter.start) / encounter.duration;
    if (progress <= 0 || progress >= 1) return;
    const small = blobs[encounter.partner], large = blobs[2];
    const angle = encounter.angle + encounter.sweep * progress;
    const ux = Math.cos(angle), uy = Math.sin(angle);
    const edge = edgeDistance(large, ux, uy, 400) + edgeDistance(small, -ux, -uy, 220);
    const approach = Math.sin(Math.PI * progress) ** 2;
    const spacing = edge + 75 - (75 + encounter.depth) * approach;
    const influence = smoothstep(Math.min(progress, 1 - progress) / 0.33);
    small.x += (large.x + ux * spacing - small.x) * influence;
    small.y += (large.y + uy * spacing - small.y) * influence;
  }
  function addBlob(blobs, image, mask, sx, sy, cellWidth, cellHeight, x, y, width, height) {
    blobs.push({image, mask, sx, sy, cellWidth, cellHeight, x, y, width, height});
  }
  function loop(now) {
    if (playing && previous !== undefined) {
      const elapsed = Math.min((now - previous) / 1000, 0.1);
      const nextTime = time + elapsed * mergePlaybackRate(time, encounters[encounterIndex]);
      if (nextTime >= 28) encounterIndex = (encounterIndex + 1) % encounters.length;
      time = nextTime % 28;
    }
    previous = now;
    // The scrubber follows the large blob's route.
    const encounter = encounters[encounterIndex];
    const cycle = time / 28 - 0.53;
    ctx.clearRect(0, 0, wax.width, wax.height);
    drawWax(pool, 640, 763, 3.5, 0.72 + 0.06 * Math.sin(cycle * turn));
    const blobs = [];
    for (const drop of drops) {
      const route = cycle + drop.offset;
      const progress = route - Math.floor(route);
      if (!drop.hero && playing && drop.progress > progress) {
        const available = Array.from({length: companions.height / 160}, (_, index) => index)
          .filter(index => !drops.some(other => !other.hero && other.shape === index));
        drop.shape = available[Math.floor(Math.random() * available.length)];
      }
      drop.progress = progress;
      const phase = progress * turn;
      const drift = drop.hero ? 0 : encounter.drift * Math.sin(Math.PI * time / 28) ** 2 * Math.sin(phase) ** 3;
      const x = drop.lane + drop.sway * (0.78 * Math.sin(phase) + 0.22 * Math.sin(phase * 2 + drop.shape)) + drift;
      const y = 360 + (progress - 0.5) * (drop.hero ? 1440 : 1160) * drop.direction;
      if (drop.hero) {
        const stretch = progress > 0.40 && progress < 0.64
          ? Math.sin((progress - 0.40) * Math.PI / 0.24) ** 2 : 0;
        const frame = Math.round(stretch * 23);
        const scale = 1.80 + 0.08 * Math.sin(phase);
        addBlob(blobs, atlas, largeMask, frame % 6 * 320, Math.floor(frame / 6) * 384,
          320, 384, x, y, 320 * scale, 384 * scale);
      } else {
        const flex = Math.sin(phase + drop.shape * 0.65);
        const width = drop.size * (1.03 - 0.27 * flex + 0.07 * Math.cos(phase * 2));
        const height = drop.size * (1.02 + 0.31 * flex + 0.07 * Math.cos(phase * 2 - 0.8));
        const stretch = progress > drop.stretchStart && progress < drop.stretchEnd
          ? Math.sin((progress - drop.stretchStart) * Math.PI / (drop.stretchEnd - drop.stretchStart)) ** 2 : 0;
        const frame = Math.round(stretch * 11);
        addBlob(blobs, companions, smallMask, frame * 160, drop.shape * 160,
          160, 160, x, y, 384 * width, 384 * height);
      }
    }
    guideMerge(blobs, time, encounter);
    for (const blob of blobs) {
      const {image, sx, sy, cellWidth, cellHeight, x, y, width, height} = blob;
      ctx.drawImage(image, sx, sy, cellWidth, cellHeight,
        Math.trunc(x - width / 2), Math.trunc(y - height / 2), width, height);
    }
    seek.value = time;
    position.value = time.toFixed(1) + " s / 28 s";
    requestAnimationFrame(loop);
  }
  play.onclick = () => {playing = !playing; play.textContent = playing ? "Pause" : "Play";};
  seek.oninput = () => {time = Number(seek.value); resetProgress(); playing = false; play.textContent = "Play";};
  function replayMerge() {
    time = encounters[encounterIndex].start - 0.7;
    previous = undefined;
    resetProgress();
    playing = true;
    play.textContent = "Pause";
  }
  document.querySelector("#jump").onclick = replayMerge;
  document.querySelector("#next").onclick = () => {
    encounterIndex = (encounterIndex + 1) % encounters.length;
    replayMerge();
  };
  requestAnimationFrame(loop);
}).catch(() => {position.value = "Preview images could not load.";});
