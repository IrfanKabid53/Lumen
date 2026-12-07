// Render an arbitrary saved state to a canvas (used by experiment comparison, diagnostics and challenges).
import { Renderer } from "../render/renderer.js";
import { derive, DEFAULT_STATE, normalise } from "./store.js";
import { W, H } from "../scenes/helpers.js";
import { metrics } from "./explain.js";

let shared = null;
export function renderState(state, { seed = 5, clock = 0, into } = {}) {
  const st = normalise({ ...DEFAULT_STATE, ...JSON.parse(JSON.stringify(state)), clipWarn: false });
  const canvas = into || (shared ||= document.createElement("canvas"));
  const r = (canvas.__r ||= new Renderer(canvas));
  const d = derive(st);
  const info = r.render({ scene: d.scene, state: st, sol: d.sol, light: d.light, clock, seed });
  return { d, info, m: metrics({ d, info, state: st }), canvas };
}
export const copyTo = (src, dst) => { dst.width = W; dst.height = H; dst.getContext("2d").drawImage(src, 0, 0); };
