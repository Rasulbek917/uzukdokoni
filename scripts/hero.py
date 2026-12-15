"""Bosh sahifa bannerlari va to'plam suratlari. Uzuklar saytdagi 3D modeldan, yorug'lik Cycles bilan.
1) node scripts/render-images.mjs blender
2) blender -b --python scripts/hero.py -- <chiqish papkasi> [nom,nom] [sifat 0..1]
"""
import sys
from math import sin, cos, pi, radians
from pathlib import Path
import bpy
from mathutils import Vector, noise

root = Path(__file__).resolve().parent.parent
args = sys.argv[sys.argv.index("--") + 1:]
out = Path(args[0]).resolve()
only = args[1].split(",") if len(args) > 1 and args[1] != "all" else None
quality = float(args[2]) if len(args) > 2 else 1
out.mkdir(parents=True, exist_ok=True)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = int(160 * quality) or 1
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = .02
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 12
    scene.cycles.transmission_bounces = 10
    scene.cycles.caustics_reflective = False
    scene.cycles.caustics_refractive = False
    scene.view_settings.view_transform = "Khronos PBR Neutral"
    scene.view_settings.exposure = -.12
    scene.render.image_settings.file_format = "PNG"
    return scene


def material(name, color, rough=.5, metal=0, **extra):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    for key, value in extra.items():
        bsdf.inputs[key.replace("_", " ")].default_value = value
    return mat


GEMS = {
    "DIAMOND": ((1, 1, 1), 2.417), "ZIRCONIA": ((1, 1, 1), 2.16), "SAPPHIRE": ((.06, .13, .75), 1.77),
    "RUBY": ((.8, .02, .07), 1.77), "EMERALD": ((.02, .42, .16), 1.58),
}


def ring(name, at=(0, 0), turn=0, flat=False, lean=0, lift=0):
    """GLB ni qo'yadi. Uzuk yerda turadi yoki yotadi (flat). 1 birlik = 1 mm."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(root / ".local" / "glb" / (name + ".glb")))
    added = [o for o in bpy.data.objects if o not in before]
    for obj in added:
        if obj.type != "MESH":
            continue
        for slot in obj.material_slots:
            mat = slot.material
            code = next((k for k in GEMS if mat.name.startswith("gem-" + k)), None)
            if code:
                tint, ior = GEMS[code]
                slot.material = material("stone " + code, tint, 0, 0, Transmission_Weight=1, IOR=ior)
                for poly in obj.data.polygons:
                    poly.use_smooth = False
            elif mat.use_nodes:
                bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
                if bsdf and not bsdf.inputs["Roughness"].is_linked:
                    bsdf.inputs["Roughness"].default_value = .11
    holder = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(holder)
    for obj in added:
        if obj.parent is None:
            obj.parent = holder
    holder.rotation_mode = "XYZ"
    holder.rotation_euler = (radians(90 if flat else lean), 0, radians(turn))
    bpy.context.view_layer.update()
    low = min((o.matrix_world @ Vector(c)).z for o in added if o.type == "MESH" for c in o.bound_box)
    if not flat and not lean:
        low = min((o.matrix_world @ v.co).z for o in added if o.type == "MESH" for v in o.data.vertices)
    holder.location = (at[0], at[1], lift - low)
    return holder


def mesh(name, verts, faces, mat, smooth=True):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.materials.append(mat)
    for poly in data.polygons:
        poly.use_smooth = smooth
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def satin(color, rise=lambda x, y: 0, calm=lambda x, y: 1, size=230, steps=520, seed=0.0):
    """Atlas mato: yo'nalishi egilgan yumshoq burmalar. `calm` — uzuk turgan joyda mato tekislanadi."""
    verts, faces = [], []
    for j in range(steps + 1):
        for i in range(steps + 1):
            x, y = (i / steps - .5) * size * 2, (j / steps - .3) * size * 1.6
            bend = noise.noise(Vector((x * .011 + seed, y * .013, seed))) * 34
            along = noise.noise(Vector((x * .02, y * .02 + seed, 3 + seed))) * 12
            fold = sin((x * .55 + y * .83 + bend * 1.7) * .115) * 5.2 + sin((x * .7 + y * .6 + bend + along) * .21 + 1.3) * 2.1
            fold += noise.noise(Vector((x * .03 + seed, y * .03, 9))) * 5
            verts.append((x, y, fold * calm(x, y) + rise(x, y)))
    row = steps + 1
    for j in range(steps):
        for i in range(steps):
            a = j * row + i
            faces.append((a, a + 1, a + row + 1, a + row))
    mat = material("satin", color, .34, 0, Sheen_Weight=.5, Sheen_Roughness=.35, Specular_IOR_Level=.62, Anisotropic=.6)
    # Uzoqdagi devor: mato ortida ufq chizig'i ko'rinmasin
    mesh("backdrop", [(-900, 260, -200), (900, 260, -200), (900, 260, 500), (-900, 260, 500)], [(0, 1, 2, 3)], material("backdrop", color, .9))
    return mesh("satin", verts, faces, mat)


def stone(color, at, size, rot=0, bevel=1.2):
    """Toshdan yasalgan taglik (yengil g'adir sirt)."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=(at[0], at[1], size[2] / 2 + (at[2] if len(at) > 2 else 0)), rotation=(0, 0, radians(rot)))
    obj = bpy.context.object
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False)
    mod = obj.modifiers.new("edge", "BEVEL")
    mod.width, mod.segments = bevel, 6
    obj.data.materials.append(plaster(color))
    for poly in obj.data.polygons:
        poly.use_smooth = True
    return obj


def plaster(color):
    mat = material("plaster", color, .72)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    tex = nodes.new("ShaderNodeTexNoise")
    tex.inputs["Scale"].default_value = 1.1
    tex.inputs["Detail"].default_value = 9
    coord = nodes.new("ShaderNodeTexCoord")
    links.new(coord.outputs["Object"], tex.inputs["Vector"])
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = .11
    links.new(tex.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], nodes["Principled BSDF"].inputs["Normal"])
    return mat


def aim(obj, at, focus):
    obj.location = at
    obj.rotation_euler = (Vector(focus) - Vector(at)).to_track_quat("-Z", "Y").to_euler()


def lamp(at, focus, power, w, h, color=(1, .95, .88)):
    data = bpy.data.lights.new("lamp", "AREA")
    data.energy, data.shape, data.size, data.size_y, data.color = power, "RECTANGLE", w, h, color
    obj = bpy.data.objects.new("lamp", data)
    bpy.context.scene.collection.objects.link(obj)
    aim(obj, at, focus)


def world(color, strength):
    w = bpy.data.worlds.new("studio")
    bpy.context.scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (*color, 1)
    bg.inputs[1].default_value = strength


def studio(focus, warm=(1, .94, .86), key=1.0):
    world((1, .95, .89), .42)
    fx, fy, fz = focus
    lamp((fx - 75, fy + 35, fz + 85), focus, 150000 * key, 46, 60, warm)
    lamp((fx + 85, fy - 5, fz + 45), focus, 26000 * key, 16, 70, (1, .97, .94))
    lamp((fx + 10, fy + 95, fz + 60), focus, 52000 * key, 80, 14)
    lamp((fx - 20, fy - 90, fz + 30), focus, 5000 * key, 50, 20)


def camera(at, focus, lens, size, blur_at=None, fstop=.9):
    data = bpy.data.cameras.new("camera")
    obj = bpy.data.objects.new("camera", data)
    scene = bpy.context.scene
    scene.collection.objects.link(obj)
    scene.camera = obj
    data.lens = lens
    data.clip_end = 5000
    aim(obj, at, focus)
    data.dof.use_dof = True
    data.dof.focus_distance = (Vector(blur_at or focus) - Vector(at)).length
    data.dof.aperture_fstop = fstop * .02
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.resolution_percentage = int(100 * min(1, .35 + quality * .65))
    return obj


def shot(name, at, focus, lens, size, blur_at=None, fstop=.9):
    camera(at, focus, lens, size, blur_at, fstop)
    bpy.context.scene.render.filepath = str(out / (name + ".png"))
    bpy.ops.render.render(write_still=True)


IVORY = (.8, .73, .64)
CREAM = (.86, .8, .72)
WIDE, TALL, CARD = (2400, 1200), (1000, 1300), (1120, 1400)


def near(cx, cy, r, soft):
    def calm(x, y):
        d = ((x - cx) ** 2 + (y - cy) ** 2) ** .5
        t = max(0, min(1, (d - r) / soft))
        return .12 + .88 * t * t * (3 - 2 * t)
    return calm


def hero1():
    """Solitaire atlas mato ustida"""
    reset()
    satin(CREAM, calm=near(24, 0, 7, 34), seed=2.4)
    ring("aurelia-solitaire-yellow", (24, 0), 28, lift=-.5)
    studio((24, 0, 10))
    shot("hero-1", (4, -118, 46), (2, 0, 11), 56, WIDE, (24, 0, 18))
    shot("hero-1-m", (12, -118, 52), (24, 0, 17), 78, TALL, (24, 0, 18))


def blocks():
    ground = mesh("floor", [(-400, -300, 0), (400, -300, 0), (400, 90, 0), (-400, 90, 0)], [(0, 1, 2, 3)], plaster(IVORY))
    wall = mesh("wall", [(-400, 70, -5), (400, 70, -5), (400, 70, 300), (-400, 70, 300)], [(0, 1, 2, 3)], plaster(CREAM))
    return ground, wall


def hero2():
    """Oltin halqalar tosh tagliklarda"""
    reset()
    blocks()
    stone(CREAM, (36, 12), (44, 32, 9), -8)
    stone(IVORY, (66, 24), (30, 30, 24), 12)
    ring("imperial-girih-yellow", (30, 6), 34, lift=9)
    ring("eternity-islimi-yellow", (46, 2), -20, flat=True, lift=9)
    ring("aurelia-klassik-yellow", (66, 20), 22, lift=24)
    ring("eternity-milgrain-yellow", (12, -14), 10, flat=True)
    studio((36, 0, 16))
    shot("hero-2", (2, -150, 52), (12, 0, 24), 48, WIDE, (30, 0, 20))
    shot("hero-2-m", (26, -140, 56), (40, 0, 26), 66, TALL, (34, 0, 20))


def hero3():
    """Uch metall, uch tosh: konstruktor"""
    reset()
    satin((.86, .81, .74), calm=near(34, 2, 26, 36), seed=7.1)
    ring("majestic-zumrad-yellow", (50, -4), 26, lift=-.3)
    ring("celeste-safir-white", (30, 8), 34, lift=-.3)
    ring("amore-yurak-rose", (14, -8), 18, lift=-.3)
    studio((34, 0, 12))
    shot("hero-3", (-2, -150, 66), (0, 0, 11), 50, WIDE, (32, -4, 18))
    shot("hero-3-m", (26, -170, 80), (32, 0, 16), 68, TALL, (34, -4, 18))


def still(name, rings, cloth=CREAM, seed=0.0, focus=(0, 0, 11), blocky=False):
    reset()
    if blocky:
        blocks()
        stone(cloth, (2, 6), (40, 30, 10), 10)
        stone(IVORY, (-26, 26), (26, 26, 34), -14)
        for args in rings:
            ring(*args[:-1], **{"lift": 10, **args[-1]})
        focus = (focus[0], focus[1], focus[2] + 10)
    else:
        satin(cloth, calm=near(0, 0, 10, 34), seed=seed)
        for args in rings:
            ring(*args[:-1], **{"lift": -.4, **args[-1]})
    studio(focus)
    shot(name, (-6, -112, focus[2] + 46), focus, 98, CARD, (0, -2, focus[2] + 6))


stills = {
    "aurelia": lambda: still("aurelia", [("aurelia-oval-yellow", (0, 0), 30, {})], seed=1.2),
    "riviera": lambda: still("riviera", [("riviera-eternity-white", (-6, 2), 34, {}), ("riviera-sapfir-white", (9, -6), 12, {"flat": True})], (.7, .66, .6), 3.3, (1, 0, 9)),
    "imperial": lambda: still("imperial", [("imperial-safir-yellow", (0, 2), 30, {})], blocky=True),
    "amore": lambda: still("amore", [("amore-nur-rose", (0, 0), 24, {})], (.8, .58, .48), 5.2),
    "eternity": lambda: still("eternity", [("eternity-duet-white-yellow", (0, 0), 12, {})], seed=8.4, focus=(0, 0, 10)),
    "celeste": lambda: still("celeste", [("celeste-cushion-white", (0, 0), 28, {})], (.56, .6, .66), 11.2),
    "majestic": lambda: still("majestic", [("majestic-zumrad-yellow", (0, 0), 26, {})], (.2, .27, .19), 13.7),
    "lumiere": lambda: still("lumiere", [("lumiere-halo-yellow", (0, 2), 30, {})], blocky=True),
    "nikoh": lambda: still("nikoh", [("aurelia-klassik-yellow", (-5, 3), 32, {}), ("eternity-milgrain-yellow", (8, -6), 0, {"flat": True})], seed=15.1, focus=(1, 0, 9)),
    "unashtiruv": lambda: still("unashtiruv", [("aurelia-solitaire-white", (0, 0), 30, {})], (.82, .7, .6), 17.5),
    "erkaklar": lambda: still("erkaklar", [("imperial-girih-yellow", (0, 2), 34, {})], (.4, .32, .25), blocky=True),
    "juftlik": lambda: still("juftlik", [("amore-vada-rose", (0, 0), 14, {})], (.82, .68, .58), 21.2, (0, 0, 11)),
    "brilliant": lambda: still("brilliant", [("celeste-trio-white", (0, 0), 24, {})], (.66, .63, .59), 23.9),
    "ayollar": lambda: still("ayollar", [("celeste-tomchi-yellow", (0, 0), 26, {})], (.84, .7, .56), 27.3),
    "maxsus": lambda: still("maxsus", [("majestic-yoqut-yellow", (0, 2), 26, {})], blocky=True),
}
scenes = {"hero-1": hero1, "hero-2": hero2, "hero-3": hero3, **stills}
for name, run in scenes.items():
    if not only or name in only:
        run()
        print("TAYYOR", name, flush=True)
