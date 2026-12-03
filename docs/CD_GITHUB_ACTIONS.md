# Deploy Gorda Admin from GitHub Actions

A green push to `master` builds the SPA with the production environment and
publishes to the `gorda-driver` Hosting site using `firebase.hosting.json`.
Realtime Database and Storage rules are published manually.

## Set up the Firebase service account

In Google Cloud project `gorda-driver`, create a service account named
`gorda-cd`. Grant the following predefined roles for Hosting and Functions
(gen 1). Verify the actual Functions runtime and build service accounts in
Google Cloud before applying resource-level bindings.

| Role | Scope |
| --- | --- |
| `roles/firebasehosting.admin` | Project `gorda-driver` |
| `roles/cloudfunctions.developer` | Project `gorda-driver` |
| `roles/firebasedatabase.viewer` | Project `gorda-driver` |
| `roles/serviceusage.serviceUsageConsumer` | Project `gorda-driver` |
| `roles/iam.serviceAccountUser` | The service account used by the deployed functions |

Review any missing permission reported on the first deploy before adding a
binding. If Cloud Build reports missing access to a source bucket or an
Artifact Registry repository, check which service account the error names and
grant the required access on that resource. Record any additional bindings
used for the project.

Generate a JSON key for `gorda-cd`. When rotating it, update
`FIREBASE_SERVICE_ACCOUNT` in both Admin and Functions, verify the next
deploys and revoke the old key in Google Cloud.

## Configure GitHub

Create the `production` environment in the Admin repository and restrict it
to `master`. Require the `CI / test` check in branch protection.

| Environment secret | Value |
| --- | --- |
| `FIREBASE_SERVICE_ACCOUNT` | The complete, unencoded service-account JSON key |
| `ADMIN_ENV_PRODUCTION` | Multiline dotenv contents for `.env.production`, one `VUE_APP_*` assignment per line, following `.env.example` |

The browser bundle contains its `VUE_APP_*` settings. Use the file for client
configuration and keep server credentials in their server-side environments.
The Admin client sends a Firebase ID token to the API. The API completes the
WhatsApp Embedded Signup exchange using its server-side Meta app secret.
Deploy and verify both API and Functions before publishing this Admin build.
Update the secret whenever the production build settings change. The deploy
cleans up the environment file and key on completion.

## Roll back or redeploy

In the Firebase console, open **Hosting → Release history** and choose
**Rollback** on the previously working release to restore the same assets.
Alternatively, open **Actions → Deploy → Run workflow**, select `master` and
supply a known-good 40-character SHA that includes `firebase.hosting.json`.
That run uses the current `ADMIN_ENV_PRODUCTION` values. Leave the SHA blank to
deploy the current `master` commit. Use the workflow summary to identify the
requested revision and deployment result.
