/* DM3008 Generative Art — Week 11: Generative Adversarial Networks
 * Project: Five Storeys (sketch2x)
 * Author: Leah Chakola, 2026
 *
 * One building, put up a floor at a time. The code draws a colour-coded
 * label map of the facade (wall, windows, doors, sills, shutters,
 * balconies, cornice), and the pix2pix "facades" model turns each map
 * into a photo-like building. There are five plates, one for each storey.
 *
 * Every floor has its own fixed random seed, so floors already built
 * stay the same in the map from plate to plate. The model still
 * re-imagines them each time: once a new floor goes on top, the floors
 * below it change in brick, weathering and light. The building is
 * never quite the same building twice.
 *
 * Model: facades_BtoA from the Week 11 pix2pix code (Ashley Hi, 2026),
 * https://github.com/dongphilyoo/pix2pix-ml5-demo
 */

const SIZE = 256; // the model was trained on 256x256 images
const STOREYS = 5;
const TITLES = ["shopfront", "first floor", "balcony", "shutters", "cornice"];

// Label colours, sampled from the course's input_facades.png
const C = {
  sky: [0, 6, 217],
  wall: [3, 62, 245],
  window: [52, 130, 247],
  door: [160, 31, 20],
  entrance: [92, 206, 250],
  sill: [150, 249, 154],
  head: [120, 251, 223],
  shutter: [254, 242, 82],
  balcony: [205, 251, 99],
  trim: [242, 163, 58],
  cornice: [255, 68, 1],
};

// Building geometry
const BLD_L = 18;
const BLD_R = 238;
const GROUND_H = 64;
const FLOOR_H = 40;
const BAYS = 4;

let maps = []; // label maps (p5.Graphics), one per plate
let outputs = []; // pix2pix results (p5.Image), one per plate
let poster;

function setup() {
  noCanvas();
  pixelDensity(1);
  for (let k = 1; k <= STOREYS; k++) maps.push(drawFacade(k));
  run(); // async: load the model, then transfer each map in turn
}

// ---------- THE LABEL MAP ----------

function drawFacade(storeys) {
  const g = createGraphics(SIZE, SIZE);
  g.pixelDensity(1);
  g.noSmooth();
  g.noStroke();
  g.background(C.sky);

  const top = SIZE - GROUND_H - (storeys - 1) * FLOOR_H - 10;
  fillRect(g, C.wall, BLD_L, top, BLD_R - BLD_L, SIZE - top);

  drawGround(g);
  for (let f = 1; f < storeys; f++) {
    drawFloor(g, f, SIZE - GROUND_H - f * FLOOR_H);
  }

  // The roof line: a plain parapet until the last plate, then the cornice
  fillRect(g, storeys === STOREYS ? C.cornice : C.trim, BLD_L - 6, top, BLD_R - BLD_L + 12, 10);
  return g;
}

function drawGround(g) {
  randomSeed(100);
  const y = SIZE - GROUND_H;
  const bw = (BLD_R - BLD_L) / BAYS;
  fillRect(g, C.trim, BLD_L, y, BLD_R - BLD_L, 6); // trim band over the shop
  for (let b = 0; b < BAYS; b++) {
    const x = BLD_L + b * bw;
    if (b === 1) {
      // the shop door, with a glazed surround
      fillRect(g, C.entrance, x + 8, y + 12, bw - 16, GROUND_H - 12);
      fillRect(g, C.door, x + 14, y + 18, bw - 28, GROUND_H - 18);
    } else {
      // shop windows
      fillRect(g, C.window, x + 5, y + 14, bw - 10, GROUND_H - 26);
      fillRect(g, C.sill, x + 4, y + GROUND_H - 12, bw - 8, 5);
    }
  }
}

function drawFloor(g, f, y) {
  randomSeed(100 + f * 17); // each floor always gets the same layout
  const bw = (BLD_R - BLD_L) / BAYS;
  const ww = floor(random(18, 26));
  const wh = floor(random(20, 26));
  const hasHeads = f % 2 === 1;

  for (let b = 0; b < BAYS; b++) {
    const cx = BLD_L + b * bw + bw / 2;
    const wx = cx - ww / 2;
    const wy = y + 8;
    fillRect(g, C.window, wx, wy, ww, wh);
    fillRect(g, C.sill, wx - 2, wy + wh, ww + 4, 4);
    if (hasHeads) fillRect(g, C.head, wx - 2, wy - 4, ww + 4, 4);
    if (f === 3) {
      // shutters, open on either side
      fillRect(g, C.shutter, wx - 9, wy, 7, wh);
      fillRect(g, C.shutter, wx + ww + 2, wy, 7, wh);
    }
  }
  if (f === 2) {
    // a balcony running the width of the floor
    fillRect(g, C.balcony, BLD_L + 6, y + FLOOR_H - 12, BLD_R - BLD_L - 12, 10);
  }
}

function fillRect(g, col, x, y, w, h) {
  g.fill(col);
  g.rect(round(x), round(y), round(w), round(h));
}

// ---------- PIX2PIX (asynchronous) ----------

async function run() {
  const status = select("#status");
  const model = await ml5.pix2pix("models/facades_BtoA.pict").ready;

  for (let i = 0; i < maps.length; i++) {
    status.html(`Generating ${i + 1}/${STOREYS}...`);
    const result = await model.transfer(maps[i].elt);
    outputs.push(await loadImageAsync(result.src));
  }

  status.html("Done.");
  makePoster();
  exportData();
  const btn = select("#saveBtn");
  btn.removeAttribute("disabled");
  btn.mousePressed(saveAll);
}

function loadImageAsync(src) {
  return new Promise((resolve) => loadImage(src, resolve));
}

// ---------- PRESENTATION ----------

function makePoster() {
  const plate = SIZE;
  const gap = 16;
  const margin = 40;
  const thumb = 72;
  const w = margin * 2 + STOREYS * plate + (STOREYS - 1) * gap;
  const h = 520;
  poster = createGraphics(w, h);
  poster.pixelDensity(1);
  poster.parent("poster");
  poster.show();

  poster.background(255);
  poster.textFont("Arial");
  poster.textAlign(LEFT, BASELINE);
  poster.noStroke();
  poster.fill(0);

  // header
  poster.textSize(20);
  poster.textStyle(BOLD);
  poster.text("FIVE STOREYS", margin, 50);
  poster.textStyle(NORMAL);
  poster.textSize(12);
  poster.textAlign(RIGHT, BASELINE);
  poster.text("DM3008 Generative Art / Week 11", w - margin, 50);
  poster.textAlign(LEFT, BASELINE);
  poster.stroke(0);
  poster.strokeWeight(1);
  poster.line(margin, 64.5, w - margin, 64.5);

  // plates
  const baseY = 88;
  for (let i = 0; i < STOREYS; i++) {
    const x = margin + i * (plate + gap);
    poster.image(outputs[i], x, baseY, plate, plate);

    poster.noStroke();
    poster.fill(0);
    poster.textSize(12);
    poster.textStyle(BOLD);
    poster.text(nf(i + 1, 2), x, baseY + plate + 22);
    poster.textStyle(NORMAL);
    poster.text(TITLES[i], x + 24, baseY + plate + 22);

    // the label map the model was given
    poster.noSmooth();
    poster.image(maps[i], x, baseY + plate + 34, thumb, thumb);
    poster.smooth();
    poster.fill(120);
    poster.textSize(10);
    poster.text("input", x + thumb + 8, baseY + plate + 34 + thumb - 2);
  }

  // footer strip
  const fy = h - 52;
  poster.stroke(0);
  poster.line(margin, fy + 0.5, w - margin, fy + 0.5);
  poster.noStroke();
  poster.fill(0);
  poster.textSize(11);
  const cols = [
    "one floor is added in each image",
    "pix2pix, facades model (ml5.js)",
    "input maps drawn in p5.js",
    "Leah Chakola, 2026",
  ];
  const colW = (w - margin * 2) / cols.length;
  cols.forEach((t, i) => poster.text(t, margin + i * colW, fy + 26));
}

function saveAll() {
  outputs.forEach((img, i) => img.save(`five-storeys-${i + 1}`, "png"));
  poster.save("five-storeys-poster.png");
}

// Writes the images into a hidden textarea so they can be exported headlessly
function exportData() {
  const data = {
    poster: poster.elt.toDataURL("image/png"),
    plates: outputs.map((img) => img.canvas.toDataURL("image/png")),
    maps: maps.map((g) => g.elt.toDataURL("image/png")),
  };
  select("#export").elt.textContent = JSON.stringify(data);
  if (location.search.includes("export")) {
    fetch("/save", { method: "POST", body: JSON.stringify(data) });
  }
}
