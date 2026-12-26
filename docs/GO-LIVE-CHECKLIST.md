# Go-live checklist

Items that need a person to verify or decide before real farmer data goes in.

## Infrastructure
- [ ] Supabase project in the **Mumbai (ap-south-1)** region, on the Pro plan for daily backups. Hourly dumps to S3 are on (accepted loss: up to one hour).
- [ ] The checks and drills in [AWS_ARCHITECTURE.md, section 12](AWS_ARCHITECTURE.md#12-checks-before-go-live-and-drills) are done, and alarm emails are on (`live = true`).
- [ ] `FIELD_ENCRYPTION_KEY` generated and stored in a password manager. Losing it makes stored bank numbers unreadable; rotating it needs a re-encryption script.
- [ ] `COOKIE_DOMAIN` is empty. `NODE_ENV`, `COOKIE_SECURE`, `CORS_ORIGINS`, `TRUST_PROXY_HOPS`, `SWAGGER_ENABLED` and `SEED_DEMO_DATA` are set by `deploy/server/compose.yaml`. If you add a load balancer, raise `TRUST_PROXY_HOPS` by one, or rate limits see the wrong IP.
- [ ] Optionally enable Supabase Row Level Security with no policies on these tables, so only the API's database role can read them (blocks the public anon key).

## Messaging
- [ ] SMTP sender domain has SPF, DKIM and DMARC, or sign-in codes land in spam.
- [ ] Twilio: create a **Verify** service with 6-digit codes and an API key, and set `TWILIO_ACCOUNT_SID`, `TWILIO_API_KEY_SID`, `TWILIO_API_KEY_SECRET` and `TWILIO_VERIFY_SERVICE_SID`. In Twilio, allow SMS to India only. Ask Twilio whether your account needs a DLT-registered sender for Verify, then sign in by SMS on Jio, Airtel, Vi and BSNL numbers. For farmer status SMS (`NOTIFY_FARMERS_SMS=true`), register the sender ID and the bilingual template in `apps/api/src/integrations/messaging/templates.ts` on a DLT portal first.
- [ ] Replies such as STOP: in Twilio, set the sender's incoming message webhook to `https://<website>/backend/webhooks/sms` (POST) and set `TWILIO_AUTH_TOKEN`, also if you use an API key. For WhatsApp, enter `https://<website>/backend/webhooks/whatsapp` in Meta's console, subscribe to `messages`, and set `WHATSAPP_VERIFY_TOKEN` and `WHATSAPP_APP_SECRET`. Then reply STOP from a test phone and check that the dashboard blocks messages to it.
- [ ] Calls: create an Agora project in secured mode (App ID + certificate), set `AGORA_APP_ID` and `AGORA_APP_CERTIFICATE`, then make a test call from the dashboard to a phone on mobile data and check that both sides hear each other.
- [ ] Messages from the farmer and customer rows: once Twilio SMS is set up, the server sends these texts and the call link itself. Register the call invitation (`callInviteText` in the same `templates.ts`) on the DLT portal, and ask Twilio whether free-text SMS can be delivered at all under your DLT registration.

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
