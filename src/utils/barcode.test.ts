import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import type * as ZxingTypes from '@zxing/library';
import {
  encodeCode128B,
  encodeCode128Optimal,
  generateUniqueBarcode,
  generateUniqueSku,
} from './barcode';

const require = createRequire(import.meta.url);
const {
  BinaryBitmap,
  Code128Reader,
  HybridBinarizer,
  LuminanceSource,
} = require('@zxing/library') as typeof ZxingTypes;

class TestLuminanceSource extends LuminanceSource {
  private buf: Uint8ClampedArray;
  constructor(w: number, h: number, buf: Uint8ClampedArray) {
    super(w, h);
    this.buf = buf;
  }
  getRow(y: number, row?: Uint8ClampedArray): Uint8ClampedArray {
    const w = this.getWidth();
    const slice = this.buf.subarray(y * w, (y + 1) * w);
    if (!row || row.length < w) return new Uint8ClampedArray(slice);
    row.set(slice);
    return row;
  }
  getMatrix(): Uint8ClampedArray {
    return this.buf;
  }
  invert(): ZxingTypes.LuminanceSource {
    return this;
  }
}

function decodeEncodedBars(encoded: ReturnType<typeof encodeCode128B>): string {
  const scale = 3;
  const w = encoded.totalModules * scale;
  const h = 64;
  const buf = new Uint8ClampedArray(w * h).fill(255);
  for (const bar of encoded.bars) {
    for (let y = 8; y < h - 8; y++) {
      for (let x = bar.x * scale; x < (bar.x + bar.width) * scale; x++) {
        buf[y * w + x] = 0;
      }
    }
  }
  const reader = new Code128Reader();
  return reader
    .decode(new BinaryBitmap(new HybridBinarizer(new TestLuminanceSource(w, h, buf))))
    .getText();
}

test('encodeCode128B produces valid ISO 15417 bars, quiet zones, and checksum', () => {
  const encoded = encodeCode128B('890128100101');
  assert.equal(encoded.value, '890128100101');
  assert.ok(encoded.bars.length > 20, 'should produce bar segments');
  assert.equal(encoded.bars[0].x, 10);
  assert.equal(encoded.bars[0].width, 2);
  assert.ok(encoded.checksum >= 0 && encoded.checksum < 103);
  const lastBar = encoded.bars[encoded.bars.length - 1];
  assert.equal(encoded.totalModules, lastBar.x + lastBar.width + 10);
  assert.equal(decodeEncodedBars(encoded), '890128100101');
});

test('encodeCode128Optimal uses compact Code 128C for numeric barcodes and decodes via ZXing', () => {
  const encodedC = encodeCode128Optimal('890128100101');
  const encodedB = encodeCode128B('890128100101');
  assert.ok(
    encodedC.totalModules < encodedB.totalModules,
    'Code 128C should use fewer modules than Code 128B for numeric codes'
  );
  assert.equal(decodeEncodedBars(encodedC), '890128100101');

  const alphaEncoded = encodeCode128Optimal('CBR-NCL-101');
  assert.equal(decodeEncodedBars(alphaEncoded), 'CBR-NCL-101');
});

test('generateUniqueSku avoids collisions and derives prefix for custom categories', () => {
  const sku1 = generateUniqueSku('Nepali Clothing', ['CBR-NCL-101']);
  assert.equal(sku1, 'CBR-NCL-102');

  const sku2 = generateUniqueSku('Singing Bowls', []);
  assert.equal(sku2, 'CBR-SGB-101');

  const customSku = generateUniqueSku('Wall Hangings', []);
  assert.equal(customSku, 'CBR-WAL-101');
});

test('generateUniqueBarcode produces unique 12-digit numeric barcode', () => {
  const existing = ['890128100101', '890128100108'];
  const next = generateUniqueBarcode(existing);
  assert.ok(!existing.includes(next));
  assert.match(next, /^\d{12}$/);
});
