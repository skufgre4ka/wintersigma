import {snowcap} from './snowcap.js';

// The bonnet and front wings seen through the windshield. They are cut out of
// the exterior model, so the streetlights shade the same panels in both views.
// From the seat the paint mirrors the night sky: darker than snow, with glints.
const eye={x:-.33,lift:.105};

// Keep only the triangles in front of the windshield and above the wheels.
// Panels hidden under the bonnet would catch the light through its air vents.
function cut(T,mesh,material,inner){
  const geo=mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
  const p=geo.attributes.position,index=geo.index,faces=[];
  const keep=i=>p.getZ(i)<-.62&&p.getY(i)>.5&&p.getY(i)<1;
  const covered=i=>Math.abs(p.getX(i))<.64&&p.getZ(i)<-.7;
  const count=index?index.count:p.count;
  for(let i=0;i<count;i+=3){
    const face=[0,1,2].map(n=>index?index.getX(i+n):i+n);
    if(face.every(keep)&&(inner||!face.every(covered)))faces.push(...face);
  }
  geo.setIndex(faces);
  geo.computeBoundingBox();geo.computeBoundingSphere();
  return new T.Mesh(geo,material);
}

export function hood(T,scene){
  const root=new T.Group(),body=new T.Group(),cap=snowcap(T);
  root.add(body);scene.add(root);
  return {
    // Call before the model gets a parent: its world matrix is then car space.
    attach(model){
      model.updateMatrixWorld(true);
      const panels=['Object_12','Object_6'].map(name=>model.getObjectByName(name));
      const paint=panels[0].material.clone();
      paint.color.setRGB(.3,.32,.36);
      paint.roughness=.62;
      const coat=cap.dress(paint);
      for(const panel of panels)body.add(cut(T,panel,coat,panel===panels[0]));
      // The same snow lies on the bonnet, roof and boot of the exterior model.
      for(const panel of [...panels,model.getObjectByName('Object_14')])
        panel.material=cap.dress(panel.material,panel.matrixWorld);
      // A dark engine bay, otherwise the road shows through the air vents.
      const bay=new T.Mesh(new T.PlaneGeometry(1.3,1.1),new T.MeshBasicMaterial({color:0x050506}));
      bay.rotation.x=-Math.PI/2;bay.position.set(0,.72,-1.2);
      body.add(bay);
    },
    // The dashboard is fixed to the view, so the bonnet shares its direction.
    // The driver sits left of the centreline. The camera is slightly higher than
    // a real seat, and the lift keeps the panel above the dashboard edge.
    update(s,dir,visible,dt,snow){
      cap.update(s,dt,snow);
      root.visible=visible;
      if(!visible)return;
      root.position.set(s.x-eye.x*Math.cos(dir),0,-s.d-eye.x*Math.sin(dir));
      root.rotation.y=-dir;
      body.position.y=eye.lift+s.ride.height;
      body.rotation.set(s.ride.pitch,0,s.ride.roll);
    }
  };
}
