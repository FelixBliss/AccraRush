import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root=resolve(fileURLToPath(new URL("..",import.meta.url)));
const mime={".html":"text/html",".js":"text/javascript",".mjs":"text/javascript",".css":"text/css",".json":"application/json",".webp":"image/webp",".glb":"model/gltf-binary",".svg":"image/svg+xml"};
const server=createServer(async(req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname);
    const file=resolve(root,"."+pathname);
    if(file!==root&&!file.startsWith(root+sep))throw new Error("Invalid path");
    const info=await stat(file),target=info.isDirectory()?resolve(file,"index.html"):file;
    res.writeHead(200,{"content-type":mime[extname(target)]||"application/octet-stream","cache-control":"no-store"});
    res.end(await readFile(target));
  }catch{res.writeHead(404);res.end("Not found");}
});
const evidenceDir=process.env.EVIDENCE_DIR||"artifacts";
await new Promise(resolveListen=>server.listen(4175,"127.0.0.1",resolveListen));
const browser=await chromium.launch({headless:true,args:["--no-sandbox","--enable-webgl","--ignore-gpu-blocklist","--use-gl=angle","--use-angle=swiftshader"]});
const pageErrors=[];
try{
  const context=await browser.newContext({viewport:{width:832,height:384},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  const page=await context.newPage();
  page.on("pageerror",error=>pageErrors.push(error.message));
  await page.goto("http://127.0.0.1:4175/accrarush.html?debug=1",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.THREE&&window.THREE.WebGLRenderer,null,{timeout:30000});
  await page.locator("#menu-play").click();
  await page.waitForFunction(()=>document.querySelector('[data-area-map="circle-kaneshie"] svg path'),null,{timeout:60000,polling:250});
  const preview=await page.locator('[data-area-map="circle-kaneshie"]').evaluate(host=>({
    networkId:host.dataset.networkId||"",edgeCount:Number(host.dataset.edgeCount||0),
    label:host.querySelector("svg")?.getAttribute("aria-label")||""
  }));
  assert.equal(preview.networkId,"accrarush-circle-kaneshie-osm","Circle–Kaneshie preview must use its imported OSM network");
  assert.ok(preview.edgeCount>=2,"Circle–Kaneshie preview must show a connected corridor");
  assert.match(preview.label,/Circle–Kaneshie/);
  await page.locator('[data-area-card="circle-kaneshie"]').click();
  await page.locator('#menu-areas [data-menu-back="home"]').click();
  await page.locator("#menu-start-setup").click();
  await page.waitForFunction(()=>{
    const panel=document.querySelector("#ar-live-minimap"),runtime=window.AccraRushDebug?.roadRuntime;
    return panel&&!panel.hidden&&runtime&&runtime.areaId==="circle-kaneshie";
  },null,{timeout:90000,polling:250});
  await page.waitForFunction(()=>window.AccraRushDebug?.active===true,null,{timeout:30000});
  const result=await page.evaluate(async()=>{
    const debug=window.AccraRushDebug,runtime=debug.roadRuntime;
    const outbound=await debug.traverseRoute("outbound",30);
    const returning=await debug.traverseRoute("return",30);
    const outboundSteps=runtime.raceCircuit?.steps||[];
    const returnSteps=runtime.returnHighwayRoute?.steps||[];
    const byId=new Map(runtime.network.edges.map(edge=>[edge.id,edge]));
    return {
      areaId:runtime.areaId,networkId:runtime.network?.id,closed:runtime.raceCircuit?.closed,
      start:runtime.raceCircuit?.startNodeId,end:runtime.raceCircuit?.destinationNodeId,
      returnStart:runtime.returnHighwayRoute?.startNodeId,returnEnd:runtime.returnHighwayRoute?.destinationNodeId,
      distanceM:runtime.raceCircuit?.distanceM,returnDistanceM:runtime.returnHighwayRoute?.distanceM,
      outbound,returning,
      outboundEdgeIds:outboundSteps.map(step=>step.edgeId),
      returnEdgeIds:returnSteps.map(step=>step.edgeId),
      returnOverrideCount:returnSteps.filter(step=>step.routeScopedOverride).length,
      sourceLaneDirections:outboundSteps.map(step=>byId.get(step.edgeId)?.lanes?.find(lane=>lane.id===step.laneId)?.direction),
      returnDirections:returnSteps.map(step=>step.direction),
      minimapRoads:runtime.minimap?.roads?.length||0,
      minimapRoadIds:(runtime.minimap?.roads||[]).map(road=>road.id),
      minimapOutboundRoads:runtime.minimap?.raceCircuit?.outboundEdgeIds?.length||0,
      minimapReturnRoads:runtime.minimap?.raceCircuit?.returnEdgeIds?.length||0,
      routeScopedOverride:runtime.selection?.routeScopedOverride
    };
  });
  assert.equal(result.areaId,"circle-kaneshie");
  assert.equal(result.networkId,"accrarush-circle-kaneshie-osm");
  assert.equal(result.closed,false);
  assert.notEqual(result.start,result.end);
  assert.equal(result.returnStart,result.end);
  assert.equal(result.returnEnd,result.start);
  assert.deepEqual(result.returnEdgeIds,[...result.outboundEdgeIds].reverse(),
    "return must use the exact same physical OSM edges in reverse order");
  assert.equal(result.distanceM,result.returnDistanceM);
  assert.ok(result.routeScopedOverride,"runtime must report the Circle–Kaneshie-only override");
  assert.ok(result.returnOverrideCount>0,"one-way OSM edges must use explicit route-scoped reverse traversal");
  assert.ok(result.returnDirections.every(direction=>direction==="reverse"||direction==="forward"));
  assert.ok(result.outbound.sampleCount>100&&result.returning.sampleCount>100);
  assert.ok(result.outbound.maxGapM<=46&&result.returning.maxGapM<=46);
  assert.ok(result.minimapRoads>0);
  assert.ok(result.minimapOutboundRoads>0&&result.minimapReturnRoads>0);
  assert.deepEqual([...result.minimapRoadIds].sort(),[...new Set([...result.outboundEdgeIds,...result.returnEdgeIds])].sort(),
    "live minimap must show exactly the same physical corridor edges in both directions");
  assert.deepEqual(pageErrors,[],"Circle–Kaneshie browser smoke must not report uncaught page errors");
  await page.screenshot({path:resolve(evidenceDir,"circle-kaneshie-gameplay.png"),fullPage:false});
  console.log("Circle–Kaneshie browser smoke passed: "+JSON.stringify({
    distanceKm:(result.distanceM/1000).toFixed(2),outboundEdges:result.outboundEdgeIds.length,
    routeScopedReverseSteps:result.returnOverrideCount,minimapRoads:result.minimapRoads
  }));
  await context.close();
}finally{
  await browser.close();
  await new Promise(resolveClose=>server.close(resolveClose));
}
