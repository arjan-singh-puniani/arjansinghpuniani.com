export async function visibleSurface(page,id,inset=120,preferTop=false) {
  return page.evaluate(async ({id,inset,preferTop}) => {
    const T = await import("/hospitalsim/vendor/build/three.module.js");
    const lab = window.motorcycleLab;
    const part = lab.parts.get(id);
    const bike = lab.parts.get("frame").group.parent;
    bike.updateMatrixWorld(true);
    const rect = lab.renderer.domElement.getBoundingClientRect();
    const ray = new T.Raycaster();
    let highest = null;
    for (const mesh of part.meshes) {
      const geometry = mesh.geometry,position = geometry.attributes.position;
      const count = geometry.index?.count ?? position.count;
      const step = Math.max(3,Math.floor(count / 450) * 3);
      for (let index = 0; index < count; index += step) {
        const point = new T.Vector3();
        for (let j = 0; j < 3; j++) point.add(new T.Vector3().fromBufferAttribute(position,geometry.index ? geometry.index.getX(index + j) : index + j));
        point.multiplyScalar(1/3).applyMatrix4(mesh.matrixWorld).project(lab.camera);
        const x = rect.x + (point.x + 1) * rect.width / 2,y = rect.y + (1 - point.y) * rect.height / 2;
        if (x < rect.x + 12 || x > rect.right - 12 || y < rect.y + inset || y > rect.bottom - inset) continue;
        ray.setFromCamera(new T.Vector2(point.x,point.y),lab.camera);
        if (ray.intersectObject(bike,true)[0]?.object.userData.assembly === id) {
          if (!preferTop) return {x,y};
          if (!highest || y < highest.y) highest = {x,y};
        }
      }
    }
    return highest;
  },{id,inset,preferTop});
}
