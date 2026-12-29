import test from 'node:test'
import assert from 'node:assert/strict'
import {snowBanks} from '../banks.js'
import {road,crossing} from '../route.js'
import {ignition} from '../ignition.js'

const h=1/120
function approach(d,x,v=24,turn=.55*Math.sign(x),direction=1){
  return {x:road(d)+x,d,yaw:Math.atan(road(d+.5)-road(d-.5))+turn,v,direction,slip:0}
}

test('impact cuts only the contacted bank and removes speed once',()=>{
  for(const side of [-1,1]){
    const banks=snowBanks(),s=approach(11,side*4.35)
    const event=banks.collide(s,h)
    assert.equal(event.side,side)
    assert.ok(event.front&&event.strength>.7)
    assert.ok(s.v<24&&s.v>0)
    const amount=banks.depth(event.d,side)
    assert.ok(amount>.5&&amount<=1)
    assert.equal(banks.depth(event.d,-side),0)
    assert.ok(banks.deform(side*6.7,.83,amount)<.44)
    assert.equal(banks.deform(side*5,.01,amount),.01)
    assert.equal(banks.collide(approach(11,side*4.35),h),undefined)
  }
})
test('scraping, low-speed contact and a rear corner have distinct responses',()=>{
  const scrape=snowBanks().collide(approach(11,5.25,24,.04),h)
  const slow=snowBanks().collide(approach(11,4.35,6),h)
  assert.ok(scrape.strength<.5&&slow.strength<.5)
  const tail=snowBanks().collide(approach(175,-4.5,22,.51,-1),h)
  assert.ok(!tail.front&&tail.d<175&&tail.vd<0)
  assert.equal(snowBanks().collide(approach(11,5.35,0),h),undefined)
})
test('a cut crossing a tile boundary invalidates both meshes',()=>{
  const banks=snowBanks()
  banks.collide(approach(32,4.4,24,.51),h)
  assert.ok(banks.dirty.has(0)&&banks.dirty.has(1))
  assert.ok(banks.depth(32,1)>.6)
})
test('pumps, barriers, the travel lane and bridge decks do not break',()=>{
  const banks=snowBanks()
  const bridge=Array.from({length:10},(_,i)=>crossing(i)).find(d=>d!==null)
  for(const [d,offset] of [[84,-5.3],[600,5.35],[13,2.4],[bridge,5.3],[bridge,-5.3]]){
    assert.equal(banks.collide(approach(d,offset),h),undefined)
  }
  assert.equal(banks.dirty.size,0)
})
test('the starter disengages before drive, and a warm restart is faster',()=>{
  const key=ignition(),s={fuel:42,v:0}
  const tick=(gas=0)=>{
    const input={gas,brake:0,drive:1}
    s.rpm=890
    key.update(s,input,.05)
    return input
  }
  tick()
  assert.equal(s.rpm,0)
  assert.equal(tick(1).drive,0)
  assert.equal(s.ignition,'cranking')
  for(let n=0;n<19;n++)assert.equal(tick(1).gas,0)
  for(let n=0;n<5;n++)tick(1)
  assert.equal(s.ignition,'running')
  assert.equal(tick(1).drive,1)
  for(let n=0;n<1800;n++)tick()
  s.v=10;key.toggle();tick()
  assert.equal(s.ignition,'running')
  s.v=0;key.toggle();tick()
  assert.equal(s.ignition,'off')
  key.toggle()
  for(let n=0;n<14;n++)tick()
  assert.equal(s.ignition,'running')
  s.fuel=0;tick()
  assert.equal(s.ignition,'off')
  key.toggle();assert.equal(tick(1).drive,0)
})
