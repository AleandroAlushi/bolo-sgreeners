/**
 * Le cinque icone della barra in basso, disegnate per gli Sgreeners: il ponte del logo, il canestro,
 * il podio, la mappa di tiro e la canotta. Stesso tratto delle altre (icons.tsx).
 */
import type { ReactNode } from "react";

function Glyph({ children }: { children: ReactNode }) {
  return (
    <svg width={25} height={25} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {children}
    </svg>
  );
}

/** Home: il ponte, come nel logo. */
export const NavBridge = () => (
  <Glyph>
    <path d="M6.5 20V4M17.5 20V4M2 15.5h20" />
    <path d="M2 11.5C4 10 5.600 7.500 6.500 4.500 8.500 13 15.500 13 17.500 4.500 18.400 7.500 20 10 22 11.500" />
    <path d="M9.200 9.600v5.900M12 10.900v4.600M14.800 9.600v5.900" strokeWidth={1.1} />
  </Glyph>
);

/** Partite: tabellone, ferro e retina. */
export const NavHoop = () => (
  <Glyph>
    <path d="M3 3.500h18v10.500h-4M3 3.500V14h4" />
    <path d="M9 7h6v5" strokeWidth={1.200} />
    <path d="M9 7v5" strokeWidth={1.200} />
    <path d="M7 13.500h10" strokeWidth={2.300} />
    <path d="M8 14.500l1.400 6.500h5.200L16 14.500M10.200 14.500l3.300 6.500M13.800 14.500l-3.300 6.500" strokeWidth={1.100} />
  </Glyph>
);

/** Classifica: il podio. */
export const NavPodium = () => (
  <Glyph>
    <path d="M8.500 20.500V9h7v11.500M2 20.500v-7h6.500M15.500 12H22v8.500M2 20.500h20" />
    <path d="M12 2.800l.9 1.700 1.900.300-1.400 1.300.300 1.900-1.700-.9-1.700.9.300-1.900-1.400-1.300 1.900-.300z" strokeWidth={1.100} />
  </Glyph>
);

/** Stats: la mappa di tiro. */
export const NavShots = () => (
  <Glyph>
    <path d="M2.500 3.500h19M4.500 3.500v3.300a7.500 7.500 0 0 0 15 0V3.500" />
    <path d="M9 3.500v5.500h6V3.500" strokeWidth={1.200} />
    <circle cx={12} cy={18.600} r={1.900} fill="currentColor" stroke="none" />
    <path d="M4.300 16.300l2.600 2.600M6.900 16.300l-2.600 2.600M17.100 16.300l2.600 2.600M19.700 16.300l-2.600 2.600" strokeWidth={1.500} />
  </Glyph>
);

/** Squadra: la canotta. */
export const NavJersey = () => (
  <Glyph>
    <path d="M8.200 2.800c.2 3 1.700 4.500 3.800 4.500s3.600-1.500 3.800-4.500l2.700.7c-.4 3.600.5 6 2 7.700-.5 3.300-.4 6.400.1 9.600-5.400 1-11.800 1-17.200 0 .5-3.200.6-6.300.1-9.600 1.500-1.700 2.400-4.100 2-7.700z" />
    <path d="M10.600 12.200l1.900-1.200v6.400" />
  </Glyph>
);
