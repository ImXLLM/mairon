// Mairon — i18n core. UI is multi-language (owner: fa + en + more later); Persian digits and RTL helpers here.
export const fa = (n) => String(n).replace('.', '٫').replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
export const en = (n) => String(n);
const LANGS = { fa: { dir: 'rtl', digits: fa }, en: { dir: 'ltr', digits: en } };
let lang = 'fa';
export const setLang = (l) => { if (LANGS[l]) lang = l; };
export const getLang = () => lang;
export const digits = (n) => LANGS[lang].digits(n);
