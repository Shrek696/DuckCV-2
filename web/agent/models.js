// The model the design agent uses. It is downloaded from Hugging Face after a click and is
// never part of this repository. The revision is pinned, so the files cannot change.
export const MODEL_HOST = "huggingface.co";

export const MODEL = {
  name: "Qwen3.5 0.8B",
  repo: "onnx-community/Qwen3.5-0.8B-ONNX-OPT",
  revision: "9a4c21d8f724176b0a7edaaed36303044451886e",
  license: "Apache-2.0",
  megabytes: { q4f16: 603, q4: 666 },
};

// WebGPU is needed for useful speed. Half-precision support decides which files fit the GPU.
export async function checkGpu() {
  if (!navigator.gpu) return { ok: false };
  const adapter = await navigator.gpu.requestAdapter().catch(() => null);
  if (!adapter) return { ok: false };
  return { ok: true, dtype: adapter.features.has("shader-f16") ? "q4f16" : "q4" };
}
