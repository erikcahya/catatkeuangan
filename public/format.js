// Helper tampilan. Dipakai di browser dan dites dari Node.

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

/** 520000 -> "Rp 520.000" */
export function rupiah(n) {
  const v = Math.round(Math.abs(Number(n) || 0));
  return `Rp ${String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

/** "Rp 520.000" / "520.000" / "520000" -> 520000; kosong -> 0 */
export function parseRupiah(s) {
  const digits = String(s ?? '').replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

/** "15.000 + 3.900 − 2.000" -> 16900. Tanpa tanda hitung sama dengan parseRupiah; hasil di bawah nol -> 0. */
export function hitungNominal(s) {
  let total = 0;
  let sign = 1;
  for (const part of String(s ?? '').replace(/−/g, '-').split(/([+-])/)) {
    if (part === '+') sign = 1;
    else if (part === '-') sign = -1;
    else total += sign * parseRupiah(part);
  }
  return Math.max(0, total);
}

/** Rapikan isi kolom nominal: angka biasa jadi "Rp 15.000", hitungan jadi "15.000 + 3.900". */
export function formatNominal(s) {
  const text = String(s ?? '').replace(/−/g, '-');
  if (!/[+-]/.test(text)) {
    return /\d/.test(text) ? rupiah(parseRupiah(text)) : ''; // "0" tetap Rp 0 (mis. saldo kosong)
  }
  const tokens = [];
  for (const part of text.split(/([+-])/)) {
    if (part === '+' || part === '-') {
      const sign = part === '+' ? '+' : '−';
      if (!tokens.length) continue; // tanda di depan diabaikan
      if (/^[+−]$/.test(tokens.at(-1))) tokens[tokens.length - 1] = sign; // tanda berurutan: yang terakhir dipakai
      else tokens.push(sign);
    } else if (/\d/.test(part)) {
      tokens.push(rupiah(parseRupiah(part)).slice(3));
    }
  }
  // Tanpa spasi di ujung, supaya tombol hapus di papan ketik bisa membuang tanda yang terakhir.
  return tokens.join(' ');
}

/** "2026-12-16" -> "16 Des 2026" */
export function tanggal(s) {
  const [y, m, d] = s.split('-').map(Number);
  return `${d} ${BULAN[m - 1]} ${y}`;
}

/** "2026-11-28" -> "Sab, 28 Nov" */
export function hariTanggal(s) {
  const [y, m, d] = s.split('-').map(Number);
  return `${HARI[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}, ${d} ${BULAN[m - 1]}`;
}

/** Escape teks untuk disisipkan ke HTML. */
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[ch]);
}

/** "2026-12-22" -> "22 Des" */
export function tanggalPendek(s) {
  const [, m, d] = s.split('-').map(Number);
  return `${d} ${BULAN[m - 1]}`;
}

/** Selisih hari b - a untuk tanggal 'YYYY-MM-DD'. */
export function selisihHari(a, b) {
  const t = (s) => Date.UTC(...s.split('-').map((n, i) => Number(n) - (i === 1 ? 1 : 0)));
  return Math.round((t(b) - t(a)) / 86_400_000);
}

/** Rupiah singkat: 25000000 -> "Rp 25 jt", 15550000 -> "Rp 15,6 jt", 450000 -> "Rp 450 rb". */
export function rupiahSingkat(n) {
  const v = Math.abs(Number(n) || 0);
  const fmt = (x, unit) => `Rp ${String(Math.round(x * 10) / 10).replace('.', ',')} ${unit}`;
  if (v >= 1e9) return fmt(v / 1e9, 'M');
  if (v >= 1e6) return fmt(v / 1e6, 'jt');
  if (v >= 1e3) return fmt(v / 1e3, 'rb');
  return `Rp ${Math.round(v)}`;
}

/** Awal siklus `start` dan n-1 siklus sebelumnya (siklus mulai di tanggal yang sama tiap bulan). */
export function siklusTerakhir(start, n) {
  const [y, m, d] = start.split('-').map(Number);
  return Array.from({ length: n }, (_, i) => new Date(Date.UTC(y, m - 1 - i, d)).toISOString().slice(0, 10));
}

/** "2026-11-25" -> "25 Nov – 24 Des" */
export function labelSiklus(start) {
  const [y, m, d] = start.split('-').map(Number);
  const end = new Date(Date.UTC(y, m, d - 1));
  return `${d} ${BULAN[m - 1]} – ${end.getUTCDate()} ${BULAN[end.getUTCMonth()]}`;
}
