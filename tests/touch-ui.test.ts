import {describe,it,expect} from 'vitest';
import {touchVector} from '../src/ui/touch-vector';
import {attributePreview} from '../src/ui/attribute-preview';
import {World} from '../src/core/world';
import {CONFIG} from '../src/core/config';
import {ATTRIBUTES} from '../src/core/attributes';
import {JOBS} from '../src/core/jobs';
import {gain} from '../src/core/progression';

describe('M08.1 responsive touch and attribute explanations',()=>{
 it('center jitter stays neutral; a small directional touch responds immediately',()=>{
  expect(touchVector(0,0)).toEqual({x:0,y:0});
  expect(touchVector(3,4)).toEqual({x:0,y:0});
  expect(touchVector(12,0)).toEqual({x:.25,y:0});
  expect(touchVector(30,0)).toEqual({x:1,y:0});
 });
 it('large side touch clamps to max without changing direction or allowing diagonal speed cheats',()=>{
  expect(touchVector(-100,0)).toEqual({x:-1,y:0});
  expect(touchVector(0,80)).toEqual({x:0,y:1});
  const v=touchVector(90,-90);expect(Math.hypot(v.x,v.y)).toBeCloseTo(1);expect(v.x).toBeCloseTo(-v.y);
 });
 it.each(JOBS)('$name: preview matches actual next rank for all eight attributes',j=>{
  const w=new World(42,0,0,CONFIG.size,false,'standard',true),p=w.player;
  w.selectLabJob(p,j.id);gain(p.progress,1e9);
  for(const a of ATTRIBUTES){
   const v=attributePreview(p,a.id),points=p.progress.points;
   expect(v.text).toContain('→');expect(v.detail.length).toBeGreaterThan(0);
   expect(p.progress.points).toBe(points);expect(p.progress.attributes[a.id]).toBe(0);
   expect(w.investAttribute(p,a.id)).toBe(true);
   expect(attributePreview(p,a.id).current).toBeCloseTo(v.next,9);
  }
 });
 it('maxed attribute and glass mutation display the real capped values',()=>{
  const w=new World(42,0,0,CONFIG.size,false,'standard',true),p=w.player;
  gain(p.progress,1e9);w.grantLabMutation(p,'glass');
  for(let i=0;i<8;i++)expect(w.investAttribute(p,'health')).toBe(true);
  const v=attributePreview(p,'health');expect(v.current).toBeCloseTo(p.stats.maxHp);
  expect(v.next).toBe(v.current);expect(v.maxed).toBe(true);expect(v.text).not.toContain('→');
 });
});
