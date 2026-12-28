/**
 * La sorpresa del mattone (brick-drop.tsx): vale per questa caricatura e solo per questa, perché la testa a strati e le
 * misure sono fatte su di lei (scripts/scene/alu.py). Se si carica una caricatura nuova, la sorpresa sparisce finché non si rifà.
 */
const BRICK_PHOTO = "staff/2026-27/aleandro-alushi-1794568404729.jpg";

export const takesBrick = (photo: string | null | undefined) => Boolean(photo?.endsWith(BRICK_PHOTO));
