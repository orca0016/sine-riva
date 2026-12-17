import { execSync } from "node:child_process";
import { existsSync } from "node:fs";

if (!existsSync("android/app/src/main/java/app/cineriva/mobile/NativePlayerPlugin.java")) {
  throw new Error("Missing native Android player source");
}
execSync("npx next build", {
  stdio: "inherit",
  env: { ...process.env, CAPACITOR_BUILD: "true" },
});
if (!existsSync("out/index.html")) throw new Error("Missing static export");
execSync("npx cap sync android", { stdio: "inherit" });