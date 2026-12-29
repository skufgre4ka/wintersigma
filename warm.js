// Get everything ready before it is first seen, so nothing freezes the game.
// The view from the seat goes through a picture in memory (target), the one
// from outside may go straight to the screen. Each needs its own shaders.
const nextFrame=()=>new Promise(requestAnimationFrame)
const probe=9

export function warming(T,renderer,scene,camera,target){
  const speck=new T.WebGLRenderTarget(4,4,{samples:target.samples})
  const eye=new T.PerspectiveCamera(60,1,.1,400),done=new Set(),view=new T.Vector4()
  eye.layers.set(probe)

  // Draw a few parts out of sight: the GPU gets their shapes and settles how
  // to paint each material.
  function touch(model,parts){
    // The car stays out of the scene while the driver sits inside.
    let top=model
    while(top.parent)top=top.parent
    const changed=[]
    const keep=(object,name,value)=>{changed.push([object,name,object[name]]);object[name]=value}
    scene.traverse(o=>{if(o.isLight)o.layers.enable(probe)})
    for(const part of parts){
      part.layers.enable(probe);keep(part,'frustumCulled',false)
      for(let o=part;o;o=o.parent)if(!o.visible)keep(o,'visible',true)
    }
    if(top!==scene)scene.add(top)
    const before=renderer.getRenderTarget()
    renderer.setRenderTarget(speck)
    renderer.render(scene,eye)
    // And into a corner of the screen, under the dashboard.
    renderer.setRenderTarget(null)
    renderer.getViewport(view)
    renderer.setViewport(0,0,2,2);renderer.setScissor(0,0,2,2);renderer.setScissorTest(true)
    renderer.render(scene,eye)
    renderer.setScissorTest(false);renderer.setViewport(view)
    renderer.setRenderTarget(before)
    if(top!==scene)top.removeFromParent()
    for(const part of parts)part.layers.disable(probe)
    for(const [object,name,value] of changed.reverse())object[name]=value
  }

  // Takes the models in turn, a few milliseconds of work per frame.
  return async (...models)=>{
    let since=performance.now()
    const rest=async()=>{
      if(performance.now()-since<7)return
      await nextFrame();since=performance.now()
    }
    const waiting=[]
    for(const model of models)for(const output of [null,target]){
      const before=renderer.getRenderTarget()
      renderer.setRenderTarget(output)
      waiting.push(renderer.compileAsync(model,camera,scene))
      renderer.setRenderTarget(before)
      await rest()
    }
    await Promise.all(waiting)
    for(const model of models){
      const shapes=[],textures=[]
      model.traverse(part=>{
        if(!(part.isMesh||part.isPoints||part.isSprite))return
        if(!done.has(part.geometry)){done.add(part.geometry);shapes.push(part)}
        for(const material of [part.material].flat())
          for(const value of Object.values(material))
            if(value?.isTexture&&value.image&&!done.has(value)){done.add(value);textures.push(value)}
      })
      for(const texture of textures){renderer.initTexture(texture);await rest()}
      for(let i=0;i<shapes.length;i+=24){touch(model,shapes.slice(i,i+24));await rest()}
    }
  }
}
