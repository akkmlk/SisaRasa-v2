export const rupiah = (n) => 'Rp ' + Math.round(n).toLocaleString('id-ID');
export const plural = (n, word) => `${n} ${word}`;
