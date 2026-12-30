import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../three.js'
import {crossing,road,section} from '../route.js'
import {openness,waterMist} from '../visibility.js'
import {plume} from '../plume.js'
import {wind} from '../wind.js'

test('shelter eases at the tree line and opens up over a river',()=>{
  assert.ok(openness(200)<openness(700))
  assert.ok(openness(700)<openness(1800))
  assert.equal(openness(crossing(0)),1)
  for(let k=-24;k<=24;k++){
    const d=k*section
    assert.ok(Math.abs(openness(d-.01)-openness(d+.01))<.001)
    assert.ok(Math.abs(waterMist(d-.01)-waterMist(d+.01))<.001)
  }
})

test('automatic wind and flakes respect shelter, manual settings stay independent',()=>{
  const scene=new T.Scene(),blow=wind(T,scene)
  const s={x:0,d:200,v:0,yaw:0}
  const flakes=scene.children[0].geometry
  for(let i=0;i<60;i++)blow(s,.05,1,0,openness(s.d),.7)
  assert.ok(s.wind>0&&s.wind<.4)
  assert.equal(flakes.drawRange.count,63000)
  for(let i=0;i<60;i++)blow(s,.05,1,3,openness(s.d),1)
  assert.ok(s.wind>.65)
  assert.equal(flakes.drawRange.count,90000)
  for(let i=0;i<60;i++)blow(s,.05,1,1,1,1)
  assert.ok(Math.abs(s.wind)<.001)
})

function airAt(d){
  const scene=new T.Scene(),update=plume(T,scene)
  const s={d,x:road(d),v:0,yaw:0,rpm:950,direction:1,ignition:'off',warmth:0}
  const geometry=scene.children[0].geometry
  function tick(frames=1){
    for(let i=0;i<frames;i++)update(s,1/60,0,[])
    return geometry.instanceCount
  }
  return {s,tick,geometry,update}
}

test('cold idle emits more condensation, old vapour clears after shutdown or acceleration',()=>{
  const cold=airAt(105),warm=airAt(105)
  assert.equal(cold.tick(60),0)
  cold.s.ignition=warm.s.ignition='running'
  warm.s.warmth=1
  const coldCount=cold.tick(60),warmCount=warm.tick(60)
  assert.ok(coldCount>warmCount&&warmCount>0)
  const {place}=cold.geometry.attributes
  // Forward is -Z, so at zero yaw the tailpipe is on the +Z side.
  assert.ok(place.getZ(0)>-cold.s.d+2.1)
  cold.s.ignition='off'
  warm.s.v=22
  assert.equal(cold.tick(180),0)
  assert.equal(warm.tick(180),0)
})

test('low mist follows the water and leaves the particle buffer available for impacts',()=>{
  for(const d of [657,crossing(0)]){
    const {tick,s,geometry,update}=airAt(d)
    const n=tick()
    assert.ok(n>0&&n<=15)
    const {height,place}=geometry.attributes
    for(let i=0;i<n;i++)assert.ok(height.getY(i)<place.getW(i))
    s.d=105
    assert.equal(tick(),0)
    s.d=d
    update.burst(null,0,.4,d,0,0,400,1)
    assert.equal(tick(),place.count)
  }
})
