// Optional Clang/WASI build for hosts without a native C++ runtime.
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from "node:fs";
import {resolve,join} from "node:path";
import {pathToFileURL} from "node:url";
import {WASI} from "node:wasi";

const {runClang}=await import(process.env.YOWASP_CLANG ?
    pathToFileURL(resolve(process.env.YOWASP_CLANG)).href : "@yowasp/clang");
const dir=import.meta.dirname;
const out=resolve(process.argv[2]||"collector-m");
mkdirSync(join(out,"build"),{recursive:true});
const src={vendor:{"earcut.hpp":readFileSync(join(dir,"vendor/earcut.hpp"))}};
for(const name of readdirSync(dir).filter(n=>/\.(cpp|hpp)$/.test(n)))src[name]=readFileSync(join(dir,name));
const {"collector.wasm":wasm}=await runClang(["clang++","-std=c++17","-O0","-fno-exceptions","-Wl,-z,stack-size=4194304","collector.cpp","-o","collector.wasm"],src);
writeFileSync(join(out,"build/collector.wasm"),wasm);
const wasi=new WASI({version:"preview1",args:["collector","."],preopens:{".":out}});
const {instance}=await WebAssembly.instantiate(wasm,wasi.getImportObject());
process.exitCode=wasi.start(instance);
