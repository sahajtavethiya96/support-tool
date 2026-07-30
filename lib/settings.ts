import { eq } from "drizzle-orm";
import { DEFAULT_THEME, LOGO_PATH, PRODUCT_NAME } from "@/config/platform";
import { platformSettings } from "@/db/schema/settings";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { storage } from "@/lib/storage";

export async function getPlatformSettings() {
  const [row] = await db
    .select()
    .from(platformSettings)
    .where(eq(platformSettings.id, "default"))
    .limit(1);
  return (
    row ?? {
      theme: DEFAULT_THEME,
      appearanceMode: "auto" as const,
      // Fresh install: only password is on until an admin explicitly enables
      // magic link/Google from /admin/appearance — matches pnpm create:admin
      // being the zero-dependency bootstrap path (no SMTP/OAuth required).
      passwordLoginEnabled: true,
      magicLinkEnabled: false,
      googleLoginEnabled: false,
      ticketEmailNotificationsEnabled: true,
      brandName: null as string | null,
      logoKey: null as string | null,
    }
  );
}

/** The configured brand name, or the PRODUCT_NAME default when unset. */
export function resolveBrandName(brandName: string | null | undefined): string {
  return brandName?.trim() ? brandName.trim() : PRODUCT_NAME;
}

/**
 * The *uploaded* logo's serving URL, or null when the admin hasn't uploaded
 * one. `absolute` prefixes the app's base URL — required for email (mirrors
 * how ticketUrl/portalUrl are built in lib/tickets/create-ticket.ts) — omit it
 * for in-app <img> tags, which only need the relative /api/files/... path.
 *
 * Use this only where "has the admin uploaded a logo?" is the actual question
 * (the /admin/appearance Upload/Replace/Remove controls). Everywhere the logo
 * is *displayed*, use resolveDisplayLogoUrl so the bundled default applies.
 */
export function resolveLogoUrl(
  logoKey: string | null | undefined,
  absolute = false
): string | null {
  if (!logoKey) {
    return null;
  }
  const path = storage.url(logoKey);
  return absolute ? `${env.NEXT_PUBLIC_APP_URL}${path}` : path;
}

/**
 * The logo to render in the UI and in emails: the uploaded one when there is
 * one, otherwise the default that ships in `public/`. Null only when neither
 * applies, in which case callers fall back to the initials/icon badge.
 *
 * The bundled default is a wordmark — it spells out PRODUCT_NAME — so it
 * stands in only while the brand name is *also* still the default. An admin
 * who renamed the platform but never uploaded a logo gets the badge rather
 * than another product's name printed across their portal and emails.
 *
 * That test goes through resolveBrandName rather than checking brandName for
 * null: a row that stores PRODUCT_NAME verbatim (what /admin/appearance saves
 * if you type the default name back in) is still the default brand, and must
 * get the default logo too.
 */
export function resolveDisplayLogoUrl(
  settings: { logoKey?: string | null; brandName?: string | null },
  absolute = false
): string | null {
  const uploaded = resolveLogoUrl(settings.logoKey, absolute);
  if (uploaded) {
    return uploaded;
  }
  if (resolveBrandName(settings.brandName) !== PRODUCT_NAME) {
    return null;
  }
  return absolute ? `${env.NEXT_PUBLIC_APP_URL}${LOGO_PATH}` : LOGO_PATH;
}

/** Brand name + absolute logo URL for outgoing emails. */
export async function getEmailBranding(): Promise<{
  productName: string;
  logoUrl: string | null;
}> {
  const settings = await getPlatformSettings();
  return {
    productName: resolveBrandName(settings.brandName),
    logoUrl: resolveDisplayLogoUrl(settings, true),
  };
}
