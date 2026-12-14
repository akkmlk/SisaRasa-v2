import nasi from '../assets/images/nasi-ayam-bakar.webp';
import bakery from '../assets/images/bakery.webp';
import produce from '../assets/images/fresh-produce.webp';
import dimsum from '../assets/images/dimsum-mie.webp';

const map = { nasi, bakery, produce, dimsum };
export const photo = (key, url) => url || map[key] || nasi;
export { nasi, bakery, produce, dimsum };
