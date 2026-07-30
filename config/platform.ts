export const PRODUCT_NAME = "Docket";
export const PRODUCT_DESCRIPTION =
  "Open-source, self-hosted customer support ticketing system.";
/** Bundled default logo — a wordmark, so it stands in only while the brand
 * name is also the default. See resolveDisplayLogoUrl in lib/settings.ts. */
export const LOGO_PATH = "/logo.png";
/** Square variant of LOGO_PATH, for spots too narrow for the wordmark. */
export const LOGO_MARK_PATH = "/logo-mark.png";

/**
 * Colour preset a fresh install starts on, and the fallback whenever a stored
 * theme id isn't recognised. Must match a key in LIGHT_THEME_VARS /
 * DARK_THEME_VARS (components/theme/theme-provider.tsx), the `:root` palette in
 * app/globals.css, and the column default on platform_settings.theme.
 */
export const DEFAULT_THEME = "ocean";

export const ADMIN_ROLE = "admin";
export const AGENT_ROLE = "agent";
