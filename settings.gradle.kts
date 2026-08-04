pluginManagement {
    repositories {
        google {
            content {
                includeGroupByRegex("com\\.android.*")
                includeGroupByRegex("com\\.google.*")
                includeGroupByRegex("androidx.*")
            }
        }
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "tx-analyzer"

// ':core' is pure Kotlin/JVM -- the SMS parser and all the analytics maths live there,
// so they build and test on any machine with just a JDK.
include(":core")

// ':app' is the Android application and needs a real Android SDK installation.
// It is included only when one can be located, so that `./gradlew :core:test` still
// works in environments without the SDK (CI containers, this repo's dev sandbox).
// Point ANDROID_HOME at your SDK, or create local.properties with `sdk.dir=/path/to/sdk`.
val androidSdkLocated: Boolean =
    sequenceOf(System.getenv("ANDROID_HOME"), System.getenv("ANDROID_SDK_ROOT"))
        .any { !it.isNullOrBlank() } || file("local.properties").exists()

if (androidSdkLocated) {
    include(":app")
} else {
    logger.lifecycle(
        "[tx-analyzer] No Android SDK found (ANDROID_HOME / ANDROID_SDK_ROOT / local.properties) " +
            "- skipping the :app module. The :core module still builds and tests.",
    )
}
