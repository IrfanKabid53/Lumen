import { buildLab } from "../ui/lab.js";
import { exposureControls, lensControls, distanceControls, lightControls, wbControls, viewControls } from "../ui/panels.js";

export function mount(root) {
  const lab = buildLab(root, {
    title: "Camera simulator",
    intro: "A virtual Canon EOS 1100D. Change aperture, shutter speed or ISO and watch exposure, depth of field, motion blur and noise respond together. The panel under the picture explains every change with real numbers.",
    sceneOpen: true,
    panels: [
      { title: "Exposure", panel: exposureControls() },
      { title: "Lens & framing", panel: lensControls() },
      { title: "Distances & focus", panel: distanceControls(), open: false },
      { title: "Light", panel: lightControls(), open: false },
      { title: "White balance", panel: wbControls(), open: false },
      { title: "View & processing", panel: viewControls(), open: false },
    ],
  });
  return lab;
}
