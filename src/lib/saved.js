// Catatan transaksi "modal awal": aset yang sudah dimiliki sebelum memakai aplikasi. Dicatat sebagai Tabung,
// tetapi bukan uang yang keluar dari anggaran siklus itu.
export const OPENING_NOTE = 'Modal awal aset (nilai pasar saat mulai dilacak)';

/**
 * Uang bersih yang pindah ke tabungan pada satu siklus: Tabung (ke aset) dikurangi Tarik (dari aset).
 * Pindah antar-aset saling menghapus. Dipakai untuk "sisa anggaran" di Beranda dan Laporan.
 */
export async function netSaved(db, householdId, cycleStartDate) {
  const { rows } = await db.query(
    `select coalesce(sum(t.amount) filter (where ta.kind = 'asset'), 0)
          - coalesce(sum(t.amount) filter (where fa.kind = 'asset'), 0) as saved
       from trx t
       join pay_cycle pc on pc.id = t.cycle_id
       join account fa on fa.id = t.account_id
       join account ta on ta.id = t.to_account_id
      where pc.household_id = $1 and pc.start_date = $2 and t.kind = 'transfer' and t.deleted_at is null
        and t.note is distinct from $3`,
    [householdId, cycleStartDate, OPENING_NOTE],
  );
  return rows[0].saved;
}
