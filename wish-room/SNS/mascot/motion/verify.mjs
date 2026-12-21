// Run with node verify.mjs. Inspect the joint positions returned by the canvas renderer.
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const context = {Path2D:class{ellipse(){}roundRect(){}lineTo(){}closePath(){}}}
vm.runInNewContext(readFileSync(new URL('./developer.js',import.meta.url),'utf8'),context)
const canvas={width:512,height:512,getContext:()=>new Proxy({},{get:()=>()=>{}})}
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
for(const mode of 'wave point type coffee think scratch sigh show sign wish'.split(' ')){
  let previous
  for(let i=0;i<=480;i++){
    const arms=context.developer(canvas,mode,i/240)
    assert.equal(arms.length,2)
    for(const [j,{shoulder,elbow,wrist,side}] of arms.entries()){
      assert.equal(side,j===0?-1:1)
      assert.equal(distance(shoulder,[256+64*side,322]),0)
      assert.ok(Math.abs(distance(shoulder,elbow)-49)<1e-6)
      assert.ok(Math.abs(distance(elbow,wrist)-53)<1e-6)
      if(previous)assert.ok(distance(previous[j].wrist,wrist)<4,mode+' sudden wrist movement')
    }
    previous=arms
  }
  console.log(mode,'OK')
}
