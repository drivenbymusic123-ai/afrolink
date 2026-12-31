import { spawn } from "node:child_process";

const task = process.argv[2] ?? "assembleDebug";
if (!/^(assembleDebug|assembleRelease)$/.test(task)) {
  throw new Error(`Unsupported Android Gradle task: ${task}`);
}

const isWindows = process.platform === "win32";
const gradle = isWindows ? "gradlew.bat" : "./gradlew";
const child = spawn(gradle, [task], {
  cwd: new URL("../android/", import.meta.url),
  env: process.env,
  stdio: "inherit",
  shell: isWindows,
});

child.on("error", (error) => {
  console.error("Could not start the Android Gradle wrapper.", error);
  process.exitCode = 1;
});
child.on("exit", (code, signal) => {
  if (signal) {
    console.error(`Android Gradle stopped by ${signal}.`);
    process.exitCode = 1;
  } else {
    process.exitCode = code ?? 1;
  }
});
