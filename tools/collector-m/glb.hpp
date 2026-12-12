#pragma once
#include "geometry.hpp"
#include <filesystem>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <sstream>
#include <set>

namespace model {
using std::ostringstream;
using std::to_string;
using std::filesystem::path;
inline std::ostream& operator<<(std::ostream &o,V v){
    return o<<'['<<v.x<<','<<v.y<<','<<v.z<<']';
}
struct Mount {string key;V position;double yaw=0;};
inline string array(const vector<string>& items){
    string a="[";
    for(auto &s:items){if(a.size()>1)a+=",";a+=s;}
    return a+"]";
}
inline V linear(unsigned c){
    auto convert=[](unsigned b){double s=(b&255)/255.;return s<=.04045?s/12.92:pow((s+.055)/1.055,2.4);};
    return {convert(c>>16),convert(c>>8),convert(c)};
}
struct Glb {
    vector<uint8_t> bin;
    vector<string> views,accessors,meshes,materials,nodes,roots;
    std::map<Finish,int> finishes;
    std::map<const Part*,int> cache;
    int triangles=0;
    template<class T> void add(T x){
        const auto *p=reinterpret_cast<const uint8_t*>(&x);
        bin.insert(bin.end(),p,p+sizeof x);
    }
    void align(){while(bin.size()%4)bin.push_back(0);}
    void view(size_t start,bool vertex){
        ostringstream s;
        s<<R"({"buffer":0,"byteOffset":)"<<start<<R"(,"byteLength":)"<<bin.size()-start;
        if(vertex)s<<R"(,"byteStride":24,"target":34962})";
        else s<<R"(,"target":34963})";
        views.push_back(s.str());align();
    }
    int material(Finish id){
        auto it=finishes.find(id);
        if(it!=finishes.end())return it->second;
        auto p=paints[id];auto col=linear(p.rgb);
        ostringstream s;s<<std::setprecision(7);
        s<<R"({"name":")"<<p.name<<R"(","pbrMetallicRoughness":{"baseColorFactor":[)"
         <<col.x<<','<<col.y<<','<<col.z<<R"(,1],"metallicFactor":)"<<p.metal
         <<R"(,"roughnessFactor":)"<<p.rough<<R"(},"emissiveFactor":)"<<linear(p.glow);
        if(id==Red)s<<R"(,"extras":{"enamel":true})";
        s<<'}';
        int index=int(materials.size());materials.push_back(s.str());
        return finishes[id]=index;
    }
    int mesh(const Part &part){
        if(cache.count(&part))return cache.at(&part);
        vector<string> primitives;
        for(auto &[mat,m]:part.meshes){
            if(m.indices.empty())continue;
            int base=int(accessors.size());
            size_t start=bin.size();
            Bounds box;
            // Compact out unused axis vertices from turned end caps.
            vector<int> remap(m.vertices.size(),-1);
            uint32_t count=0;
            for(auto idx:m.indices){
                if(remap[idx]>=0)continue;
                remap[idx]=count++;
                Vertex v=m.vertices[idx];V p=v.p-part.pivot;
                if(!std::isfinite(p.len()) || !(std::abs(v.n.len()-1)<1e-5)){
                    std::cerr<<"Invalid vertex in "<<part.name<<"\n";std::abort();
                }
                box.add(p);
                for(double a:{p.x,p.y,p.z,v.n.x,v.n.y,v.n.z})add(float(a));
            }
            view(start,true);
            for(int i=0;i<2;++i){
                ostringstream s;s<<std::setprecision(10);
                s<<R"({"bufferView":)"<<views.size()-1<<R"(,"byteOffset":)"<<12*i
                 <<R"(,"componentType":5126,"type":"VEC3","count":)"<<count;
                if(!i)s<<R"(,"min":)"<<box.lo<<R"(,"max":)"<<box.hi;
                accessors.push_back(s.str()+"}");
            }
            start=bin.size();
            for(auto a:m.indices){
                if(count<65535)add(uint16_t(remap[a]));
                else add(uint32_t(remap[a]));
            }
            view(start,false);
            triangles+=int(m.indices.size()/3);
            ostringstream s;
            s<<R"({"bufferView":)"<<views.size()-1<<R"(,"componentType":)"<<(count<65535?5123:5125)
             <<R"(,"type":"SCALAR","count":)"<<m.indices.size()<<'}';
            accessors.push_back(s.str());
            ostringstream p;
            p<<R"({"attributes":{"POSITION":)"<<base<<R"(,"NORMAL":)"<<base+1
             <<R"(},"indices":)"<<base+2<<R"(,"material":)"<<material(mat)<<'}';
            primitives.push_back(p.str());
        }
        int index=int(meshes.size());
        meshes.push_back(R"({"name":")"+part.name+R"(","primitives":)"+array(primitives)+"}");
        return cache[&part]=index;
    }
    void place(const Model &model,V translation={},double yaw=0,const string &suffix="",const string &extras=""){
        int start=int(nodes.size());
        for(int i=0;i<int(model.parts.size());i++){
            const auto &p=model.parts[i];
            ostringstream s;s<<std::setprecision(10);
            s<<R"({"name":")"<<p.name<<suffix<<'"';
            if(!p.meshes.empty())s<<R"(,"mesh":)"<<mesh(p);
            if(p.parent<0){
                roots.push_back(to_string(start+i));
                s<<R"(,"translation":)"<<translation;
                if(yaw!=0)s<<R"(,"rotation":[0,)"<<sin(yaw/2)<<",0,"<<cos(yaw/2)<<']';
                if(!extras.empty())s<<R"(,"extras":)"<<extras;
            }else s<<R"(,"translation":)"<<p.pivot-model.parts[p.parent].pivot;
            vector<string> children;
            for(int j=i+1;j<int(model.parts.size());j++)if(model.parts[j].parent==i)children.push_back(to_string(start+j));
            if(!children.empty())s<<R"(,"children":)"<<array(children);
            nodes.push_back(s.str()+"}");
        }
    }
    void save(path file){
        string json=R"({"asset":{"version":"2.0","generator":"W22NDC / Collector M / C++17"},"scene":0,"scenes":[{"nodes":)"
            +array(roots)+R"(}],"nodes":)"+array(nodes)+R"(,"materials":)"+array(materials)
            +R"(,"meshes":)"+array(meshes)+R"(,"accessors":)"+array(accessors)
            +R"(,"bufferViews":)"+array(views)+R"(,"buffers":[{"byteLength":)"+to_string(bin.size())+"}]}";
        while(json.size()%4)json+=' ';
        std::filesystem::create_directories(file.parent_path());
        std::ofstream out(file,std::ios::binary);
        out.exceptions(std::ios::badbit|std::ios::failbit);
        auto word=[&](size_t n){uint32_t x=uint32_t(n);out.write(reinterpret_cast<const char*>(&x),4);};
        word(0x46546c67);word(2);word(28+json.size()+bin.size());
        word(json.size());word(0x4e4f534a);out.write(json.data(),json.size());
        word(bin.size());word(0x004e4942);out.write(reinterpret_cast<const char*>(bin.data()),bin.size());
        out.close();
        std::cout<<file.filename().string()<<" "<<triangles<<" triangles, "<<28+json.size()+bin.size()<<" bytes\n";
    }
};
} // namespace model
