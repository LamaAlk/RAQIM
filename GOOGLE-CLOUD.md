# RAQIM Cloud launch

Deploy this branch (based on the newest main) using Cloud Run in Dammam. Keep the existing Supabase project and user IDs; do not create a second database or copy private data into public tables.

## 1. Database and login before public launch
- Back up the existing Supabase database. Review and apply supabase/cloud-launch.sql to the existing project, not a new project. It adds owner-only profile photo storage and a privacy-checked read function. It also makes current sahifa privacy govern access to older shared snapshots.
- Enable Google provider in Supabase Authentication and manual identity linking. Configure OAuth client credentials in Google Cloud and the authorized Supabase callback URL exactly as shown in the Supabase dashboard. Add the final Cloud Run HTTPS site URL to Supabase redirect allowlist and Google authorized origins as appropriate.
- Keep the old code account sign-up and password configuration unchanged. Users must sign in with their original code first, then use Account > Link Google. This adds a verified Google identity to the same account. The Google sign-in button is for already linked accounts, not new Google-only signups. Other email providers are not implemented. Do not change the administrator identity.
- Test two independent user accounts, code/password sign-in, Google linking and Google sign-in, photo upload/delete, friend lookup and read-only visit. A private sahifa must be denied even if previously public; a friends-only sahifa must be accessible only to people the owner has added. Verify no real email or private data appears in public endpoints.
- Existing Google Pages and Cloud Run are different browser origins: sign in again on Cloud Run. Sync or export unsynced device data before switching; avoid replacing saved cloud data with guest data.

## 2. Deploy
From Cloud Shell with the intended project and billing enabled, clone into a new directory:
```bash
git clone --branch cloud-launch https://github.com/LamaAlk/RAQIM.git ~/RAQIM-cloud
cd ~/RAQIM-cloud
gcloud config get-value project
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com
gcloud run deploy raqim --source . --region me-central2 --port 8080 --cpu 1 --memory 1Gi --min-instances 0 --max-instances 3 --no-allow-unauthenticated
```
Initially private for staging. Test with an authenticated request or Cloud Run proxy. After the database/OAuth tests pass and the owner approves, allow public access in Cloud Run (the app's Supabase auth remains required for private data). Do not set a Gemini API key on a publicly exposed extraction endpoint until server-side authentication, rate limits and cost controls have been implemented and tested.
No cloud deployment has been performed by this branch itself. Verify the build and deployment logs, then the final site in a browser. Cloud Run hosting does not move the Supabase database to the Dammam region.
