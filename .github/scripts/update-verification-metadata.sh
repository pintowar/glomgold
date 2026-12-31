#!/usr/bin/env bash
# Refresh gradle/verification-metadata.xml after a Gradle dependency or plugin change.
# Uses an isolated Gradle user home (unless GRADLE_USER_HOME is already set) and ignores
# mavenLocal() so checksums match what CI resolves from remote repositories.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT_DIR"

TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/glomgold-verification.XXXXXX")"
cleanup() {
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

INIT_SCRIPT="$TMP_DIR/remove-maven-local.gradle"
cat > "$INIT_SCRIPT" <<'GRADLE'
allprojects {
    afterEvaluate {
        repositories.removeIf { repo ->
            repo instanceof org.gradle.api.artifacts.repositories.MavenArtifactRepository &&
                repo.url.scheme == "file"
        }
    }
}
GRADLE

if [[ -z "${GRADLE_USER_HOME:-}" ]]; then
  export GRADLE_USER_HOME="$TMP_DIR/gradle-home"
fi
mkdir -p "$GRADLE_USER_HOME"

GRADLE_ARGS=(--console=plain -I "$INIT_SCRIPT" --write-verification-metadata sha256)

echo "Refreshing gradle/verification-metadata.xml..."
./gradlew "${GRADLE_ARGS[@]}" --rerun-tasks \
  :glomgold-webserver:ktlintCheck \
  :glomgold-webserver:testClasses \
  :glomgold-webserver:coverageReport \
  :glomgold-webserver:shadowJar \
  :glomgold-webclient:lint \
  :glomgold-webclient:typecheck \
  :glomgold-webclient:test \
  :glomgold-webclient:npmInstall \
  "$@"

# Resolve CI-only task graphs (native reachability metadata, AOT, Playwright wiring).
./gradlew "${GRADLE_ARGS[@]}" --dry-run \
  :glomgold-webclient:e2e \
  :glomgold-webclient:playwrightInstall \
  :glomgold-webserver:nativeCompile \
  :glomgold-webserver:nativeTestCompile \
  :glomgold-webserver:optimizedDockerPushNative
if [[ -f gradle/verification-metadata.dryrun.xml ]]; then
  mv -f gradle/verification-metadata.dryrun.xml gradle/verification-metadata.xml
fi

echo "Updated gradle/verification-metadata.xml"
