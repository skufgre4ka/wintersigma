import test from 'node:test'
import assert from 'node:assert/strict'
import {handPose} from '../hands.js'

test('both grips stay fixed relative to the rim through turns and countersteer',()=>{
  for(const side of [-1,1]){
    const rest=handPose(side,0,0)
    for(const angle of [-.918,-.54,-.27,.27,.54,.918]){
      const {x,y,z,turn,bend}=handPose(side,angle,0)
      const c=Math.cos(angle),s=Math.sin(angle)
      assert.ok(Math.abs(x*c-y*s-rest.x)<1e-8)
      assert.ok(Math.abs(x*s+y*c-rest.y)<1e-8)
      assert.ok(Math.abs(turn+angle-rest.turn)<1e-8)
      assert.equal(z,0)
      assert.ok(Math.abs(bend)<=1.05)
    }
  }
})

test('only the right glove leaves the rim and clears it before moving down',()=>{
  for(const angle of [-.918,0,.918]){
    const left=handPose(-1,angle,0),right=handPose(1,angle,0)
    for(const shift of [.1,.5,1])assert.deepEqual(handPose(-1,angle,shift),left)
    const release=handPose(1,angle,.1)
    assert.equal(release.y,right.y)
    assert.ok(release.z>right.z)
    const halfway=handPose(1,angle,.5),lever=handPose(1,angle,1)
    assert.ok(lever.y<halfway.y&&halfway.y<right.y)
    assert.ok(lever.x>right.x&&lever.y<0)
  }
})
