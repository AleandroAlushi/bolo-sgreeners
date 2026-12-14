/** Regole del soprannome, uguali nel sito e nel database (check su public.profiles.nickname). */
export const NICKNAME_RE = /^[A-Za-zÀ-ÿ0-9._ -]{3,20}$/;
export const NICKNAME_HINT = "Da 3 a 20 caratteri: lettere, numeri, spazi, punto, trattino. Lo vedranno gli altri tifosi.";
/** per cercare un soprannome con ilike senza che "_" valga come "qualsiasi carattere" */
export const likeExact = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);
