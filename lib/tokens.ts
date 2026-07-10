import type { Token } from "@/types";

/**
 * Lives in its own module (rather than lib/contracts.ts) so both the mock
 * and real contract clients can import it without creating a circular
 * import between lib/contracts.ts and lib/contracts.soroban.ts.
 */
export const XLM_TOKEN: Token = { code: "XLM", issuer: null, decimals: 7 };

export const KNOWN_TOKENS: Token[] = [
  XLM_TOKEN,
  { code: "USDC", issuer: "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN", decimals: 7 },
];
