/**
 * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. This is especially useful
 * for Docker builds.
 */
import "./src/env.js";
import { writeFileSync } from "fs";
import { join } from "path";
import { PHASE_PRODUCTION_SERVER } from "next/constants.js";

// Next loads this file more than once per build (its workers load it again).
// They inherit process.env, so keeping the value there gives them all the same version.
const buildVersion = (process.env.APP_BUILD_VERSION ??= `${Date.now()}`);

// Write version to public folder so open tabs can detect a new release
function writeVersionFile() {
  try {
    const versionData = {
      version: buildVersion,
      timestamp: Number(buildVersion),
      buildDate: new Date(Number(buildVersion)).toISOString(),
    };
    writeFileSync(
      join(process.cwd(), "public", "version.json"),
      JSON.stringify(versionData),
    );
    console.log(
      `[Build] Generated version.json: ${JSON.stringify(versionData)}`,
    );
  } catch (error) {
    console.warn("Failed to write version.json:", error);
  }
}

/** @param {string} phase @returns {import("next").NextConfig} */
export default function config(phase) {
  // `next start` serves an existing build: a new version here would never match
  // the one in the client bundle, and every page would reload forever.
  if (phase !== PHASE_PRODUCTION_SERVER) writeVersionFile();

  return {
    env: {
      NEXT_PUBLIC_APP_VERSION: buildVersion,
      NEXT_PUBLIC_BUILD_TIMESTAMP: buildVersion,
    },
  };
}
