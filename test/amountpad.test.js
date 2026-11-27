import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { formatNominal, hitungNominal } from '../public/format.js';
import { attachAmountPad } from '../public/amountpad.js';

test('hitungNominal: angka biasa dan hitungan tambah-kurang', () => {
  assert.equal(hitungNominal('Rp 520.000'), 520000);
  assert.equal(hitungNominal('15.000 + 3.900 − 2.000'), 16900);
  assert.equal(hitungNominal('15.000 +'), 15000);
  assert.equal(hitungNominal('1.000 − 5.000'), 0);
  assert.equal(hitungNominal(''), 0);
});

test('formatNominal: titik ribuan, tanda dirapikan, nol tetap Rp 0', () => {
  assert.equal(formatNominal('15000'), 'Rp 15.000');
  assert.equal(formatNominal('Rp 15.000+'), '15.000 +');
  assert.equal(formatNominal('15.000 +3900'), '15.000 + 3.900');
  assert.equal(formatNominal('15.000 + -'), '15.000 −');
  assert.equal(formatNominal('+5000'), '5.000');
  assert.equal(formatNominal('0'), 'Rp 0');
  assert.equal(formatNominal(''), '');
});

test('tombol bantu: 000, tambah, hapus; total tampil saat menghitung; kolom terkunci tidak berubah', () => {
  const dom = new JSDOM('<div class="card"><input id="a"></div>');
  globalThis.document = dom.window.document;
  try {
    const input = dom.window.document.getElementById('a');
    const events = [];
    attachAmountPad(input);
    input.addEventListener('input', () => events.push(input.value));
    const type = (text) => { input.value += text; input.dispatchEvent(new dom.window.Event('input', { bubbles: true })); };
    const press = (key) => {
      const realEvent = globalThis.Event;
      globalThis.Event = dom.window.Event;
      try { dom.window.document.querySelector(`[data-key="${key}"]`).click(); } finally { globalThis.Event = realEvent; }
    };
    const total = dom.window.document.querySelector('.amount-total');

    type('15');
    press('000');
    assert.equal(input.value, 'Rp 15.000');
    assert.equal(total.hidden, true);
    press('+');
    type('39');
    press('00');
    assert.equal(input.value, '15.000 + 3.900');
    assert.equal(total.textContent, '= Rp 18.900');
    press('-');
    type('900');
    assert.equal(total.textContent, '= Rp 18.000');
    press('back');
    assert.equal(input.value, '15.000 + 3.900 − 90');
    press('back');
    press('back');
    press('back');
    assert.equal(input.value, '15.000 + 3.900');
    assert.ok(events.length > 0, 'pendengar form lain ikut diberi tahu');

    input.readOnly = true;
    press('000');
    assert.equal(input.value, '15.000 + 3.900');
  } finally {
    delete globalThis.document;
  }
});
