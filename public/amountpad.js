// Tombol bantu di bawah kolom nominal: 00, 000, tambah, kurang, hapus. Papan angka ponsel tidak punya + dan −,
// jadi tombol ini yang menyediakannya. Isi kolom boleh berupa hitungan ("15.000 + 3.900"); nilainya dibaca
// dengan hitungNominal().
import { formatNominal, hitungNominal, rupiah } from './format.js';

const KEYS = [
  ['00', '00', 'Tambah dua nol'],
  ['000', '000', 'Tambah tiga nol'],
  ['+', '+', 'Tambah'],
  ['-', '−', 'Kurang'],
  ['back', '⌫', 'Hapus satu angka'],
];

/**
 * Pasang tombol bantu pada satu <input> nominal. Sekaligus merapikan isinya saat diketik,
 * jadi kode form tidak perlu pemformat sendiri.
 */
export function attachAmountPad(input) {
  const pad = document.createElement('div');
  pad.className = 'amount-pad';
  pad.setAttribute('role', 'group');
  pad.setAttribute('aria-label', 'Tombol bantu nominal');
  pad.innerHTML = `<div class="amount-keys">${KEYS.map(([key, label, aria]) =>
    `<button type="button" data-key="${key}" aria-label="${aria}">${label}</button>`).join('')}</div>
    <span class="amount-total" aria-live="polite" hidden></span>`;
  (input.closest('.row') ?? input).after(pad);
  const total = pad.querySelector('.amount-total');

  const sync = () => {
    input.value = formatNominal(input.value);
    const isSum = /[+−]/.test(input.value);
    total.hidden = !isSum;
    total.textContent = isSum ? `= ${rupiah(hitungNominal(input.value))}` : '';
  };
  input.addEventListener('input', sync);

  // Jangan biarkan tombol merebut fokus, supaya papan angka ponsel tidak menutup-buka.
  pad.addEventListener('pointerdown', (e) => e.preventDefault());
  pad.addEventListener('click', (e) => {
    const key = e.target.closest('[data-key]')?.dataset.key;
    if (!key || input.readOnly || input.disabled) return;
    let v = input.value;
    // Hapus tanda hitung bila ada di ujung; kalau tidak, hapus satu angka terakhir.
    if (key === 'back') v = /[+−]\s*$/.test(v) ? v.replace(/\s*[+−]\s*$/, '') : v.replace(/\d\D*$/, '');
    else v += key;
    input.value = v;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  sync();
  return { sync };
}
