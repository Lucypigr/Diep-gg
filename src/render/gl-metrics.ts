import Phaser from 'phaser';
// CPU wall time around Phaser's renderer pre/post render. This is not GPU time.
export class RenderMetrics{
 submissionMs=0;renderFrames=0;drawCalls=0;private start=0;private active=false;readonly hasDrawCalls:boolean;
 constructor(game:Phaser.Game,playing:()=>boolean){
  const gl=(game.renderer as Phaser.Renderer.WebGL.WebGLRenderer).gl;
  this.hasDrawCalls=!!gl;
  if(gl){
   const elements=gl.drawElements.bind(gl),arrays=gl.drawArrays.bind(gl);
   gl.drawElements=(...args:Parameters<WebGLRenderingContext['drawElements']>)=>{if(this.active)this.drawCalls++;elements(...args);};
   gl.drawArrays=(...args:Parameters<WebGLRenderingContext['drawArrays']>)=>{if(this.active)this.drawCalls++;arrays(...args);};
  }
  game.events.on(Phaser.Core.Events.PRE_RENDER,()=>{this.active=playing();if(this.active)this.start=performance.now();});
  game.events.on(Phaser.Core.Events.POST_RENDER,()=>{if(this.active){this.submissionMs+=performance.now()-this.start;this.renderFrames++;}this.active=false;});
 }
 reset(){this.submissionMs=this.renderFrames=this.drawCalls=0;this.active=false;}
}
