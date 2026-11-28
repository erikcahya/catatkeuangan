import { addDays, dayType } from './dates.js';

/**
 * Rekap hari yang melewati batas harian pada rentang `from`..`to` (keduanya ikut dihitung).
 * Riwayat perubahan batas tidak disimpan, jadi hari lama dinilai dengan batas yang berlaku sekarang.
 * Hari tanpa batas (mis. hanya akhir pekan yang diisi) tidak masuk hitungan.
 * @returns per kategori: { category_id, category_name, days, over_days, over_total, items (terbaru dulu) }
 */
export async function dailyOverruns(db, householdId, from, to) {
  if (to < from) return []; // siklus yang belum mulai
  const { rows: limits } = await db.query(
    `select c.id as category_id, c.name as category_name,
            max(b.limit_amount) filter (where b.day_type = 'weekday') as weekday,
            max(b.limit_amount) filter (where b.day_type = 'weekend') as weekend
       from daily_budget b join category c on c.id = b.category_id
      where b.household_id = $1
      group by c.id, c.name order by c.name`,
    [householdId],
  );
  if (!limits.length) return [];
  const { rows: spent } = await db.query(
    `select t.category_id, t.trx_date, sum(t.amount) as total
       from trx t join account a on a.id = t.account_id
      where a.household_id = $1 and t.trx_date between $2 and $3
        and t.kind = 'expense' and t.deleted_at is null
      group by t.category_id, t.trx_date`,
    [householdId, from, to],
  );
  const totals = new Map(spent.map((r) => [`${r.category_id} ${r.trx_date}`, r.total]));

  return limits.map(({ category_id, category_name, ...limit }) => {
    let days = 0;
    const items = [];
    for (let date = to; date >= from; date = addDays(date, -1)) {
      const type = dayType(date);
      if (limit[type] == null) continue;
      days += 1;
      const total = totals.get(`${category_id} ${date}`) ?? 0;
      if (total > limit[type]) items.push({ date, day_type: type, total, limit: limit[type], over: total - limit[type] });
    }
    return { category_id, category_name, days, over_days: items.length, over_total: items.reduce((s, x) => s + x.over, 0), items };
  }).filter((c) => c.days > 0);
}

/**
 * Status budget harian per kategori pada tanggal itu.
 * Total = jumlah pengeluaran kategori itu pada tanggal tersebut yang belum dihapus.
 * @param categoryId  null = semua kategori yang punya batas harian
 */
export async function dailyBudgets(db, householdId, date, categoryId = null) {
  const type = dayType(date);
  const { rows } = await db.query(
    `select c.id as category_id, c.name as category_name, b.limit_amount as limit,
            coalesce((select sum(t.amount)
                        from trx t join account a on a.id = t.account_id
                       where a.household_id = $1 and t.category_id = c.id
                         and t.trx_date = $2 and t.kind = 'expense'
                         and t.deleted_at is null), 0) as total
       from daily_budget b
       join category c on c.id = b.category_id
      where b.household_id = $1 and b.day_type = $3
        and ($4::uuid is null or b.category_id = $4)
      order by c.name`,
    [householdId, date, type, categoryId],
  );
  return rows.map((r) => ({ ...r, date, day_type: type, over: Math.max(0, r.total - r.limit) }));
}
