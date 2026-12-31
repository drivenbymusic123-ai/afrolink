import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const keystore = process.env.RUNNER_TEMP
  ? path.join(process.env.RUNNER_TEMP, "afrolink-release.keystore")
  : process.env.ANDROID_KEYSTORE_PATH;
const storePassword = process.env.ANDROID_KEYSTORE_PASSWORD;
const keyAlias = process.env.ANDROID_KEY_ALIAS;
const keyPassword = process.env.ANDROID_KEY_PASSWORD;

if (!keystore || !storePassword || !keyAlias || !keyPassword) {
  throw new Error("Provide the keystore path, password, alias, and key password to configure Android release signing.");
}

const gradlePath = new URL("../android/app/build.gradle", import.meta.url);
let gradle = await readFile(gradlePath, "utf8");
if (gradle.includes("signingConfigs.release")) {
  process.exit(0);
}
if (!gradle.includes("android {") || !/buildTypes\s*\{\s*release\s*\{/.test(gradle)) {
  throw new Error("The generated Android Gradle file has an unsupported layout; release signing was not configured.");
}

gradle = gradle.replace(
  "android {",
  `android {
    signingConfigs {
        release {
            storeFile file(System.getenv("AFROLINK_KEYSTORE_PATH"))
            storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
            keyAlias System.getenv("ANDROID_KEY_ALIAS")
            keyPassword System.getenv("ANDROID_KEY_PASSWORD")
        }
    }`,
);
gradle = gradle.replace(
  /buildTypes\s*\{\s*release\s*\{/,
  (match) => `${match}\n            signingConfig signingConfigs.release`,
);
await writeFile(gradlePath, gradle);
