import { execSync } from "child_process";
import fs from "fs";
import path from "path";

const deployUrl = "https://www.fist-o.com/fisto_crm/deploy.php";
const deployToken = "fisto_crm_9f3a7c2e8b1d4a609e5c3f8a1b7d2e4c9a0f5b3d8e1c6a4b";

const distDir = path.resolve("dist");
const zipPath = path.resolve("dist.zip");

if (!fs.existsSync(distDir)) {
  console.error("dist/ folder not found. Run npm run build first.");
  process.exit(1);
}

if (fs.existsSync(zipPath)) {
  fs.unlinkSync(zipPath);
}

console.log("Zipping dist/...");
if (process.platform === "win32") {
  execSync(
    `powershell -NoProfile -Command "Compress-Archive -Path '${distDir}\\*' -DestinationPath '${zipPath}' -Force"`,
    { stdio: "inherit" }
  );
} else {
  execSync(`cd "${distDir}" && zip -r "${zipPath}" .`, { stdio: "inherit" });
}

console.log(`Uploading to ${deployUrl}...`);
const form = new FormData();
const fileBuffer = fs.readFileSync(zipPath);
form.append("bundle", new Blob([fileBuffer], { type: "application/zip" }), "dist.zip");

const res = await fetch(deployUrl, {
  method: "POST",
  headers: {
    "X-Deploy-Token": deployToken,
  },
  body: form,
});

const text = await res.text();
if (fs.existsSync(zipPath)) {
  fs.unlinkSync(zipPath);
}

if (!res.ok) {
  console.error(`Deploy failed (${res.status}):`, text);
  process.exit(1);
}

console.log("Deploy response:", text);

