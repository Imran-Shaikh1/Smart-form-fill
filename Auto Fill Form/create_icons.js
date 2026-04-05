const fs = require('fs');
const zlib = require('zlib');

// CRC32
const crc_table = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
  crc_table[n] = c;
}

function crc32(buf) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) crc = crc_table[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8);
  crc = (crc ^ 0xFFFFFFFF) >>> 0;
  const b = Buffer.alloc(4);
  b.writeUInt32BE(crc, 0);
  return b;
}

function makeBWIcon(size, filepath) {
  const w = size, h = size;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR
  const ihd = Buffer.alloc(13);
  ihd.writeUInt32BE(w, 0);
  ihd.writeUInt32BE(h, 4);
  ihd[8] = 8; // bit depth
  ihd[9] = 2; // RGB
  const it = Buffer.from('IHDR');
  const il = Buffer.alloc(4); il.writeUInt32BE(13, 0);
  const ihdr = Buffer.concat([il, it, ihd, crc32(Buffer.concat([it, ihd]))]);

  // Image data
  const raw = Buffer.alloc(h * (1 + w * 3));

  for (let y = 0; y < h; y++) {
    const rs = y * (1 + w * 3);
    raw[rs] = 0; // filter
    for (let x = 0; x < w; x++) {
      const px = rs + 1 + x * 3;
      // We want a deep black background (0,0,0) with an off-white shape (245,245,245)
      // Let's make an 'A' shape or a document shape.
      // Document shape: A simple rectangle with a folded corner in the middle.
      const isDoc = (x >= w*0.25 && x <= w*0.75 && y >= h*0.15 && y <= h*0.85);
      const isFoldedArea = (x > w*0.55 && y < h*0.35 && (x - w*0.55) > (y - h*0.15));
      const foldTriangle = (x > w*0.55 && y > h*0.15 && y < h*0.35 && (x - w*0.55) < (y - h*0.15));

      let r = 0, g = 0, b = 0;
      
      if (isDoc && !isFoldedArea) {
        if (foldTriangle) {
            // slightly darker off-white for the fold
            r = 200; g = 200; b = 200;
        } else {
            // main doc
            r = 245; g = 245; b = 245;
        }
      } else {
         // Deep black background
         r = 5; g = 5; b = 5;
      }
      
      // Draw lines on doc
      if (isDoc && !isFoldedArea) {
          if (x > w*0.35 && x < w*0.65) {
              if ((y > h*0.45 && y < h*0.49) || (y > h*0.55 && y < h*0.59) || (y > h*0.65 && y < h*0.69)) {
                  r = 0; g = 0; b = 0; // black lines
              }
          }
      }

      raw[px]     = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
    }
  }

  const comp = zlib.deflateSync(raw);
  const dt = Buffer.from('IDAT');
  const dl = Buffer.alloc(4); dl.writeUInt32BE(comp.length, 0);
  const idat = Buffer.concat([dl, dt, comp, crc32(Buffer.concat([dt, comp]))]);

  const et = Buffer.from('IEND');
  const el = Buffer.alloc(4); el.writeUInt32BE(0, 0);
  const iend = Buffer.concat([el, et, crc32(et)]);

  fs.writeFileSync(filepath, Buffer.concat([sig, ihdr, idat, iend]));
  console.log('Created: ' + filepath);
}

const dir = __dirname + '/icons/';
if(!fs.existsSync(dir)) fs.mkdirSync(dir);
makeBWIcon(128, dir + 'icon128.png');
makeBWIcon(48, dir + 'icon48.png');
makeBWIcon(16, dir + 'icon16.png');
console.log('All black/white icons generated!');
