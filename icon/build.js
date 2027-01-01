/**
 * Deterministic Baku (Blender 5.3 Cycles GPU) icon studio for `files`.
 * Klein Ultramarine (#1D38BF) tactile matte ceramic folder with layered papers.
 * Outputs:
 *   - out/icon-1024.png            (full composite still)
 *   - out/layers/back.png          (warm bone ceramic floor + deep ultramarine back cover & tab)
 *   - out/layers/paper1.png        (transparent bone-white sheet for ballistic pop physics)
 *   - out/layers/paper2.png        (transparent soft periwinkle sheet for staggered flutter physics)
 *   - out/layers/front.png         (transparent Klein Ultramarine front pocket + clasp)
 */

import { Vector } from "mathutils";

const outDir = params?.out_dir;
if (!outDir) throw new Error('Pass --params \'{"out_dir":"/abs/path"}\'');

const PALETTE = {
  main: "#1D38BF",
  deep: "#122382",
  light: "#7B92F5",
  tile: "#061128",
  paper: "#FAF8F3",
};

function srgbToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
function hexToLinearRGBA(hex, alpha = 1.0) {
  const clean = hex.replace(/^#/, "");
  return [
    srgbToLinear(parseInt(clean.slice(0, 2), 16) / 255),
    srgbToLinear(parseInt(clean.slice(2, 4), 16) / 255),
    srgbToLinear(parseInt(clean.slice(4, 6), 16) / 255),
    alpha,
  ];
}
function aim(ob, target) {
  const dir = Vector(target).sub(ob.location);
  ob.rotation_euler = dir.to_track_quat("-Z", "Y").to_euler();
}
function addArea(name, loc, target, energy, color, size) {
  const d = D.lights.new(`${name}Data`, "AREA");
  d.energy = energy;
  d.color = color;
  d.shape = "RECTANGLE";
  d.size = size;
  d.size_y = size;
  const ob = D.objects.new(name, d);
  ob.location = loc;
  aim(ob, target);
  C.scene.collection.objects.link(ob);
}
function makeClay(name, hex, roughness = 0.78, subsurface = 0.1) {
  const m = D.materials.new({ name });
  m.use_nodes = true;
  const bsdf = m.node_tree.nodes.get("Principled BSDF");
  bsdf.inputs.get("Base Color").default_value = hexToLinearRGBA(hex);
  bsdf.inputs.get("Roughness").default_value = roughness;
  bsdf.inputs.get("Metallic").default_value = 0.0;
  const c = bsdf.inputs.get("Coat Weight");
  if (c) c.default_value = 0.0;
  const ss = bsdf.inputs.get("Subsurface Weight");
  if (ss) ss.default_value = subsurface;
  return m;
}
function addBox(name, { loc, scale, rot = [0, 0, 0], bevel, mat }) {
  bpy.ops.mesh.primitive_cube_add({ size: 1.0, location: loc, rotation: rot });
  const ob = C.active_object;
  ob.name = name;
  ob.scale = scale;
  bpy.ops.object.transform_apply({ location: false, rotation: false, scale: true });
  const b = ob.modifiers.new("Bevel", "BEVEL");
  b.width = bevel;
  b.segments = 6;
  b.limit_method = "ANGLE";
  ob.data.shade_smooth();
  ob.data.materials.append(mat);
  return ob;
}

async function setup({ size, samples, transparent }) {
  await ba.session.reset({ width: size, height: size, fps: 24 });
  const sc = C.scene;
  sc.render.engine = "CYCLES";
  sc.cycles.device = "GPU";
  sc.cycles.samples = samples;
  sc.cycles.use_denoising = true;
  sc.cycles.max_bounces = 6;
  sc.render.resolution_x = size;
  sc.render.resolution_y = size;
  sc.render.resolution_percentage = 100;
  sc.render.film_transparent = transparent;
  sc.view_settings.view_transform = "AgX";
  sc.view_settings.look = "AgX - Base Contrast";
  sc.view_settings.exposure = 0.05;

  const world = D.worlds.new("W");
  world.use_nodes = true;
  const bg = world.node_tree.nodes.get("Background");
  bg.inputs.get("Color").default_value = hexToLinearRGBA("#DCE6FF");
  bg.inputs.get("Strength").default_value = 0.44;
  sc.world = world;

  addArea("SoftKey", [-1.8, 1.8, 3.8], [0, 0, 0.1], 330, [0.99, 0.99, 1.0], 2.8);
  addArea("SoftFill", [2.4, -1.6, 2.4], [0, 0, 0.1], 105, [0.86, 0.93, 1.0], 3.0);

  const cd = D.cameras.new("CamData");
  cd.lens = 68;
  cd.sensor_width = 36;
  const cam = D.objects.new("Cam", cd);
  cam.location = [0.0, -0.65, 3.45];
  aim(cam, [0, 0, 0.14]);
  sc.collection.objects.link(cam);
  sc.camera = cam;

  return {
    main: makeClay("Main", PALETTE.main, 0.78, 0.12),
    deep: makeClay("Deep", PALETTE.deep, 0.8, 0.05),
    light: makeClay("Light", PALETTE.light, 0.76, 0.1),
    paper: makeClay("Paper", PALETTE.paper, 0.84, 0.04),
    floor: makeClay("Floor", PALETTE.tile, 0.92, 0.0),
  };
}

// 1. Full 1024x1024 composite still
{
  const m = await setup({ size: 1024, samples: 48, transparent: false });
  bpy.ops.mesh.primitive_plane_add({ size: 8.0, location: [0, 0, 0] });
  C.active_object.data.materials.append(m.floor);
  addBox("Back", { loc: [0, 0.04, 0.09], scale: [1.14, 0.84, 0.12], bevel: 0.055, mat: m.deep });
  addBox("Tab", { loc: [-0.28, 0.42, 0.09], scale: [0.52, 0.22, 0.12], bevel: 0.05, mat: m.deep });
  addBox("Paper1", { loc: [0.02, 0.13, 0.16], scale: [0.96, 0.72, 0.055], rot: [0, 0, -0.04], bevel: 0.022, mat: m.paper });
  addBox("Paper2", { loc: [-0.03, 0.08, 0.2], scale: [0.94, 0.68, 0.05], rot: [0, 0, 0.03], bevel: 0.02, mat: m.light });
  addBox("Front", { loc: [0, -0.06, 0.28], scale: [1.18, 0.72, 0.15], rot: [0.05, 0, 0], bevel: 0.07, mat: m.main });
  addBox("Clasp", { loc: [0, -0.06, 0.365], scale: [0.28, 0.08, 0.045], bevel: 0.022, mat: m.paper });
  C.view_layer.update();
  await ba.render.frame({ path: `${outDir}/icon-1024.png`, device: "GPU" });
}

// 2. Separate 400x400 transparent layers for real-time ballistic paper physics
{
  const m = await setup({ size: 400, samples: 36, transparent: true });
  addBox("Back", { loc: [0, 0.04, 0.09], scale: [1.14, 0.84, 0.12], bevel: 0.055, mat: m.deep });
  addBox("Tab", { loc: [-0.28, 0.42, 0.09], scale: [0.52, 0.22, 0.12], bevel: 0.05, mat: m.deep });
  C.view_layer.update();
  await ba.render.frame({ path: `${outDir}/layers/back.png`, device: "GPU" });
}
{
  const m = await setup({ size: 400, samples: 36, transparent: true });
  addBox("Paper1", { loc: [0.02, 0.13, 0.16], scale: [0.96, 0.72, 0.055], rot: [0, 0, -0.04], bevel: 0.022, mat: m.paper });
  C.view_layer.update();
  await ba.render.frame({ path: `${outDir}/layers/paper1.png`, device: "GPU" });
}
{
  const m = await setup({ size: 400, samples: 36, transparent: true });
  addBox("Paper2", { loc: [-0.03, 0.08, 0.2], scale: [0.94, 0.68, 0.05], rot: [0, 0, 0.03], bevel: 0.02, mat: m.light });
  C.view_layer.update();
  await ba.render.frame({ path: `${outDir}/layers/paper2.png`, device: "GPU" });
}
{
  const m = await setup({ size: 400, samples: 36, transparent: true });
  addBox("Front", { loc: [0, -0.06, 0.28], scale: [1.18, 0.72, 0.15], rot: [0.05, 0, 0], bevel: 0.07, mat: m.main });
  addBox("Clasp", { loc: [0, -0.06, 0.365], scale: [0.28, 0.08, 0.045], bevel: 0.022, mat: m.paper });
  C.view_layer.update();
  await ba.render.frame({ path: `${outDir}/layers/front.png`, device: "GPU" });
}

return { ok: true };
