import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

function hasCommand(cmd, args = ["--version"]) {
  try {
    execFileSync(cmd, args, { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

const cargoArgs = ["build", "--release", "--locked", "--target", "wasm32-unknown-unknown"];
if (process.platform === "win32") {
  // Prefer self-contained GNU toolchain on Windows hosts without Visual Studio Build Tools link.exe
  try {
    const out = execFileSync("rustup", ["toolchain", "list"], { encoding: "utf8" });
    if (out.includes("stable-x86_64-pc-windows-gnu")) {
      cargoArgs.unshift("+stable-x86_64-pc-windows-gnu");
    }
  } catch {
    // Fall back to default cargo toolchain
  }
}

console.log("Running: cargo", cargoArgs.join(" "));
execFileSync("cargo", cargoArgs, { stdio: "inherit" });

let wasmBindgenBin = "wasm-bindgen";
if (!hasCommand(wasmBindgenBin)) {
  const localWin = join(".agent", "tools", "wasm-bindgen-0.2.130-x86_64-pc-windows-msvc", "wasm-bindgen.exe");
  if (existsSync(localWin)) {
    wasmBindgenBin = localWin;
  } else {
    throw new Error("wasm-bindgen 0.2.130 CLI not found on PATH or in .agent/tools/");
  }
}

mkdirSync("web/vendor", { recursive: true });
execFileSync(
  wasmBindgenBin,
  [
    "--target",
    "web",
    "--no-typescript",
    "--remove-name-section",
    "--remove-producers-section",
    "--out-dir",
    "web/vendor",
    "target/wasm32-unknown-unknown/release/duckcv.wasm",
  ],
  { stdio: "inherit" },
);
