# Go-live checklist

Items that need a person to verify or decide before real farmer data goes in.

## Infrastructure
- [ ] Supabase project in the **Mumbai (ap-south-1)** region; daily backups / PITR on.
- [ ] `FIELD_ENCRYPTION_KEY` generated and stored in a password manager. Losing it makes stored bank numbers unreadable; rotating it needs a re-encryption script.
- [ ] Production env: `NODE_ENV=production`, `COOKIE_SECURE=true`, `COOKIE_DOMAIN=.agahani.in` if API and dashboard share a parent domain, `SWAGGER_ENABLED=false` (or protect `/api/docs`).
- [ ] `TRUST_PROXY_HOPS` matches your hosting (the dashboard proxy adds one hop; a load balancer adds another), otherwise rate limits see the wrong IP.
- [ ] `SEED_DEMO_DATA=false` in production. Demo phone numbers (90000xxxxx) are fake.
- [ ] Optionally enable Supabase Row Level Security with no policies on these tables, so only the API's database role can read them (blocks the public anon key).

## Messaging
- [ ] SMTP sender domain has SPF, DKIM and DMARC, or sign-in codes land in spam.
- [ ] Twilio: create a **Verify** service for OTPs (handles India DLT). For farmer status SMS (`NOTIFY_FARMERS_SMS=true`), register the sender ID and the bilingual template in `apps/api/src/integrations/messaging/templates.ts` on a DLT portal first.

## Legal and compliance (see the Agahani legal playbook)
- [ ] DPDP Act 2023: consent wording in the farmer wizard reviewed by counsel; a process for farmers to ask for correction or deletion.
- [ ] GI: keep `NEXT_PUBLIC_GI_AUTHORISED=false` on the website until Agahani is a registered Authorised User for Katarni rice / Mithila makhana.
- [ ] Website copy avoids restricted claim words ("fresh", "pure", "natural", "organic") per FSS Advertising & Claims Regulations, 2018. Review any copy you add.
- [ ] FSSAI licence number set in `NEXT_PUBLIC_FSSAI_LICENCE` once issued.
- [ ] Footer legal name updated once Agahani Foods Private Limited is incorporated.
- [ ] HSN codes and GST rates in Products confirmed with your CA (makhana's HSN and all GST rates are left blank on purpose).

## Data sources
- [ ] Agmarknet: get a data.gov.in API key, confirm the resource ID (`AGMARKNET_RESOURCE_ID`) and filter keys in the API console, and set each resource type's exact Agmarknet commodity name (e.g. `Bengal Gram(Gram)(Whole)`, `Arhar (Tur/Red Gram)(Whole)`, `Paddy(Dhan)(Common)`).
- [ ] Map: keep the DataMeet CC BY 4.0 attribution and verify the boundaries match Survey of India before any public display.

## People
- [ ] Add field officers in **Team** with their mobile numbers so they can sign in by SMS in the field.
- [ ] Decide who verifies assistance records (must be someone other than the person who recorded them).
