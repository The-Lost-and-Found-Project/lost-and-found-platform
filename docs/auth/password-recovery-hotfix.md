# Password recovery hotfix

Production logs at 13:14 and 13:16 Eastern on December 7, 2026 show `pkce_code_verifier_not_found` at /auth/recovery. The existing reset email requires the same browser verifier cookie. New recovery email should use a one-time token hash delivered in a URL fragment, with manual numeric code fallback. Explicit button submission verifies recovery with Supabase; link preview GETs do not consume it. No service role or account enumeration is introduced. Existing PKCE links remain supported.

## Release sequence
1. Review and test app code, including missing/expired/used token and same-device/cross-device recovery, using a disposable account and isolated environment.
2. Deploy the app route before changing the email template.
3. Save the existing Reset Password email template for rollback in the authorized Supabase Auth dashboard (L&F only). Replace only that template with `docs/auth/recovery-email-template.html`. Disable SMTP link tracking if it rewrites or consumes links. Do not change confirmation, invite, or magic link templates.
4. Request a fresh recovery email to a controlled test account and verify link from a different browser and code fallback with separate fresh emails. Never capture or share the token, code, or password. Verify successful new password login and rejection of a replay.
5. If template verification fails, restore prior template. Existing links remain supported.
6. Ask Crissy to request a fresh email once deployed; do not reset her password on her behalf.

References: https://supabase.com/docs/guides/auth/auth-email-templates and https://supabase.com/docs/reference/javascript/auth-verifyotp.
