import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jenis, textCell, toCsv } from '../src/routes/export.js';

const trx = (o) => ({
  kind: 'expense', amount: 15000, asset_quantity: null, trx_date: '2026-11-28', note: '', is_one_off: false,
  account_name: 'Rek. utama', account_kind: 'bank', to_account_name: null, to_account_kind: null,
  category_name: 'Makan dan Minum', recorded_by: 'Erik', is_repayment: false, ...o,
});

test('textCell: koma dan kutip dibungkus, rumus dinetralkan', () => {
  assert.equal(textCell('nasi, teh'), '"nasi, teh"');
  assert.equal(textCell('kata "enak"'), '"kata ""enak"""');
  assert.equal(textCell('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`);
  assert.equal(textCell('-5 diskon'), "'-5 diskon");
  assert.equal(textCell(null), '');
});

test('jenis: Tabung, Tarik, pelunasan darurat, transfer biasa', () => {
  assert.equal(jenis(trx({})), 'Pengeluaran');
  assert.equal(jenis(trx({ kind: 'income' })), 'Pemasukan');
  assert.equal(jenis(trx({ kind: 'transfer', to_account_kind: 'asset' })), 'Tabung');
  assert.equal(jenis(trx({ kind: 'transfer', account_kind: 'asset' })), 'Tarik');
  assert.equal(jenis(trx({ kind: 'transfer', is_repayment: true })), 'Pelunasan rekening darurat');
  assert.equal(jenis(trx({ kind: 'transfer' })), 'Transfer');
});

test('toCsv: BOM, judul, jumlah bertanda, siklus gaji ke tanggal gajian terdekat', () => {
  const csv = toCsv([
    trx({ note: 'es teh, manis' }),
    trx({ kind: 'income', amount: 25000000, trx_date: '2026-11-24', category_name: 'Gaji', note: 'gajian' }),
    trx({ kind: 'transfer', amount: 1000000, to_account_name: 'Emas', to_account_kind: 'asset', asset_quantity: 0.5, category_name: null, is_one_off: true }),
  ], 25);
  const [head, a, b, c, end] = csv.replace(/^﻿/, '').split('\r\n');
  assert.ok(csv.startsWith('﻿'));
  assert.equal(head, 'Tanggal,Jenis,Kategori,Keterangan,Rekening,Ke rekening,Jumlah,Jumlah unit,Siklus gajian,Dicatat oleh,Pengeluaran besar');
  assert.equal(a, '2026-11-28,Pengeluaran,Makan dan Minum,"es teh, manis",Rek. utama,,-15000,,2026-11-25,Erik,');
  assert.equal(b, '2026-11-24,Pemasukan,Gaji,gajian,Rek. utama,,25000000,,2026-11-25,Erik,'); // gaji 24 Nov masuk siklus 25 Nov
  assert.equal(c, '2026-11-28,Tabung,,,Rek. utama,Emas,1000000,0.5,2026-11-25,Erik,ya');
  assert.equal(end, '');
});
