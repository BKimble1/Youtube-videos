// Render a contact sheet of individual frames (each a separate document, so SVG ids never collide).
// usage: node stills.mjs <out.png> <comp> "t1,t2,..." [cols] [scale] [props-json]   (times in seconds)
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const [out, comp, list, cols = '4', scale = '0.4', propsJson = '{}'] = process.argv.slice(2);
const ts = list.split(',').map(Number);
const cache = '/tmp/soma_bundle';
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts'), outDir: cache});
const inputProps = JSON.parse(propsJson);
const browserExecutable0 = '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const composition = await selectComposition({serveUrl, id: comp, inputProps, browserExecutable: browserExecutable0});
const browserExecutable = '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const dir = fs.mkdtempSync('/tmp/soma_stills_');
const files = [];
for (const [i, t] of ts.entries()) {
  const f = `${dir}/${String(i).padStart(3, '0')}.png`;
  await renderStill({composition, serveUrl, output: f, frame: Math.min(composition.durationInFrames - 1, Math.round(t * 30)), inputProps, scale: Number(scale), browserExecutable, imageFormat: 'png'});
  files.push(f);
}
execFileSync('python3', ['-c', `
import sys
from PIL import Image, ImageDraw
fs = sys.argv[3:]; cols = int(sys.argv[2]); ims = [Image.open(f) for f in fs]
w, h = ims[0].size; rows = (len(ims) + cols - 1) // cols
S = Image.new('RGB', (cols * w, rows * h), (20, 20, 20)); d = ImageDraw.Draw(S)
ts = ${JSON.stringify(ts)}
for i, im in enumerate(ims):
    x, y = (i % cols) * w, (i // cols) * h; S.paste(im, (x, y)); d.rectangle([x, y, x + 92, y + 22], fill=(0, 0, 0)); d.text((x + 4, y + 4), f'{ts[i]:.2f}s f{round(ts[i]*30)}', fill=(255, 255, 0))
S.save(sys.argv[1])
`, out, cols, ...files]);
console.log('wrote', out);
