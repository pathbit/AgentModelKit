# Publishing

[Português (Brasil)](RELEASE.pt-BR.md) · [Español](RELEASE.es.md)

This project's package is `@pathbit/agentmodelkit`. It has its own version cycle, with code on the `main` branch and releases by tag. The workflow validates the code, tests the tarball with npm exec and publishes the same file to npmjs, GitHub Packages and GitHub Release.

How to run the published package, by pinned version, GitHub Release tarball or GitHub Packages: [installation](INSTALL.md).

## Before publishing

1. Keep code changes on `main` and confirm the CI matrix for the candidate commit.
2. Update the pinned version in the examples of `docs/INSTALL.md`, `.pt-BR.md` and `.es.md`. Run `npm run check`, `npm test` and `npm run test:package`, which checks those examples. Test the local version with the client versions you intend to support.
3. In the same commit that raises the version, remove from the guides the marks of unpublished features, such as "from the next version" and "On the `main` branch", in `README.md` and `docs/CLIENTS.md`, in all three languages. In `CHANGELOG.md` and its translations, give the version number to the entry that has none yet. No automated check covers this step, and the README ships inside the package.
4. Ask for the maintainer's explicit approval before merging a version increase in `package.json`. CI must approve the exact `main` commit before automation creates the tag.
5. Set the `NPMJS_TOKEN` secret in the AgentModelKit GitHub Actions with an npm token allowed to publish `@pathbit/agentmodelkit`. The npmjs job uses the protected `npmjs` environment.

## Tag validation and destinations

Publish stable versions in increasing order. npm updates `latest` by default on every stable publication. After publishing a new stable version, confirm that `npm view @pathbit/agentmodelkit@latest version` returns the published number. Use `npm view @pathbit/agentmodelkit@<version> dist.integrity`, with the release number, to compare that exact version with the integrity of the validated tarball. [npm dist-tag](https://docs.npmjs.com/cli/v11/commands/npm-dist-tag/).

After an approved push to `main` that raises the version, the [Automatic release tag](https://github.com/pathbit/AgentModelKit/blob/main/.github/workflows/auto-release.yml) workflow creates the tag and dispatches [Release](https://github.com/pathbit/AgentModelKit/blob/main/.github/workflows/release.yml). The workflow checks the tag commit and uses the tarball that the CI of that commit tested and stored. GitHub Packages and GitHub Release receive the same tarball with `GITHUB_TOKEN`. The release also receives `install.sh` and `install.ps1`, which CI stamps with the version and the SHA-256 of the tarball. If the files in [`.github/distribution-paths`](https://github.com/pathbit/AgentModelKit/blob/main/.github/distribution-paths) change without a version increase, the workflow fails.

To recover an existing tag, run the `Release` workflow on `main` with `tag`, `expected_commit` and `source_run_id`. Provide the tag, the original SHA and the run that holds the artifact. The workflow checks the source and reuses the validated file.

If a publication already happened, the workflow compares the integrity of the existing version with that of the tarball. If the file differs, resolve the conflict before continuing. Published versions are immutable. When a job fails after publishing to one destination, rerun the job for the same tag as soon as you fix the cause.
Before publishing to GitHub, the workflow queries npmjs without credentials and waits for the public tarball. The release confirms the stable selector and compares the declared integrity and the downloaded bytes with the CI artifact. If a newer stable version exists, rerunning an older release only validates its artifact and keeps the version that `latest` points to.

[Documentation index](README.md)
