import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
if (process.platform !== "darwin") throw new Error("Build this target on a Mac.");
const pkg = require("../package.json");
const binary = require("electron");
const runtime = path.resolve(path.dirname(binary), "../..");
const name = pkg.productName;
const dest = path.resolve("release", name + ".app");
const contents = path.join(dest, "Contents");
const resources = path.join(contents, "Resources");
const root = path.join(resources, "app");
const info = path.join(contents, "Info.plist");
const run = (cmd, ...args) => execFileSync(cmd,args,{stdio:"inherit"});
fs.mkdirSync("release", {recursive:true});
fs.rmSync(dest,{force:true,recursive:true});
run("ditto",runtime,dest);
fs.rmSync(path.join(resources,"default_app.asar"), {force:true});
fs.mkdirSync(root,{recursive:true});
for (const file of ["electron","dist","package.json"]) fs.cpSync(file,path.join(root,file),{recursive:true});
for (const file of ["LICENSE","LICENSES.chromium.html"]) fs.copyFileSync(path.join(runtime,"..",file),path.join(resources,file));
for (const [key,value] of Object.entries({
  CFBundleName:name,CFBundleDisplayName:name,CFBundleIdentifier:"studio.serena.pocketterrarium",
  CFBundleShortVersionString:pkg.version,CFBundleVersion:pkg.version,
  LSApplicationCategoryType:"public.app-category.simulation-games"
})) run("plutil","-replace",key,"-string",value,info);
run("plutil","-remove","ElectronAsarIntegrity",info);
const iconDir = "release/Garden.iconset";
fs.mkdirSync(iconDir,{recursive:true});
for (const size of [16,32,128,256,512]) {
  for (const scale of [1,2]) {
    const px = String(size*scale);
    const file = iconDir+"/icon_"+size+"x"+size+(scale===2?"@2x":"")+".png";
    run("sips","-s","format","png","-z",px,px,"public/favicon.svg","--out",file);
  }
}
run("iconutil","-c","icns",iconDir,"-o",path.join(resources,"electron.icns"));
fs.rmSync(iconDir,{recursive:true});
run("codesign","--force","--deep","--sign","-",dest);
console.log(dest);
