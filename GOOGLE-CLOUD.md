# RAQIM — Google Cloud Run

This deployment branch preserves the application source from main. It adds a production container and upload exclusions only.

## Deploy from Cloud Shell

Select an existing Google Cloud project with billing enabled and sufficient permissions. Run:

```bash
git clone --branch google-cloud-deploy https://github.com/LamaAlk/RAQIM.git
cd RAQIM
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com
gcloud run deploy raqim --source . --region me-central2 --port 8080 --memory 1Gi --cpu 1 --min-instances 0 --max-instances 3
```

Choose public access only if the site is intended for public visitors. Cloud Run will build from the Dockerfile. Copy the resulting HTTPS URL.

## Runtime configuration

- Store the existing Gemini key in Secret Manager, then attach it as the environment variable `GEMINI_API_KEY` using the Cloud Run Variables & Secrets settings. Grant Secret Manager Secret Accessor on that secret to the runtime service account.
- Set `APP_URL` to your final HTTPS service URL if needed.
- Keep any existing Supabase connection and data; verify its configuration and authentication redirects separately before switching DNS. No database migration is performed here.
- Never commit actual API keys or local .env files.
- Public image-extraction API requests can incur Gemini charges. Verify access control and quota/rate limits before opening production access.

## Verification

Check the home page, `/api/time`, and verse extraction using an authorized test image after configuring Gemini. Review Cloud Run logs and check all existing app flows. The build has not been executed in the preparation environment. No lockfile was present on main; npm install resolves dependencies at build time. Create and commit a tested lockfile for reproducible future builds.
