// Get a hidden model ready in the background: compile its shaders, then upload
// one texture per frame. Its first appearance no longer freezes the game.
export async function warm(renderer,model,camera,scene){
  await renderer.compileAsync(model,camera,scene);
  const textures=new Set();
  model.traverse(part=>{
    for(const material of [part.material??[]].flat())
      for(const value of Object.values(material))if(value?.isTexture)textures.add(value);
  });
  for(const texture of textures){
    await new Promise(requestAnimationFrame);
    renderer.initTexture(texture);
  }
}
