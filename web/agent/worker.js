// Runs the language model on the GPU, away from the page. It has no access to the CV.
import {
  AutoModelForCausalLM,
  AutoTokenizer,
  LogitsProcessor,
  LogitsProcessorList,
  env,
} from "../vendor/transformers.min.js";
import { MODEL_CACHE } from "../state/storage.js";

const vendor = new URL("../vendor/", import.meta.url).href;
env.allowLocalModels = false;
env.useWasmCache = false;
env.cacheKey = MODEL_CACHE;
// Without this, ONNX Runtime would be fetched from a CDN.
env.backends.onnx.wasm.wasmPaths = {
  mjs: `${vendor}ort-wasm-simd-threaded.asyncify.mjs`,
  wasm: `${vendor}ort-wasm-simd-threaded.asyncify.wasm`,
};
env.backends.onnx.wasm.numThreads = 1;

let tokenizer;
let model;

async function load({ repo, revision, dtype }) {
  const files = new Map();
  const progress_callback = ({ status, file, loaded, total }) => {
    if (status !== "progress") return;
    files.set(file, { loaded, total });
    let sum = 0;
    for (const f of files.values()) sum += f.loaded;
    postMessage({ progress: sum });
  };
  tokenizer = await AutoTokenizer.from_pretrained(repo, { revision, progress_callback });
  model = await AutoModelForCausalLM.from_pretrained(repo, { revision, dtype, device: "webgpu", progress_callback });
}

// Limits the model to a chain of pieces (see answerPieces in schema.js). At every step only
// the tokens that continue an allowed text keep their score.
class OnlyThesePieces extends LogitsProcessor {
  constructor(pieces, promptLength) {
    super();
    this.promptLength = promptLength;
    this.pieces = pieces.map((texts) => texts.map((text) => tokenizer.encode(text, { add_special_tokens: false })));
    this.end = [model.generation_config.eos_token_id].flat().map(Number);
  }

  nextTokens(written) {
    let rest = written;
    for (const options of this.pieces) {
      const done = options.find((option) => option.length <= rest.length && option.every((id, i) => id === rest[i]));
      if (done) {
        rest = rest.slice(done.length);
        continue;
      }
      return options.filter((option) => rest.every((id, i) => id === option[i])).map((option) => option[rest.length]);
    }
    return this.end;
  }

  _call(inputIds, logits) {
    const allowed = new Set(this.nextTokens(inputIds[0].slice(this.promptLength).map(Number)));
    const scores = logits.data;
    const kept = [...allowed].map((id) => [id, scores[id]]);
    scores.fill(-Infinity);
    for (const [id, score] of kept) scores[id] = score;
    return logits;
  }
}

async function generate(messages, pieces) {
  const inputs = tokenizer.apply_chat_template(messages, {
    add_generation_prompt: true,
    return_dict: true,
    enable_thinking: false,
  });
  const promptLength = inputs.input_ids.dims.at(-1);
  const logits_processor = new LogitsProcessorList();
  logits_processor.push(new OnlyThesePieces(pieces, promptLength));
  const output = await model.generate({
    ...inputs,
    logits_processor,
    max_new_tokens: 200,
    do_sample: true,
    temperature: 0.7,
    top_k: 20,
  });
  const answer = output.slice(null, [promptLength, null]);
  return tokenizer.batch_decode(answer, { skip_special_tokens: true })[0];
}

const operations = { load, generate };

self.onmessage = async ({ data: { id, name, args } }) => {
  try {
    postMessage({ id, value: (await operations[name](...args)) ?? null });
  } catch (error) {
    postMessage({ id, error: error?.message ?? String(error) });
  }
};
