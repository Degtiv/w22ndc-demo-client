import {readFileSync,writeFileSync} from "node:fs";
import {join,resolve} from "node:path";

const [folder,references]=process.argv.slice(2);
const dir=import.meta.dirname;
const parts={
    "hull-m":"Корпус M",manipulator:"Манипулятор",
    "left-medium":"Левая гусеница","right-medium":"Правая гусеница",
    "motor-heavy":"Тяговый двигатель",cell:"Аккумулятор",
    cpu:"Процессор",radio:"Радиомодуль",locator:"Локатор"
};
// The portable archive can reuse the embedded artwork and Three.js offline.
const packed=references?null:readFileSync(resolve(dir,"../index.html"),"utf8");
const drawings=packed?JSON.parse(packed.split("const assets=")[1].split(";\nconst scene=")[0]):null;
const assets={};
for(const [key,title] of Object.entries(parts)){
    const sheet=key==="manipulator"||key.endsWith("medium")?key+"-final":key;
    assets[key]={title,glb:readFileSync(join(folder,"masters",key+".glb"),"base64"),
        art:drawings?drawings[key].art:readFileSync(join(references,sheet+".png"),"base64")};
}
const three=packed?packed.split('<script id="three" type="text/plain">')[1].split('</script>')[0]:
    readFileSync(resolve(dir,"../../public/drone-three.js"),"utf8");
const html=readFileSync(join(dir,"review.html"),"utf8")
    .replace("/*THREE*/",()=>three)
    .replace("/*ASSETS*/{}",()=>JSON.stringify(assets));
writeFileSync(join(folder,"index.html"),html);
