"""Run with Blender -b -P tools/build-world-models.py -- <model-library> <server-resources>."""
import bpy
import json
import math
import random
import shutil
import sys
from pathlib import Path
from mathutils import Vector

library, resources = map(Path, sys.argv[sys.argv.index("--") + 1:])
public = Path(__file__).resolve().parents[1] / "public"
world = public / "models/world"
world.mkdir(parents=True, exist_ok=True)
for tier in ("game", "distant"):
    dst = public / "models" / tier
    dst.mkdir(exist_ok=True)
    for model in (library / tier).glob("*.glb"):
        shutil.copyfile(model, dst / model.name)

def material(name, color, metal=0, rough=.78, glow=False):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    for key, value in [("Base Color", (*color, 1)), ("Roughness", rough), ("Metallic", metal)]:
        b.inputs[key].default_value = value
    if glow:
        b.inputs["Emission Color"].default_value = (*color, 1)
        b.inputs["Emission Strength"].default_value = .5
    return m

def clean():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)

def box(name, pos, size, mat, bevel=.05):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    o = bpy.context.object
    o.name = name
    o.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(mat)
    if bevel:
        mod = o.modifiers.new("Edge catches", "BEVEL")
        mod.width = min(bevel,min(size)*.25)
        mod.segments = 2
        o.modifiers.new("Face normals", "WEIGHTED_NORMAL")
    return o

def puck(name, pos, radii, z, mat, sides=12):
    bpy.ops.mesh.primitive_cone_add(vertices=sides,radius1=radii[0], radius2=radii[1], depth=z,location=pos)
    o=bpy.context.object
    o.name=name
    o.data.materials.append(mat)
    return o

def export(name):
    bpy.ops.object.select_all(action="SELECT")
    bpy.context.view_layer.objects.active=bpy.context.selected_objects[0]
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.join()
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    bpy.context.object.name=name
    bpy.ops.export_scene.gltf(filepath=str(world/(name+".glb")),export_format="GLB",use_selection=True,export_yup=True)

clean()
basalt = material("Basalt",(.075,.102,.116))
edge = material("Weathered alloy",(.25,.32,.35),.52)
plate = material("Armoured ceramic",(.095,.143,.166),.28)
dark = material("Graphite",(.036,.054,.06),.32)
lamp = material("TEAM_LIGHT",(.88,.046,.054),0,.92,True)
copper = material("Service markings",(.44,.22,.07),.28)
puck("Octagonal footing",(0,0,.32),(3.9,3.55),.64,basalt,8)
puck("Command core",(0,0,1.35),(2.85,2.50),1.9,plate,8)
puck("Crown",(0,0,2.54),(2.85,2.25),.57,edge,8)
for i in range(4):
    a=math.tau*i/4
    x,y=math.cos(a),math.sin(a)
    for name,r,h,size,mat in [("Outrigger",2.95,.81,(1.75,1.30,1.15),dark),("Signal fascia",2.85,1.47,(1.25,1.04,.18),lamp)]:
        o=box(name,(x*r,y*r,h),size,mat,.16);o.rotation_euler.z=a
    o=box("Fin",(1.9*x,1.9*y,3.0),(.38,.60,1.7),plate);o.rotation_euler.z=a
puck("Antenna well",(0,0,3.08),(1.2,.92),.75,dark)
puck("Relay mast",(0,0,4.0),(.34,.22),1.65,edge)
for z,r in [(3.68,.74),(4.38,.6),(4.9,.45)]:
    puck("Antenna ring",(0,0,z),(r,r*.90),.12,lamp)
puck("Antenna tip",(0,0,5.48),(.12,.04),1.04,edge)
export("center")
clean()
box("Foot",(0,0,.12),(2,.87,.24),basalt,.11)
box("Crash barrier",(0,0,.58),(1.85,.64,.87),plate,.16)
for x in [-.74,.74]:
    box("End casting",(x,0,.51),(.28,.82,.98),edge,.10)
    box("Reflector",(x,-.418,.64),(.18,.016,.085),copper,.013)
export("wall")

# Visual debris is a deterministic set dressing, independent of the hidden pile inventory.
for index in range(3):
    clean()
    rng=random.Random(9217+index)
    options=["scrap","motor-light","cell","left-light","jet","motor-heavy","conveyor-components","traction-cell","cpu"]
    for i in range(10+2*index):
        key=options[(i+2*index)%len(options)]
        bpy.ops.import_scene.gltf(filepath=str(library/"distant"/(key+".glb")))
        objects=[o for o in bpy.context.selected_objects if o.type=="MESH"]
        bpy.ops.object.select_all(action="DESELECT")
        for o in objects: o.select_set(True)
        bpy.context.view_layer.objects.active=objects[0]
        bpy.ops.object.join()
        o=bpy.context.object
        bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
        for mod in list(o.modifiers): o.modifiers.remove(mod)
        dec=o.modifiers.new("Distant debris","DECIMATE")
        dec.ratio=.22
        bpy.ops.object.modifier_apply(modifier=dec.name)
        o.data.materials.clear()
        o.data.materials.append([edge,plate,dark,basalt,copper][(i+index)%5])
        bounds=[Vector(v) for v in o.bound_box]
        center=sum(bounds,Vector())/8
        length=max(o.dimensions)
        for v in o.data.vertices: v.co=(v.co-center)*(.90/max(length,.001))
        a=i*2.39996+rng.uniform(-.25,.25)
        radius=.70*math.sqrt(i/(9+2*index))
        o.rotation_euler=(rng.uniform(-.44,.44),rng.uniform(-.36,.36),a+rng.uniform(-.6,.6))
        o.location=(radius*math.cos(a),radius*math.sin(a),.12+.31*(1-radius/.75))
    export("pile-"+str(index+1))
    # The distant silhouette is only a few pixels high in the scout camera.
    low=bpy.context.object.modifiers.new("Far pile silhouette","DECIMATE")
    low.ratio=.18
    bpy.ops.object.modifier_apply(modifier=low.name)
    export("pile-"+str(index+1)+"-far")

# This exact triangle grid is used both by Blender and Jolt. World axes are X, height, map Y.
samples=17
step=2.5
heights=[]
for row in range(samples):
    for col in range(samples):
        x=(col-8)/8
        y=(row-8)/8
        r=min(1.,math.sqrt((x+.10*math.sin(math.pi*y))**2+(y*1.12)**2))
        heights.append(round(5.2*(.5+.5*math.cos(math.pi*r))*(1+.08*x-.10*y),4))
layout={"samples":samples,"spacing":step,"heights":heights,"centers":[[52,128],[332,256]]}
(resources/"ffa-hills.json").write_text(json.dumps(layout,separators=(",",":"))+"\n",encoding="utf-8")
(public/"ffa-terrain.js").write_text("export const terrain = "+json.dumps(layout,separators=(",",":"))+";\n",encoding="utf-8")
clean()
vertices=[((i%samples-8)*step,-(i//samples-8)*step,h) for i,h in enumerate(heights)]
faces=[]
for y in range(samples-1):
    for x in range(samples-1):
        a=y*samples+x;b=a+1;c=a+samples;d=c+1
        for face in [(a,c,b),(b,c,d)]:
            if any(heights[v]>0 for v in face): faces.append(face)
mesh=bpy.data.meshes.new("Weathered ridge")
mesh.from_pydata(vertices,[],faces)
mesh.update()
obj=bpy.data.objects.new("Terrain",mesh);bpy.context.collection.objects.link(obj)
# At zero height the soil matches the surrounding plain. Vertex colours blend across the whole slope.
soil=material("Shale", (1,1,1), 0, 1)
mesh.materials.append(soil)
paint=mesh.color_attributes.new(name="Soil",type="FLOAT_COLOR",domain="POINT")
soil_input=soil.node_tree.nodes.new("ShaderNodeVertexColor")
soil_input.layer_name=paint.name
soil.node_tree.links.new(soil_input.outputs["Color"],soil.node_tree.nodes["Principled BSDF"].inputs["Base Color"])
edge_rgb=tuple(((n/255+.055)/1.055)**2.4 for n in (42,65,73))
for i,h in enumerate(heights):
    t=min(1.,h/5.2)
    variation=.12*math.sin(i%17*.71+i//17*.38)
    peak=(.152+variation*.08,.164+variation*.055,.139+variation*.03)
    paint.data[i].color=(*[a+(b-a)*t for a,b in zip(edge_rgb,peak)],1)
for poly in mesh.polygons: poly.use_smooth=True
export("hill")
