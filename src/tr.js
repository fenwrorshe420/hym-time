// Јазик: на /en/ страниците js/en.js (го прави npm run build од src/en.mjs) го полни window.EN; инаку останува македонскиот текст
const EN = globalThis.EN;
export const english = !!EN;
export const tr = (s) => (EN && EN[s]) || s;
