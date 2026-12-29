import test from 'node:test'
import assert from 'node:assert/strict'
import {step as arcade} from '../arcade.js'
import {step as rwd} from '../rwd.js'
import {step as drift} from '../drift.js'
import {contact,sample,strip} from '../snowpack.js'
import {roadForces,suspension} from '../ride.js'
import {wake,fogDensity} from '../visibility.js'
import {road} from '../route.js'

const h=1/120
const pedals={drive:1,gas:0,brake:0,hand:0,steer:0}
function car(d,offset=2.5,v=18){
  return {d,x:road(d)+offset,yaw:Math.atan(road(d+.5)-road(d-.5)),v,slip:0,direction:1,handPressure:0,rpm:2600}
}
function advance(s,step,cover,input){
  const before=s.v
  contact(s,cover)
  step(s,input,h,1,cover)
  roadForces(s,input,h,before)
  suspension(s,h,before)
}

test('the first dark patch in the right lane is ice at the tyres',()=>{
  const s=car(43)
  const p=contact(s,'snow')
  assert.ok(sample(strip(43),2.5).ice>.6)
  assert.ok(p.ice>.5 && p.grip<.78)
  assert.equal(contact(car(43,-2.5),'snow').ice,0)
  assert.ok(contact(car(116),'snow').ridge>.5)
  assert.equal(contact(car(84,-9),'snow').depth,0)
})

test('snow under only the right wheels pulls right, with the opposite effect on the left',()=>{
  for(const sign of [-1,1]){
    const s=car(0,4.14*sign)
    contact(s,'snow')
    assert.ok(s.road.drag*sign>.5)
    const yaw=s.yaw
    roadForces(s,pedals,h,s.v)
    assert.ok((s.yaw-yaw)*sign>0)
  }
})

test('gravity opposes ascent, reverses in reverse, and does not start a parked car',()=>{
  for(const [d,sign] of [[1389,-1],[371,1]]){
    for(const dir of [1,-1]){
      const s=car(d)
      s.direction=dir
      contact(s,'snow')
      s.road.ridge=0
      roadForces(s,pedals,h,18)
      assert.ok((s.v-18)*sign*dir>0)
      s.v=0
      roadForces(s,pedals,h,0)
      assert.equal(s.v,0)
    }
  }
})

test('strong wind displaces a moving car, not a stopped car',()=>{
  for(const v of [0,25]){
    const still=car(0,2.5,v),gust={...still,wind:1.55}
    for(const s of [still,gust]){
      contact(s,'snow')
      roadForces(s,pedals,h,v)
    }
    if(v)assert.ok(gust.x>still.x)
    else assert.equal(gust.x,still.x)
  }
})

for(const step of [arcade,rwd,drift]){
  test('ice increases stopping distance in '+(step===arcade?'arcade':step===rwd?'RWD':'drift'),()=>{
    const stop=cover=>{
      const s=car(620)
      let dist=0
      for(let j=0;j<1800&&s.v>0;j++){
        // Keep the test centred on the road to isolate braking from shoulder drag.
        s.x=road(s.d)+2.5
        s.yaw=car(s.d).yaw
        advance(s,step,cover,{...pedals,brake:1})
        dist+=s.v*h
        assert.ok(Number.isFinite(s.head.look)&&Math.abs(s.ride.pitch)<.1)
      }
      assert.equal(s.v,0)
      return dist
    }
    assert.ok(stop('ice')>1.3*stop('snow'))
  })
}
test('spray follows the passing car, decays, and stays off for parked traffic',()=>{
  const s=car(80),other={d:74,dir:-1,speed:17,lane:-2.3}
  const hit=wake(s,[other],.08,1,'slush')
  assert.ok(hit.strength>0&&hit.side<0)
  const peak=hit.cloud
  other.mode='parked'
  wake(s,[other],.08,1,'slush')
  assert.ok(hit.cloud<peak&&hit.strength===0)
  assert.ok(fogDensity(car(685),3)>fogDensity(car(685),0))
})
