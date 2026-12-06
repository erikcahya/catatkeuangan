import { HttpError } from '../lib/errors.js';
import { cycleStart, isValidDate, salaryCycleStart, todayJakarta } from '../lib/dates.js';
import { LIST_SQL } from './trx.js';

/**
 * Ekspor transaksi ke CSV untuk spreadsheet (Google Sheets, Excel) atau arsip pribadi.
 *   GET /api/export.csv              semua transaksi
 *   GET /api/export.csv?cycle=DATE   satu siklus gajian (DATE = tanggal awal siklus)
 * Jumlah bertanda seperti catatan lama: pengeluaran negatif, pemasukan dan transfer positif.
 * Hanya untuk anggota yang boleh melihat laporan.
 */
const HEAD = ['Tanggal', 'Jenis', 'Kategori', 'Keterangan', 'Rekening', 'Ke rekening', 'Jumlah', 'Jumlah unit',
  'Siklus gajian', 'Dicatat oleh', 'Pengeluaran besar'];

export function jenis(t) {
  if (t.kind === 'income') return 'Pemasukan';
  if (t.kind === 'expense') return 'Pengeluaran';
  if (t.to_account_kind === 'asset') return 'Tabung';
  if (t.account_kind === 'asset') return 'Tarik';
  return t.is_repayment ? 'Pelunasan rekening darurat' : 'Transfer';
}

/** Teks yang diawali = + - @ akan dijalankan sebagai rumus oleh spreadsheet; beri tanda petik di depannya. */
export function textCell(v) {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows, payday) {
  const lines = [HEAD.join(',')];
  for (const t of rows) {
    const date = String(t.trx_date).slice(0, 10);
    const cycle = t.category_name === 'Gaji' ? salaryCycleStart(date, payday) : cycleStart(date, payday);
    lines.push([
      date, jenis(t), textCell(t.category_name), textCell(t.note), textCell(t.account_name), textCell(t.to_account_name),
      t.kind === 'expense' ? -Number(t.amount) : Number(t.amount),
      t.asset_quantity == null ? '' : Number(t.asset_quantity),
      cycle, textCell(t.recorded_by), t.is_one_off ? 'ya' : '',
    ].join(','));
  }
  return `﻿${lines.join('\r\n')}\r\n`; // BOM supaya Excel membaca UTF-8
}

export default async function exportRoutes(app) {
  const pool = app.pg;

  app.get('/api/export.csv', {
    schema: { querystring: { type: 'object', properties: { cycle: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' } } } },
  }, async (req, reply) => {
    const u = req.user;
    if (!u.can_view_reports) throw new HttpError(403, 'Ekspor tidak tersedia untuk akun Anda.');
    const cycle = req.query.cycle ?? null;
    if (cycle && (!isValidDate(cycle) || cycleStart(cycle, u.payday_dom) !== cycle)) throw new HttpError(400, 'Siklus tidak valid.');
    const { rows } = await pool.query(
      `${LIST_SQL}
         and ($2::date is null or t.cycle_id in (select id from pay_cycle where household_id = $1 and start_date = $2::date))
       order by t.trx_date, t.created_at, t.id`,
      [u.household_id, cycle],
    );
    const name = cycle ? `siklus-${cycle}` : `semua-${todayJakarta()}`;
    return reply
      .header('content-type', 'text/csv; charset=utf-8')
      .header('content-disposition', `attachment; filename="catatkeuangan-${name}.csv"`)
      .header('cache-control', 'no-store')
      .send(toCsv(rows, u.payday_dom));
  });
}
