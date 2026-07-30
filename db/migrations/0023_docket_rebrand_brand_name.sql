-- Rebrand: "Support Tool" → "Docket" (PRODUCT_NAME in config/platform.ts).
--
-- brand_name is a white-label override; NULL means "use PRODUCT_NAME". Installs
-- that were on the default name either stored NULL (fine already) or the literal
-- old product name — what /admin/appearance and the setup wizard save if you
-- type the default name into the field. Those rows would now pin the UI to the
-- old name forever, and would also lose the bundled wordmark logo, since
-- resolveDisplayLogoUrl (lib/settings.ts) only serves it while the brand name
-- still equals PRODUCT_NAME.
--
-- Scoped to the exact old default so genuine white-label names are untouched.
UPDATE "platform_settings" SET "brand_name" = NULL
WHERE "brand_name" = 'Support Tool';
