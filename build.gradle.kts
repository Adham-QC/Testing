// Intentionally empty.
//
// Plugins are declared per-module (via the `libs.plugins.*` version-catalog aliases)
// rather than being pinned here with `apply false`. Declaring the Android plugins at
// the root would force Gradle to resolve their marker artifacts from Google Maven on
// *every* build -- including `./gradlew :core:test`, which otherwise needs nothing but
// Maven Central and a JDK.
