# Agent notes

## Releasing

Changing `version` in `package.json` is a release, and a release is not done until npm serves it.
Follow [README → Publishing](README.md#publishing) end to end in the same task:

1. Bump the version with `npm version <version> --no-git-tag-version`, test, and merge to `main`.
2. Push the `v<version>` tag on that `main` commit. Only the tag triggers `.github/workflows/publish.yml`.
3. Wait for the **Publish npm package** run to succeed and confirm `npm view librebot-tools version --prefer-online`.
4. Only then pin that exact npm version in the platform.

Never run `npm login` or `npm publish` locally. Never vendor a tarball into the platform as a substitute for an npm release.
If you cannot push the tag, stop and report the release as unpublished.
