import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../three.js'
import {looseSnow} from '../forest.js'
import {snowBanks,snowChunks,catchSnow} from '../banks.js'
import {shafts} from '../shafts.js'

test('only an exposed upwind spruce in front can shed snow, including with engine off',()=>{
  const trees=[[{x:-10,d:20,w:4,h:12,y:0},{x:9,d:19,w:4,h:12,y:0},
    {x:-40,d:15,w:8,h:20,y:0},{x:-9,d:-18,w:6,h:10,y:0}]]
  const s={x:0,d:0,yaw:0,v:0,wind:0,nextFall:0,ignition:'off'}
  const release=()=>looseSnow(s,trees,.016,()=>0)
  assert.equal(release(),undefined)
  s.wind=1
  const bough=release()
  assert.equal(bough.x,-9)
  assert.equal(bough.d,20)
  assert.equal(release(),undefined)
  s.nextFall=0
  assert.equal(release(),undefined)
  s.wind=-1;s.nextFall=0
  assert.equal(release().x,8)
})

test('snow can hit the moving windshield or bounce off the hood but misses to the side',()=>{
  const hit=catchSnow(.35,2.1,1.3,.35,-.3,1)
  assert.equal(hit.across,.5)
  assert.ok(hit.down>0&&hit.down<1)
  assert.ok(catchSnow(0,1.6,1,0,1,.6).hood)
  assert.equal(catchSnow(-1,1,1.2,-1,.3,1),undefined)
  assert.equal(catchSnow(.1,.2,1.2,.1,.2,.4),undefined)
})

test('a snow release lands once, then clears the existing chunk buffer',()=>{
  const scene=new T.Scene(),chunks=snowChunks(T,scene,snowBanks())
  const s={x:0,d:0,yaw:0,wind:1,shed:{x:-9,d:20,y:4,side:-1}}
  let landed=0
  for(let i=0;i<200;i++){
    chunks(s,1/60)
    if(i===0)assert.equal(scene.children[0].count,24)
    if(s.branchDust){landed++;s.branchDust=null}
    s.shed=null
  }
  assert.equal(landed,1)
  assert.equal(scene.children[0].visible,false)
})

test('one depth-tested batch follows beam switches and live oncoming lenses',()=>{
  const scene=new T.Scene()
  scene.fog=new T.FogExp2(0x282828,.017)
  const update=shafts(T,scene)
  const beams=[-1,1].map(side=>{
    const beam=new T.SpotLight()
    beam.position.set(.56*side,.67,-2)
    beam.target.position.set(side,0,-22)
    return beam
  })
  const oncoming=new T.SpotLight(0xffcc88,0)
  const s={beams,oncoming}
  update(s,0,false)
  assert.equal(scene.children.length,1)
  const {geometry,material}=scene.children[0]
  assert.ok(material.depthTest&&!material.depthWrite)
  const base=geometry.instanceCount
  const {start,tint}=material.uniforms
  const low=start.value[0].w,clear=tint.value[0].w
  const halo=new T.Object3D(),dead=new T.Object3D()
  halo.position.set(1,2,-18);dead.visible=false
  oncoming.intensity=30
  oncoming.userData={glow:.9,lenses:[{halo},{halo:dead}]}
  update(s,1,true)
  assert.equal(geometry.instanceCount,base*1.5)
  assert.ok(start.value[0].w>low&&tint.value[0].w>clear)
  assert.equal(start.value[2].z,-18)
  dead.visible=true
  update(s,.5,false)
  assert.equal(geometry.instanceCount,base*2)
  oncoming.intensity=0
  update(s,0,false)
  assert.equal(geometry.instanceCount,base)
})
