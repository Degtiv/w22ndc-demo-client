#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <map>
#include <stdexcept>
#include <string>
#include <vector>
#include "vendor/earcut.hpp"

namespace model {
using std::vector;
using std::string;
constexpr double pi = 3.141592653589793;
struct V {
    double x=0,y=0,z=0;
    V operator+(V v)const{return {x+v.x,y+v.y,z+v.z};}
    V operator-(V v)const{return {x-v.x,y-v.y,z-v.z};}
    V operator*(double k)const{return {x*k,y*k,z*k};}
    double dot(V v)const{return x*v.x+y*v.y+z*v.z;}
    V cross(V v)const{return {y*v.z-z*v.y,z*v.x-x*v.z,x*v.y-y*v.x};}
    double len()const{return sqrt(dot(*this));}
    V unit()const{return *this*(1/std::max(1e-14,len()));}
    V scale(V k)const{return {x*k.x,y*k.y,z*k.z};}
};
constexpr V X{1,0,0},Y{0,1,0},Z{0,0,1};
struct Frame {
    V o{},u=X,v=Y,w=Z;
    V dir(V p)const{return u*p.x+v*p.y+w*p.z;}
    V operator()(V p)const{return o+dir(p);}
    Frame at(double x,double y=0,double z=0)const{return {(*this)({x,y,z}),u,v,w};}
    Frame turn(double a)const{return {o,u*cos(a)+v*sin(a),v*cos(a)-u*sin(a),w};}
    Frame mirror(double sign)const{return {o,u,v,w*sign};}
    Frame top()const{return {o,u,w,v};}
    Frame end(double sign=1)const{return {o,w,v,u*sign};}
    bool reversed()const{return u.cross(v).dot(w)<0;}
};
using Loop=vector<V>;
inline Loop oval(double x,double y,double a,double b,int n){
    Loop out;
    for(int i=0;i<n;++i){double angle=i*(2*pi/n);out.push_back({x+a*cos(angle),y+b*sin(angle)});}
    return out;
}
inline Loop rect(double x,double y,double l,double h,double r=0,int n=1){
    Loop out;
    r=std::min({r,l*.49,h*.49});
    for(int i=0;i<4;i++){
        double cx=x+(i==0||i==3?1:-1)*(.5*l-r),cy=y+(i<2?1:-1)*(.5*h-r);
        for(int j=0;j<=(r>0?n:0);++j){
            double a=pi*.5*(i+double(j)/n);
            out.push_back({cx+r*cos(a),cy+r*sin(a)});
        }
    }
    return out;
}
inline Loop offset(const Loop &p,double x,double y,double sx=1,double sy=1){
    Loop result;
    for(auto a:p)result.push_back({a.x*sx+x,a.y*sy+y});
    return result;
}
inline Loop smooth(Loop p,int iterations){
    while(iterations--){
        Loop q;
        for(size_t i=0;i<p.size();i++){
            V a=p[i],b=p[(i+1)%p.size()];
            q.push_back(a*.75+b*.25);q.push_back(a*.25+b*.75);
        }
        p.swap(q);
    }
    return p;
}
inline void orient(Loop &p,bool ccw){
    double area=0;
    for(size_t i=0;i<p.size();i++)area+=p[i].cross(p[(i+1)%p.size()]).z;
    if((area>0)!=ccw)std::reverse(p.begin(),p.end());
}

enum Finish {Cast, Rim, Pearl, Recess, Rubber, Pad, Red, Copper, Gold, Glass, Lamp, Black, Machined};
struct Surface {const char* name; unsigned rgb; double metal,rough; unsigned glow=0;};
inline constexpr Surface paints[]={
    {"Smoked titanium",0x635c58,.8,.355},{"Satin nickel",0xb9aca0,.8,.27},
    {"Porcelain enamel",0xead8c5,.36,.29},{"Blackened steel",0x332e2b,.58,.41},
    {"Tread rubber",0x231f20,.07,.69},{"Graphite",0x494647,.32,.49},
    {"TEAM_LIGHT",0x920e1e,.62,.34,0x300002},{"Copper",0xc46b3c,.78,.26},
    {"Pins",0xf4b360,.77,.24},{"Smoked glass",0x29211e,.65,.105},
    {"Status amber",0xffbc65,.2,.26,0xff9638},{"Seal",0x110f10,.08,.56},
    {"Brushed steel",0x958880,.72,.4}
};
struct Vertex {V p,n;};
struct Mesh {vector<Vertex> vertices; vector<uint32_t> indices;};
struct Part {
    string name;
    int parent;
    V pivot;
    std::map<Finish,Mesh> meshes;
};
struct Bounds {
    V lo{1e6,1e6,1e6},hi{-1e6,-1e6,-1e6};
    void add(V p){
        lo={std::min(lo.x,p.x),std::min(lo.y,p.y),std::min(lo.z,p.z)};
        hi={std::max(hi.x,p.x),std::max(hi.y,p.y),std::max(hi.z,p.z)};
    }
};
enum Level {Far,Game,Studio};
struct Model {
    Level level;
    int current=0;
    vector<Part> parts;
    explicit Model(Level lod,const string &id):level(lod){group(id);}
    int q(int high,int near,int low)const{return level==Studio?high:level==Game?near:low;}
    int round()const{return q(4,2,1);}
    int segments()const{return q(48,20,10);}
    Loop curve(Loop a)const{return smooth(a,q(3,2,1));}
    int group(string name,int parent=-1,V pivot={}){
        current=int(parts.size());
        parts.push_back({name,parent,pivot,{}});
        return current;
    }
    Bounds bounds()const{
        Bounds b;
        for(auto &part:parts)for(auto &[_,m]:part.meshes)for(auto &v:m.vertices)b.add(v.p);
        return b;
    }
    // All pivots are in model space until the GLB hierarchy is written.
    void fit(V size){
        auto b=bounds();V span=b.hi-b.lo;
        V anchor{(b.lo.x+b.hi.x)*.5,b.lo.y,(b.lo.z+b.hi.z)*.5};
        V scale{size.x/span.x,size.y/span.y,size.z/span.z};
        V inv{1/scale.x,1/scale.y,1/scale.z};
        for(auto &part:parts){
            part.pivot=(part.pivot-anchor).scale(scale);
            for(auto &[_,m]:part.meshes)for(auto &v:m.vertices){
                v.p=(v.p-anchor).scale(scale);
                v.n=v.n.scale(inv).unit();
            }
        }
        parts[0].pivot={};
    }
    static void tri(Mesh &m,uint32_t a,uint32_t b,uint32_t c,bool flip){
        if(flip)std::swap(a,c);
        V na=(m.vertices[b].p-m.vertices[a].p).cross(m.vertices[c].p-m.vertices[a].p);
        if(na.dot(na)>1e-30)m.indices.insert(m.indices.end(),{a,b,c});
    }
    // Face loops run counterclockwise on the exterior and clockwise around openings.
    // The returned bevel has the same tangent plane as the cap and the side wall.
    void plate(Frame f,Finish material,Loop border,double depth,double bevel=0,vector<Loop> holes={}){
        Mesh &m=parts[current].meshes[material];
        holes.insert(holes.begin(),std::move(border));
        if(level==Far)bevel=0;
        double half=depth*.5;
        bevel=std::min(bevel,half*.96);
        vector<vector<std::array<double,2>>> paths;
        vector<uint32_t> caps[2];
        bool flip=f.reversed();
        for(size_t l=0;l<holes.size();l++){
            auto &p=holes[l];orient(p,l==0);
            size_t n=p.size();paths.emplace_back();
            Loop radial,displacement;
            for(size_t i=0;i<n;i++){
                V a=(p[i]-p[(i+n-1)%n]).unit().cross(Z),b=(p[(i+1)%n]-p[i]).unit().cross(Z);
                V r=(a+b).unit();radial.push_back(r);
                double d=bevel/std::max(.45,r.dot(a));
                // Limit the setback on tight convex corners.
                if(a.cross(b).z>1e-6){
                    double link=std::min((p[i]-p[(i+n-1)%n]).len(),(p[(i+1)%n]-p[i]).len());
                    d=std::min(d,.87*link/(a-b).len());
                }
                displacement.push_back(r*d);
                V t=p[i]-r*d; paths.back().push_back({t.x,t.y});
            }
            int steps=bevel>0?q(3,1,1):0;
            uint32_t last=0;
            for(int side=0;side<=1;side++){
                int sign=side?1:-1;
                for(int k=0;k<=steps;k++){
                    double a=steps?(side?k:steps-k)*(.5*pi/steps):0;
                    uint32_t first=uint32_t(m.vertices.size());
                    for(size_t i=0;i<n;i++){
                        V point=p[i]-displacement[i]*(1-cos(a))+Z*(sign*(half-bevel+bevel*sin(a)));
                        double crown=(material==Cast||material==Machined)&&holes.size()>1?.14:0;
                        double angle=a*(1-crown);
                        V normal=radial[i]*cos(angle)+Z*(sign*sin(angle));
                        m.vertices.push_back({f(point),f.dir(normal)});
                    }
                    if(side||k)for(uint32_t i=0;i<n;i++){
                        uint32_t j=(i+1)%uint32_t(n);
                        tri(m,last+i,last+j,first+j,flip);tri(m,last+i,first+j,first+i,flip);
                    }
                    last=first;
                    if(steps>0&&k==(side?steps:0))for(uint32_t i=0;i<n;i++)caps[side].push_back(first+i);
                }
                if(!steps)for(V point:p){
                    caps[side].push_back(uint32_t(m.vertices.size()));
                    m.vertices.push_back({f(point+Z*(sign*half)),f.w*sign});
                }
            }
        }
        auto faces=mapbox::earcut<uint32_t>(paths);
        for(int s=0;s<2;s++)for(size_t i=0;i<faces.size();i+=3)
            tri(m,caps[s][faces[i]],caps[s][faces[i+1]],caps[s][faces[i+2]],flip!=(s==0));
    }
    void slab(Frame f,Finish mat,double l,double h,double d,double r=0,double bevel=0){
        if(level==Far || (level==Game && r<std::min(l,h)*.15)){r=0;bevel=0;}
        plate(f,mat,rect(0,0,l,h,r,round()),d,bevel);
    }
    // Turn a radial profile around the frame's local Z axis. Each segment has a
    // separate normal so that a machined lip stays crisp next to the barrel.
    void lathe(Frame f,Finish mat,Loop profile,int count=0){
        int n=count?count:segments();
        auto &m=parts[current].meshes[mat];
        for(size_t i=1;i<profile.size();i++){
            V a=profile[i-1],b=profile[i],normal=(b-a).cross(Z).unit();
            if(a.x==0&&b.x==0)continue;
            uint32_t start=uint32_t(m.vertices.size());
            for(int j=0;j<n;j++){
                double angle=j*2*pi/n;
                V r{cos(angle),sin(angle)};
                for(V p:{a,b})m.vertices.push_back({f(r*p.x+Z*p.y),f.dir(r*normal.x+Z*normal.y)});
            }
            for(int j=0;j<n;j++){
                uint32_t a0=start+j*2,a1=start+((j+1)%n)*2;
                tri(m,a0,a1,a1+1,f.reversed());tri(m,a0,a1+1,a0+1,f.reversed());
            }
        }
    }
    void disc(Frame f,Finish mat,double r,double d,double bore=0,double bevel=0,int count=0){
        double h=d*.5,b=level==Far?0:std::min({bevel,h*.9,(r-bore)*.45});
        Loop profile={{bore,-h},{r-b,-h}};
        if(b>0)profile.push_back({r,-h+b});
        profile.push_back({r,h-b});
        if(b>0)profile.push_back({r-b,h});
        profile.push_back({bore,h});
        if(bore>0)profile.push_back({bore,-h});
        lathe(f,mat,profile,count);
    }
    void bolt(Frame f,double r){
        if(level==Far)return;
        if(level==Game){disc(f,Recess,r,r*.28,0,0,6);return;}
        disc(f,Recess,r*1.14,r*.15,0,0,12);
        disc(f.at(0,0,.12*r),Rim,r,.25*r,0,level==Studio?.085*r:0,q(12,8,6));
        disc(f.at(0,0,.26*r),Black,r*.55,.08*r,0,0,6);
    }
    void studs(Frame f,double circle,int n,double r){
        for(int j=0;j<n;j++){
            double a=2*pi*j/n;
            bolt(f.at(circle*cos(a),circle*sin(a)),r);
        }
    }
    // Convex insert sunk behind an opening. The dark perimeter gives a gasket
    // without depending on a texture or baked lighting.
    void insert(Frame f,Loop p,double d,Finish mat=Red){
        if(level==Far){plate(f,mat,p,d*.81);return;}
        orient(p,true);V c{};
        for(auto v:p)c=c+v*(1./p.size());
        for(int s:{-1,1}){
            auto &m=parts[current].meshes[mat];
            uint32_t n=uint32_t(p.size()),start=uint32_t(m.vertices.size());
            for(double scale:{1.08,.79,.38}){
                for(auto v:p){
                    V delta=v-c;
                    V normal=Z*s+delta.unit()*(scale*scale*.58);
                    m.vertices.push_back({f(c+delta*scale+Z*(s*d*(.53-.19*scale*scale))),f.dir(normal.unit())});
                }
            }
            m.vertices.push_back({f(c+Z*(s*d*.53)),f.w*s});
            bool flip=f.reversed()!=(s<0);
            for(uint32_t i=0;i<n;i++){
                uint32_t j=(i+1)%n;
                for(auto b:{start,start+n}){
                    tri(m,b+i,b+j,b+n+j,flip);tri(m,b+i,b+n+j,b+n+i,flip);
                }
                tri(m,start+2*n+i,start+2*n+j,start+3*n,flip);
            }
        }
    }
};
} // namespace model
