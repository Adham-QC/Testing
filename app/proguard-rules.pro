# SQLCipher loads its implementation through JNI, so R8 cannot see the references.
-keep class net.zetetic.database.** { *; }
-keep class net.sqlcipher.** { *; }

# Room generates implementations that are looked up reflectively at runtime.
-keep class * extends androidx.room.RoomDatabase { <init>(); }
-dontwarn androidx.room.paging.**

# Keep the parse rule ids readable in diagnostics.
-keepclassmembers class com.adham.txanalyzer.core.parse.ParseRule { *; }
