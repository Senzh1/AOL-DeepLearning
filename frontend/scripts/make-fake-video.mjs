// Writes e2e/fixtures/bottle.y4m: 640x480, 15 fps, 4:2:0.
// 3 s plain background, 3 s still dark square inside the detection zone, 3 s plain background.
// Chromium loops the file as a fake webcam. See lib/zone.ts for the zone geometry.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const W = 640;
const H = 480;
const FPS = 15;
const SECONDS = { plain: 3, square: 3 };
const BG = 200;
const SQUARE = 30;

// Zone: side 0.45*H, centered horizontally, bottom edge 0.05*H above the frame bottom.
const side = Math.round(0.45 * H);
const zoneX = Math.round((W - side) / 2);
const zoneY = H - Math.round(0.05 * H) - side;
const inset = 10;
const sq = { x0: zoneX + inset, x1: zoneX + side - inset, y0: zoneY + inset, y1: zoneY + side - inset };

function frame(withSquare) {
  const y = Buffer.alloc(W * H, BG);
  if (withSquare) {
    for (let row = sq.y0; row < sq.y1; row++) y.fill(SQUARE, row * W + sq.x0, row * W + sq.x1);
  }
  const chroma = Buffer.alloc((W / 2) * (H / 2), 128);
  return Buffer.concat([Buffer.from("FRAME\n"), y, chroma, chroma]);
}

const plain = frame(false);
const withSquare = frame(true);
const parts = [Buffer.from(`YUV4MPEG2 W${W} H${H} F${FPS}:1 Ip A1:1 C420jpeg\n`)];
const push = (f, secs) => {
  for (let i = 0; i < secs * FPS; i++) parts.push(f);
};
push(plain, SECONDS.plain);
push(withSquare, SECONDS.square);
push(plain, SECONDS.plain);

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "e2e", "fixtures");
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, "bottle.y4m"), Buffer.concat(parts));
