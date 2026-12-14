# Reusable GitHub Workflows for CI/CD

This repository contains reusable GitHub Actions workflows designed to streamline the process of building, publishing,
and deploying containerized applications across your organization.

## Workflows Overview

This repository contains four main reusable workflows:

1. **Update Deployment Manifest** (`.github/workflows/update-deployment.yml`): Updates deployment manifests in a
   separate repository with new image tags.
2. **Three language-specific container build workflows**:
    - **Java** (`.github/workflows/java-docker-build-push.yml`): Builds and publishes container
      images for Java applications.
    - **Golang** (`.github/workflows/golang-docker-build-push.yml`): Builds and publishes container
      images for Go applications.
    - **Web (NodeJS)** (`.github/workflows/web-docker-build-push`): Builds and publishes Node.js container
      images for `web-base`-based applications

## Prerequisites

Before using these workflows, ensure you have:

-   **GitHub Repository**: A source code repository to build from
-   **Dockerfile**: A properly configured Dockerfile in your repository

---

For @mssfoobar, we've already configured the following, other organizations will need to set these up as well:

-   **GitHub Container Registry**: Access to ghcr.io or another container registry
-   **Deployment Repository**: A separate repository containing your deployment manifests
-   **GitHub App**: A GitHub App with appropriate permissions for updating the deployment repository
    -   `DEPLOYMENT_APP_ID`: The ID of your GitHub App used for authentication
    -   `DEPLOYMENT_APP_PRIVATE_KEY`: The private key of your GitHub App used for authentication

## Setup Instructions

### 1. Create Your Workflow File

1. Create a new file in your repository at `.github/workflows/build-deploy.yml`
2. Copy the example workflow (`dev-build-service.yml`) as a starting point
3. Customize the environment variables and triggers as needed

## Workflow Details

### Docker Build and Push Workflow

**File**: `.github/workflows/web-docker-build-push.yml`

#### Inputs

| Name            | Description                                    | Required | Default |
| --------------- | ---------------------------------------------- | -------- | ------- |
| `image_prefix`  | Container registry prefix (e.g., ghcr.io)      | Yes      | -       |
| `org_name`      | Organization name (e.g. mssfoobar)             | Yes      | -       |
| `app_name`      | Application name (e.g. gis/gis-app)            | Yes      | -       |
| `build_context` | Directory containing the Dockerfile (e.g. app) | Yes      | -       |

#### Outputs

| Name        | Description                                  |
| ----------- | -------------------------------------------- |
| `image_tag` | The full image tag that was built and pushed |

This image tag is meant to be used during the deployment manifest file update stage.

#### Behavior

This workflow:

1. Checks out your repository
2. Logs in to the container registry
3. Builds the Docker image with appropriate tags
4. Pushes the image to the registry
5. Sets additional tags (latest/latest-dev) based on trigger context

### Update Deployment Manifest Workflow

**File**: `.github/workflows/update-deployment.yml`

#### Inputs

| Name              | Description                                     | Required | Default |
| ----------------- | ----------------------------------------------- | -------- | ------- |
| `org_name`        | GitHub organization name (e.g. mssfoobar)       | Yes      | -       |
| `manifest_repo`   | Repository containing the deployment manifests  | Yes      | -       |
| `manifest_branch` | Branch in the manifest repository to update     | Yes      | -       |
| `manifest_path`   | Path to the manifest file within the repository | Yes      | -       |
| `new_image_tag`   | New image tag to be updated in the manifest     | Yes      | -       |

#### Secrets

| Name                         | Description                           | Required |
| ---------------------------- | ------------------------------------- | -------- |
| `DEPLOYMENT_APP_ID`          | GitHub App ID for deployment          | Yes      |
| `DEPLOYMENT_APP_PRIVATE_KEY` | GitHub App Private Key for deployment | Yes      |

#### Behavior

This workflow:

1. Generates a GitHub App token for authentication
2. Checks out the manifest repository
3. Updates the image tag in the manifest file
4. Commits and pushes the changes back to the manifest repository

The GitHub App is required to allow the workflow to have access to modify the manifest repository's contents. Please
ensure your GitHub App is configured to have access to modify contents the target repo.

### Android Gradle Build Workflow

**File**: `.github/workflows/android-gradle-build.yml`

Runs Gradle tasks on an Android project — the caller's repository or another one in the organization — and uploads
what they produce. It builds both an app (an APK from a flavor's GitHub Environment secrets) and a library from another
repository (for example `field-manager`'s AGIL Talk SDK).

#### Inputs

| Name                       | Description                                                               | Required | Default                   |
| -------------------------- | ------------------------------------------------------------------------- | -------- | ------------------------- |
| `org_name`                 | Organization that owns the repository to build (e.g. mssfoobar)           | Yes      | -                         |
| `repository`               | Repository name to build instead of the caller's (needs the App secrets)  | No       | caller's                  |
| `ref`                      | Branch, tag or SHA to build                                               | No       | triggering ref            |
| `working_directory`        | Directory holding the Gradle wrapper                                      | No       | `.`                       |
| `gradle_tasks`             | Space-separated Gradle tasks (e.g. `:app:assembleDevDebug`)               | Yes      | -                         |
| `environment`              | Caller's GitHub Environment to read secrets from                          | No       | -                         |
| `env_secrets`              | Space-separated secret names exported as environment variables for Gradle | No       | -                         |
| `decode_files`             | Lines of `SECRET_NAME=path`; each base64 secret is decoded to that path   | No       | -                         |
| `artifact_name`            | Artifact to upload; nothing is uploaded when empty                        | No       | -                         |
| `artifact_path`            | Paths to upload, one per line                                             | No       | -                         |
| `retention_days`           | Days to keep the artifact                                                 | No       | `7`                       |
| `cache_write_all_branches` | Save the Gradle cache from every branch, not only the default one         | No       | `false`                   |
| `java_version`             | Temurin JDK that runs Gradle                                              | No       | `21`                      |
| `runner`                   | Runner label (e.g. `arc-runner`)                                          | No       | `ubuntu-latest`           |
| `sca_scan`                 | Scan `sca_project`'s dependencies for known vulnerabilities (see below)   | No       | `false`                   |
| `sca_project`              | Gradle project to scan (e.g. `:agiltalk`); required with `sca_scan`       | No       | -                         |
| `sca_configuration`        | Configuration to scan: what ships, not the build tools                    | No       | `releaseRuntimeClasspath` |
| `sca_fail_severities`      | Severities that fail the job, comma-separated; empty reports only         | No       | `HIGH,CRITICAL`           |
| `sca_fail_unfixed`         | Also fail on findings that have no fixed version yet                      | No       | `false`                   |
| `sca_ignore_file`          | Accepted findings, relative to `working_directory`                        | No       | `.trivyignore.yaml`       |
| `sca_init_script`          | The repository's own copy of the SBOM init script, for local runs         | No       | built-in                  |

#### Secrets

| Name              | Description                                           | Required                 |
| ----------------- | ----------------------------------------------------- | ------------------------ |
| `APP_ID`          | GitHub App ID, to check out another repository        | When `repository` is set |
| `APP_PRIVATE_KEY` | GitHub App private key, to check out another repository | When `repository` is set |

Secrets named in `env_secrets` and `decode_files` are read from the job's `environment`. The caller must still pass
them with `secrets: inherit`: GitHub gives a reusable workflow an environment secret only when the caller passes it, and
otherwise it is an empty string. Passing them by name doesn't work, because this workflow doesn't declare them. An empty
secret fails the export step with its name.

#### Outputs

| Name     | Description                  |
| -------- | ---------------------------- |
| `commit` | The commit SHA that was built |

#### Behavior

This workflow:

1. Checks out the repository, with a GitHub App token when it is not the caller's
2. Sets up the JDK, the Android SDK and Gradle
3. Restores the Gradle cache (`setup-gradle`) and the Android SDK platforms and build-tools AGP downloads (`actions/cache`)
4. Exports the named secrets and decodes the named files
5. Runs the Gradle tasks and uploads the artifact
6. With `sca_scan`, scans the dependencies the project ships (see [Dependency scan](#dependency-scan))

Caches belong to the caller's repository (10 GB each) and expire after 7 days unused, so a caller that builds on
demand can add a twice-weekly `schedule` to keep them warm. Artifacts count toward the organization's storage;
caches do not.

#### Example

```yaml
jobs:
    apk:
        uses: mssfoobar/.github/.github/workflows/android-gradle-build.yml@main
        with:
            org_name: ${{ github.repository_owner }}
            environment: dev
            gradle_tasks: ":app:assembleDevDebug"
            env_secrets: "BFF_BASE_URL_DEV IAMS_ISSUER_URL_DEV"
            decode_files: "GOOGLE_SERVICES_JSON_B64=app/src/dev/google-services.json"
            artifact_name: app-dev-debug
            artifact_path: app/build/outputs/apk/**/*.apk
            runner: arc-runner
        # Without this, the dev environment's secrets reach the workflow empty.
        secrets: inherit
```

#### Dependency scan

With `sca_scan: true`, the job also checks the dependencies that `sca_project` ships for known vulnerabilities
(software composition analysis). Web services get this from ECR's image scanning. An Android library ships an `.aar`,
not an image, so it needs a scan of its own (AOH-11056).

**The tool is Trivy, run on a CycloneDX SBOM.** It's free and needs no account or credential. The organization has no
Snyk licence, and GitHub code scanning on a private repository needs GitHub Advanced Security, which it doesn't have
either. Amazon Inspector's SBOM scan returns its findings only to the job that asks, so they wouldn't join the ECR
findings anyway, and it's billed per scan. Trivy's ignore file also gives each accepted finding a reason and an expiry
date.

How it runs:

1. An init script that's part of this workflow adds a `scaSbom` task and writes a CycloneDX SBOM of
   `sca_configuration` (by default `releaseRuntimeClasspath`, which is what reaches an app) from Gradle's resolved
   dependency graph. Neither the build nor what it publishes changes. A dependency that doesn't resolve fails the step,
   because a partial SBOM would scan clean. A repository that wants to run the same script locally keeps a copy and
   names it in `sca_init_script`.
2. Trivy, a pinned release checked against its SHA-256, scans the SBOM. Its vulnerability database is cached, and only
   the default branch or a scheduled run saves it (or every branch, with `cache_write_all_branches`).
3. The job summary lists every finding and every suppressed one. The job fails on findings at `sca_fail_severities`
   (HIGH and CRITICAL by default) that have a fixed version, and with `sca_fail_unfixed` on the others too.
4. An artifact named after the project and configuration (for example `sca-agiltalk-releaseRuntimeClasspath`) holds
   the SBOM, Trivy's JSON and table reports, and the summary.

The scan runs after the Gradle tasks even when they fail, so a pull request learns both answers from one run. It needs
a Linux x64 runner. The build tools (the buildscript `classpath`, `androidLintTool`) aren't scanned: nothing of them
ships.

**Accepting a finding.** Upgrade the dependency where you can. Otherwise add the finding to `sca_ignore_file`
(`.trivyignore.yaml` in `working_directory` by default) with a `statement`, which is the reason, and an `expired_at`
date at most 90 days ahead, when someone looks at it again:

```yaml
vulnerabilities:
    - id: CVE-2026-12345
      purls:
          - pkg:maven/com.squareup.okhttp3/okhttp@4.12.0
      statement: "Not reachable: the SDK never parses untrusted URLs with HttpUrl."
      expired_at: 2027-03-01
```

Past its `expired_at`, an entry stops applying, and the finding fails the job again. An entry without a `statement`
still applies, with a warning.

**Scheduled scan.** A new vulnerability can be published against a dependency that hasn't changed, and a scan on pull
requests only misses it. Call the workflow on a schedule as well, from the default branch. On `arc-runner`, schedule
Monday to Friday only: the runners have no capacity at weekends, and GitHub cancels a job that has waited 24 hours.
GitHub tells the person who last changed the `cron` line when a scheduled run fails.

```yaml
on:
    pull_request:
    schedule:
        - cron: "30 0 * * 1-5" # 08:30 SGT, Monday to Friday

jobs:
    gradle:
        uses: mssfoobar/.github/.github/workflows/android-gradle-build.yml@<commit SHA>
        with:
            org_name: ${{ github.repository_owner }}
            working_directory: android-sdk
            gradle_tasks: ":agiltalk:testDebugUnitTest"
            sca_scan: true
            sca_project: ":agiltalk"
            runner: arc-runner
```

**Upgrading Trivy.** Change `TRIVY_VERSION` and `TRIVY_SHA256` in the "Install Trivy" step, taking both from the
release's `trivy_<version>_checksums.txt`. Don't switch to `aquasecurity/trivy-action` or `setup-trivy`: in March 2026
their tags were rewritten to steal CI secrets (GHSA-69fq-xp46-6x23).

## Example Usage

You can find examples in the `workflow-templates` folder.

### Additional Matrix Build Example

WARNING: I generated this workflow example with an LLM! It will almost certainly not work, because I believe `env`'s
can't be used inside the "with" section. Please update accordingly. I'll come back and test this when I'm free
(someday...)

Below is an example of how to use a matrix strategy for repositories containing multiple services with different
language stacks:

```yaml
name: Multi-Service Build and Deploy

on:
    push:
        branches: [main, dev]
    pull_request:
        branches: [main]
    workflow_dispatch:

env:
    ORG_NAME: your-org-name
    IMAGE_PREFIX: ghcr.io
    MANIFEST_REPO: your-org/manifests
    MANIFEST_BRANCH: main

jobs:
    # Define the service matrix
    matrix-prep:
        runs-on: ubuntu-latest
        outputs:
            services: ${{ steps.set-matrix.outputs.services }}
        steps:
            - id: set-matrix
              run: |
                  echo "services=[
                    {
                      \"name\": \"api\", 
                      \"type\": \"java\", 
                      \"context\": \"./services/java-api\",
                      \"manifest_path\": \"deployments/api/deployment.yaml\"
                    },
                    {
                      \"name\": \"frontend\", 
                      \"type\": \"nodejs\", 
                      \"context\": \"./services/nodejs-frontend\",
                      \"manifest_path\": \"deployments/frontend/deployment.yaml\"
                    },
                    {
                      \"name\": \"data-processor\", 
                      \"type\": \"python\", 
                      \"context\": \"./services/python-processor\",
                      \"manifest_path\": \"deployments/data-processor/deployment.yaml\"
                    }
                  ]" >> $GITHUB_OUTPUT

    # Build each service using the appropriate workflow
    build-images:
        needs: matrix-prep
        strategy:
            matrix:
                service: ${{ fromJSON(needs.matrix-prep.outputs.services) }}
            fail-fast: false
        name: Build ${{ matrix.service.name }}
        uses: ./.github/workflows/${{ matrix.service.type }}-build-push.yml
        with:
            image_prefix: ${{ env.IMAGE_PREFIX }}
            org_name: ${{ env.ORG_NAME }}
            app_name: ${{ matrix.service.name }}
            build_context: ${{ matrix.service.context }}

    # Update deployments for each service (on main branch or workflow_dispatch)
    update-deployments:
        needs: build-images
        if: github.ref == 'refs/heads/main' || github.event_name == 'workflow_dispatch'
        strategy:
            matrix:
                service: ${{ fromJSON(needs.matrix-prep.outputs.services) }}
            fail-fast: false
        name: Update ${{ matrix.service.name }} Deployment
        uses: ./.github/workflows/update-deployment.yml
        with:
            org_name: ${{ env.ORG_NAME }}
            manifest_repo: ${{ env.MANIFEST_REPO }}
            manifest_branch: ${{ env.MANIFEST_BRANCH }}
            manifest_path: ${{ matrix.service.manifest_path }}
            new_image_tag: ${{ needs.build-images.outputs[format('{0}_image_tag', matrix.service.name)] }}
        secrets:
            DEPLOYMENT_APP_ID: ${{ vars.DEPLOYMENT_APP_ID }}
            DEPLOYMENT_APP_PRIVATE_KEY: ${{ secrets.DEPLOYMENT_APP_PRIVATE_KEY }}
```

## NPM Lazy + Snapshot Release Pattern

Four reusable workflows for npm projects (single package or multi-package
workspaces) that follow the **lazy + snapshot release** model. The pattern:

| Branch     | Trigger    | What runs               | Dist-tag |
|------------|------------|-------------------------|----------|
| `develop`  | every push | snapshot publish        | `@alpha` |
| `*/rc`     | every push | snapshot publish        | `@next`  |
| `main`     | every push | stable publish          | `@latest`|

**Lazy version bumps**: `changeset version` (the real one, no `--snapshot`)
runs only at the actual release ceremony — manually on the rc branch before
opening the rc → main PR. develop and rc publish snapshots that mutate
package.json transiently in CI and never commit. This avoids GitHub's
anti-recursion gotcha entirely (`GITHUB_TOKEN`-authenticated pushes don't
trigger downstream workflows), so plain `GITHUB_TOKEN` is sufficient — no PAT
or App-token needed.

**Per-package detection** in `npm-snapshot-publish` ensures only packages
whose version actually changed (because a pending changeset affected them)
are published; unchanged packages are skipped.

Canonical implementation: see [mssfoobar/aa-cli](https://github.com/mssfoobar/aa-cli).

### Package manager

All three workflows that install dependencies (`npm-pr-validation`,
`npm-snapshot-publish`, `npm-stable-publish`) accept a `package-manager`
input — `npm` (default) or `pnpm`. With `pnpm`, the workflow installs pnpm
via `pnpm/action-setup`, uses `pnpm install --frozen-lockfile`, caches
`pnpm-lock.yaml`, and invokes scripts via `pnpm <script>`. The snapshot
publish reusable additionally swaps its per-package detection from reading
`package.json#workspaces` to `pnpm list -r --depth=-1 --json`, and publishes
via `pnpm --filter "./<path>" publish --no-git-checks` (path-based filter,
mirroring the npm path's `--workspace <path>`).

**Prerequisite for `pnpm`:** consumers must either declare `packageManager`
in their root `package.json` (preferred — locks the same version locally
and in CI) **or** pass `pnpm-version` to the reusable. Without one of
these, `pnpm/action-setup` errors. Example:

```json
{
  "packageManager": "pnpm@10.16.1"
}
```

`changeset-check.yml` doesn't install anything, so it has no
`package-manager` input.

### Workflows

#### `npm-pr-validation.yml`

PR-validation gate. Runs lint / format-check (both opt-in) / typecheck /
build / test from the repo root or a working directory.

```yaml
on:
  pull_request:
    branches: [develop]
jobs:
  validate:
    uses: mssfoobar/.github/.github/workflows/npm-pr-validation.yml@main
    with:
      node-version: '20'
      run-lint: true
      run-format-check: true
```

#### `changeset-check.yml`

Required check that enforces every PR carries a `.changeset/*.md` file. A PR
that ships nothing adds an empty one (`npx changeset add --empty`) as a receipt
that the release decision was made: blank, or one line saying why nothing
ships, never a restatement of the PR. Skips dependabot PRs and the
`changeset-release/*` branch automatically, and, with the opt-in
`publishable-paths` input, any PR that touches no publishable path.

A run on a dependabot PR is exempt when the push being checked came from
Dependabot or from an actor in the opt-in `automation-actors` input, a JSON
array such as `'["my-app[bot]"]'`. List a bot there when it pushes mechanical
commits onto Dependabot's branches, like a regenerated lockfile; otherwise its
push makes the check run and fail. A push by anyone else runs the check. Only
the latest push's actor counts, so list only bots that never push after a
person's commit.

```yaml
on:
  pull_request:
    branches: [develop]
jobs:
  check:
    uses: mssfoobar/.github/.github/workflows/changeset-check.yml@main
```

#### `claude-code-review.yml`

Agentic PR review. Posts **one plain PR comment** per run.

```yaml
on:
  pull_request:
    types: [opened, reopened, ready_for_review]
concurrency:
  group: pr-claude-review-${{ github.ref }}
  cancel-in-progress: true
# Required. A called workflow can only NARROW its caller's permissions, never
# widen them — so if you omit these (or set a narrower set, e.g. just
# `contents: read`), the run fails at startup with "workflow file issue"
# before any step executes.
permissions:
  contents: read
  pull-requests: write
  id-token: write
jobs:
  review:
    uses: mssfoobar/.github/.github/workflows/claude-code-review.yml@main
    with:
      runner: arc-runner        # omit for GitHub-hosted
    # Pass exactly these two — NOT `secrets: inherit`, which would hand the
    # reusable workflow every secret your repo holds (registry tokens, signing
    # keys, cloud credentials) when it needs one. Both are optional; a repo
    # that defines neither gets a clean skip-with-warning.
    secrets:
      ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
      CLAUDE_CODE_OAUTH_TOKEN: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}
```

Both gotchas above are real, not theoretical — the first shipped as a
`startup_failure` and the second as a blocking Semgrep finding
(`yaml.github-actions.security.secrets-inherit`) on the ops-hub PR that first
consumed this workflow.

Deliberate constraints, so this stays advice rather than a gate:

- **Never make it a required status check**, and it never posts a formal
  review — only a comment. It therefore cannot approve, request changes, or
  satisfy a required-approval rule. Green CI stays the merge bar.
- **Trigger on `opened` / `ready_for_review` rather than `synchronize`.** This
  is the one place we deviate from Anthropic's examples, and it is a cost
  decision, not a correctness one: a review per push is a full agentic run, and
  our runners are self-hosted. **Plain `synchronize` also means a new comment
  per push.** `use_sticky_comment: true` is set but inert: this workflow passes
  a `prompt`, which runs the action in agent mode, and agent mode creates no
  tracking comment to update — the model posts each review with
  `gh pr comment`. That is how one iams PR collected five near-duplicates.
- **The suggested trigger misses one case: a PR opened while it conflicts with
  its base.** GitHub fires no `pull_request` workflows for it, so it never sees
  `opened`. A caller that adds `synchronize` behind a "review only if no review
  exists yet" gate closes that gap without a review per push — ops-hub's caller
  does this.
- Dependabot PRs and drafts are skipped. Note the action's own `allowed_bots`
  input already defaults to "no bots", so the `if:` is a **cost** control, not
  the security control — without it the job still allocates a runner and checks
  out the repo before declining.

Otherwise this follows the upstream
[`pr-review-comprehensive`](https://github.com/anthropics/claude-code-action/blob/main/examples/pr-review-comprehensive.yml)
example: same `permissions` triple, `actions/checkout@v6` at `fetch-depth: 1`,
and the `REPO:` / `PR NUMBER:` prompt header its examples all use.

Auth resolves in order: `ANTHROPIC_API_KEY`, then `CLAUDE_CODE_OAUTH_TOKEN`,
then skip-with-warning. Both paths exist because Anthropic blocks subscription
(OAuth) access for **this** repo specifically, while OAuth works in consumer
repos. Provisioning `ANTHROPIC_API_KEY` at the org level makes every repo
behave uniformly and is the preferred end state.

Set `allow_oauth_fallback: false` in a repo where OAuth is blocked, so it skips
cleanly instead of failing red on a token it isn't allowed to use. This repo's
own caller does exactly that.

**The action refuses to run when the workflow file differs from the copy on the
default branch** — its own guard against a PR editing the workflow to exfiltrate
secrets. Two consequences, both expected:

- The PR that first adds (or later edits) the review workflow will not be
  reviewed by it. The annotation says as much: *"If you're seeing this on a PR
  when you first add a code review workflow file to your repository, this is
  normal and you should ignore this error."*
- Reviews only start on PRs opened **after** the workflow lands on the default
  branch.

**A failed review is reported on the PR.** The review comment is the agent's
last act, so a run that fails — most often at the turn cap on a large PR —
used to leave only a red check. The `report-failure` job now posts a short
comment with the run link, starting with the marker
`<!-- claude-code-review:failed -->`. The marker is a stable contract: a
caller can count it to cap retries. It fires when the review job fails **or is
cancelled inside a live run**, because a job past `timeout-minutes` concludes
`cancelled`, never `failure`. Runs cancelled as a whole (superseded by a
caller's concurrency group, or cancelled by hand) are not reported. Set
`report_failure: false` if the caller reports failures itself — **ops-hub's
caller does, with the same marker**, so bumping its pin without that input
posts two markers per failure and halves its retry budget.

One outcome ends green and is therefore **not** reported: a model that finishes
without calling `gh pr comment`. It leaves no review and no report. The
action's validation skip (a PR that edits the review workflow, or Anthropic's
token exchange refusing the run) used to end green too; the "Fail when the
review did not run" step now fails the job, so it is reported, and a retry
cannot fix it on a PR that edits the workflow until that PR merges. The report
job runs on the same `runner`, so during a runner outage it can expire unposted
too.

Inputs: `runner`, `model`, `max_turns` (default 80), `timeout_minutes`
(default 40), `review_instructions`, `allow_oauth_fallback`, `allowed_bots`,
`report_failure` (default `true`).

**Optional download cache.** Set `cache_role_arn` and `cache_bucket` to
restore Claude Code, Bun and the action's dependencies from an S3 cache
through `.github/actions/claude-code-cache` (below), instead of downloading
about 0.5 GiB a run. Leave them empty, the default, and nothing changes. The
role must only read: the review runs on PR content, and the entries are
written by a separate job in your repository that runs no PR code.

- The role's trust policy matches the *calling* repository's OIDC subject
  (`repo:<org>/<repo>:pull_request`), not this repository's.
- Each cache step has a 5-minute timeout, and neither can fail the review.
  The two executables are checked against their publishers' checksums. The
  dependency cache is not checked: a bad entry from your writer can fail the
  action's `bun install`.
- With the inputs empty the steps are skipped, but the runner still
  downloads `aws-actions/configure-aws-credentials` and this repository's
  `claude-code-cache` action (with `runs-on/cache`) at job setup, so a caller
  whose Actions allow-list lacks them fails there.

#### `.github/actions/claude-code-cache` (composite action)

Keys for, and a read-only restore of, what `anthropics/claude-code-action`
downloads on every run: the Claude Code binary, Bun, and Bun's install cache
for the action's own dependencies (about 0.5 GiB a run, measured on x64). The
versions are read from the action's checkout at the SHA you pass, and every
key is exact.

- A restored Claude Code binary is used, or even run, only once it matches
  the checksum in Claude Code's release manifest for that version and
  platform, and then reports that version. The Bun entry is the release zip,
  checked against Bun's `SHASUMS256.txt`. This catches a wrong or corrupt
  binary; the trust model still rests on the bucket's write isolation, since
  an entry's archive is extracted before any check.
- Any miss, mismatch, unreadable checksum or missing credential leaves
  `claude-path` and `bun-path` empty, so the action installs as usual. No step
  can fail the job.
- Bump `action-ref` together with the `uses:` SHA it describes. A stale one
  warns and runs cold.
- Give the reader credentials that can only read the cache prefix
  (`GetObject`, `ListBucket` on `cache/<repo>/`), produced without exporting
  them to the job's environment.

It never saves. Whatever writes the entries must run no pull request code: a
separate job on a protected branch calls it with `restore: 'false'` for the
keys and paths, installs the pinned versions under its `root` output, and
saves with `runs-on/cache/save`. The writer must run in the same repository,
on the same runner type and not in a container job, or every restore misses.

```yaml
- id: cc-cache
  uses: mssfoobar/.github/.github/actions/claude-code-cache@<sha>
  with:
    action-ref: <the claude-code-action SHA below>
    bucket: my-ci-cache
    aws-access-key-id: ${{ steps.aws.outputs.aws-access-key-id }}
    aws-secret-access-key: ${{ steps.aws.outputs.aws-secret-access-key }}
    aws-session-token: ${{ steps.aws.outputs.aws-session-token }}
- uses: anthropics/claude-code-action@<sha>
  with:
    path_to_claude_code_executable: ${{ steps.cc-cache.outputs.claude-path }}
    path_to_bun_executable: ${{ steps.cc-cache.outputs.bun-path }}
```

#### `npm-snapshot-publish.yml`

Publishes a snapshot version on every push to develop or `*/rc`. Mutates
package.json transiently via `changeset version --snapshot=<tag>.<run_number>`,
then publishes only packages whose version actually changed. Versions look
like `0.1.0-alpha.123` (paired with `prereleaseTemplate: "{tag}"` in
`.changeset/config.json`).

```yaml
on:
  push:
    branches: [develop, '*/rc']
jobs:
  publish-alpha:
    if: github.ref == 'refs/heads/develop'
    uses: mssfoobar/.github/.github/workflows/npm-snapshot-publish.yml@main
    with:
      tag: alpha
      scope: '@mssfoobar'

  publish-rc:
    if: endsWith(github.ref, '/rc')
    uses: mssfoobar/.github/.github/workflows/npm-snapshot-publish.yml@main
    with:
      tag: rc
      scope: '@mssfoobar'
```

For a pnpm consumer, add `package-manager: pnpm` to each job's `with:`
block:

```yaml
  publish-alpha:
    if: github.ref == 'refs/heads/develop'
    uses: mssfoobar/.github/.github/workflows/npm-snapshot-publish.yml@main
    with:
      tag: alpha
      scope: '@mssfoobar'
      package-manager: pnpm
```

(Pin the pnpm version via `package.json#packageManager` in the consumer
— see [Package manager](#package-manager) above.)

The consuming repo doesn't need to define a `release:<tag>` script — this
workflow runs `changeset version --snapshot=<tag>.<run_number>` itself,
detects which packages got bumped, and publishes them directly.

**Content gate (`skip-unchanged-content: true`).** A pending changeset bumps
its package on every run, so without the gate each push republishes it. With
the gate, a bumped package publishes only when its files, or a workspace
dependency's, changed since a base commit. The base is the previous push
(`github.event.before`) unless the caller passes `content-base-sha`.

Pass `content-base-sha` whenever a run can be cancelled or can fail, which
includes any caller that queues runs with a `concurrency` group: GitHub keeps
one waiting run per group and cancels the older one. A push whose run never
published is then the base of the next run, and the package it changed is
skipped by every run after it. Pass the head commit of the last run that
published successfully, so the next run covers everything since. Pass forty
zeros when no such commit is known: every bumped package then publishes.

#### `npm-stable-publish.yml`

Publishes the stable release on push to main, after the rc → main PR has
merged with a real `changeset version` commit baked in. Uses
`changesets/action@v2` in publish mode — idempotent, only publishes
packages whose version isn't already on the registry, creates a GitHub
Release per published package. The caller must use `@changesets/cli` 3:
the action refuses CLI 2. A caller on CLI 2 stays pinned to a commit of
this workflow from before the move to v2. CLI 3 also needs Node ^22.11
(the `node-version` default), npm >= 10.9 or pnpm >= 10.

```yaml
on:
  push:
    branches: [main]
jobs:
  publish:
    # Pin by commit, not @main: a change here then reaches you only when
    # you re-pin.
    uses: mssfoobar/.github/.github/workflows/npm-stable-publish.yml@<commit sha>
    with:
      scope: '@mssfoobar'
```

The consuming repo must define `release:stable`. Use `changeset publish`
— **not** `npm publish --workspaces` or `pnpm publish -r`. `changesets/
action@v2` reads what got published from the file `changeset publish`
writes to `$CHANGESETS_OUTPUT`, and creates the matching tags and GitHub
Releases from it. The other commands publish successfully but write no
such file, so the action warns and produces no tags or Releases.

```json
{
  "scripts": {
    "release:stable": "changeset publish"
  }
}
```

`changeset publish` works for both npm and pnpm consumers — it calls
`npm publish` per workspace internally. Crucially, `changeset version`
(run on the rc branch before opening the rc → main PR) normalises any
`workspace:*` / `workspace:^` dep ranges to concrete versions, so
`changeset publish` doesn't need pnpm's runtime rewriting.

### Required `.changeset/config.json` block

```json
{
  "snapshot": {
    "useCalculatedVersion": true,
    "prereleaseTemplate": "{tag}"
  }
}
```

`useCalculatedVersion: true` makes the snapshot reflect the natural
next-version trajectory (`0.1.0-alpha.123` rather than `0.0.0-alpha.123`).
`prereleaseTemplate: "{tag}"` is a passthrough — the snapshot id from the
CLI becomes the entire prerelease portion.

### Branch protection — required checks

On the integration branch (typically `develop`):
- `validate` (from `npm-pr-validation.yml`)
- `check` (from `changeset-check.yml`)

On main:
- `validate` only (`check` only fires on PRs into develop).

No bypass actors needed — nothing CI-driven pushes to a protected branch.

### When to use the eager pattern instead

`npm-changeset-release.yml` and `monorepo-changeset-release.yml` (also in
this repo) use the older **eager-bump** pattern: every push to the watched
branch consumes pending changesets and commits a version bump back to the
branch. They require a GitHub App with branch-protection bypass to push
through ruleset gating. Use them when:

- You want each commit on develop tied to a specific deterministic version
  (rather than internal testers tracking `@alpha`).
- The team prefers the eager-bump audit trail over the lazy ceremony.

The lazy + snapshot pattern is the recommended default for new npm
projects. See [aa-cli's git history](https://github.com/mssfoobar/aa-cli/pulls?q=AOH-7029)
for the journey of trade-offs that led to it.

## Troubleshooting

Common issues and solutions:

-   **Authentication Errors**: Ensure your GitHub App has the correct permissions and is installed on the target
    repositories
-   **Manifest Not Found**: Verify the path to your manifest file is correct
-   **Build Failures**: Check your Dockerfile and build context are properly configured
-   **Deployment Not Triggered**: Verify the branch conditions match your intended workflow
