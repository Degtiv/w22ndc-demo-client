#pragma once
#include "geometry.hpp"

namespace model {
inline void electronics(Model &m,bool radio){
    Frame f{};
    double L=radio?204:166,dx=L/2-19;
    auto board=f.at(0,14).top();
    m.slab(board,Recess,L,136,18,18,4);
    m.slab(board.at(0,0,-8),Cast,L-4,131,12,17,4);
    m.slab(board.at(0,0,-14),Pad,L-26,107,4,19,1);
    auto panel=rect(0,0,L+2,142,24,m.round());
    vector<Loop> holes{rect(0,0,radio?92:79,76,15,m.round())};
    for(int s:{-1,1}){
        holes.push_back(oval(0,54*s,radio?44:38,11,m.segments()));
        holes.push_back(oval(s*(dx-1),0,radio?11:10,28,m.segments()));
    }
    auto top=board.at(0,0,11);
    m.plate(top,Machined,panel,19,3,holes);
    for(size_t i=1;i<holes.size();i++)m.insert(top.at(0,0,3),holes[i],15);
    // Socket with four rows of individual contacts and a graphite heat spreader.
    m.slab(top,Black,radio?90:77,76,11,12,2);
    m.slab(top.at(0,0,5),Recess,62,62,5,7,1);
    m.slab(top.at(0,0,8),Pad,57,57,4,5,1.3);
    for(int s:{-1,1}){
        auto rim=f.mirror(s).at(0,23,67);
        auto pocket=oval(0,0,radio?44:32,6,m.q(24,16,8));
        m.plate(rim,Cast,rect(0,0,L-26,22,9,m.round()),14,2,{pocket});
        m.insert(rim.at(0,0,2),pocket,9);
        if(m.level!=Far)for(int i=-5;i<=5;i++){
            m.slab(top.at(i*4.8,34*s,6),Gold,3,4,3);
            m.slab(top.at(34*s,i*4.8,6),Gold,4,3,3);
        }
        for(int t:{-1,1}){
            auto stud=board.at(dx*s,53*t,10);
            m.disc(stud,Cast,20,36,0,5);
            m.disc(stud.at(0,0,18),Black,15,3,0,.7);
            m.disc(stud.at(0,0,20),Rim,13,5,0,2);
            m.disc(stud.at(0,0,23),Machined,10,2,0,.7);
            m.bolt(stud.mirror(-1).at(0,0,23),7);
            m.bolt(top.at(s*(dx-14),t*36,10),3.7);
            auto cap=f.mirror(t).at(s*dx,13,68);
            m.disc(cap,Machined,12,11,0,2,m.q(24,12,8));m.bolt(cap.at(0,0,6),5);
        }
        if(radio)m.slab(board.at(0,28*s,-17),Machined,91,11,6,5,2);
    }
    auto edge=f.at(-L*.5,13).end(-1);
    m.slab(edge,Recess,95,25,11,5,2);
    m.slab(edge.at(0,0,9),Black,76,9,16,2,1);
    for(int s:{-1,1}){
        m.slab(edge.at(s*46,0,5),Rim,9,22,13,3,1);
        for(int i=0;i<12;i++)m.slab(edge.at(s*(i*2.7+3),0,15),Gold,1.96,9.5,15);
    }
    if(radio){
        auto fin=f.at(67,31,-31);
        auto shape=m.curve({{-27,0},{-1,51},{24,87},{67,98},{46,46},{42,3}});
        auto lens=m.curve({{-3,26},{24,78},{62,92},{36,31}});
        m.plate(fin,Cast,shape,23,2,{lens});
        m.insert(fin,lens,18);
        m.plate(fin,Pearl,m.curve({{-41,-4},{-22,18},{44,26},{44,-12}}),34,4);
        for(int s:{1,-1})m.bolt(fin.mirror(s).at(-14,8,17),4);
        m.slab(f.at(82,37,-31).top(),Cast,55,42,18,14,4);
    }
    auto back=f.at(L*.5,24).end();
    auto channel=m.curve({{-41,-5},{-31,5},{0,10},{31,5},{41,-5}});
    m.plate(back,Cast,rect(0,0,96,24,9,m.round()),8,1.3,{channel});
    m.insert(back.at(0,0,1.7),channel,5);
    if(radio){
        for(auto &[_,mesh]:m.parts[0].meshes)for(auto &v:mesh.vertices){
            if(v.p.y>46)v.p.z-=(v.p.y-46)*.26;
        }
    }
    if(!radio){
        // Slight diagonal offset of the two rails in the processor casting.
        for(auto &[_,mesh]:m.parts[0].meshes)for(auto &v:mesh.vertices)
            v.p.z+=v.p.x*.1;
    }
    m.fit(radio?V{.25,.127,.151}:V{.19,.044,.152});
}

inline void locator(Model &m){
    Frame f{};
    auto axis=f.top();
    m.disc(axis.at(0,0,12),Rim,39,24,24,3);
    m.disc(axis.at(0,0,24),Red,43,5,29,1);
    m.disc(axis.at(0,0,33),Cast,51,16,26,4);
    m.disc(axis.at(0,0,29),Recess,27,6);
    m.studs(axis.mirror(-1),32,8,4);
    // The visor wraps around the nose. Its profile includes the overhanging
    // brow and a narrower return at the back.
    auto visor=f.at(-11,167).top();
    auto throat=f.at(-18,77).end(-1);
    m.plate(throat,Cast,m.curve({{-27,-48},{-28,-17},{-64,37},{64,37},{28,-17},{27,-48}}),39,6,
        {rect(0,-6,36,23,9,m.round())});
    m.plate(throat.at(0,22,18),Recess,oval(0,0,42,12,m.segments()),12,3);
    m.insert(throat.at(0,22,25),oval(0,0,36,8,m.segments()),8);
    auto rear=f.at(83,165).end();
    m.slab(rear,Cast,188,88,45,43,9);
    for(int s:{1,-1}){
        auto panel=m.curve({{13,-44},{78,-5},{79,19},{15,47}});
        m.plate(rear.at(0,0,23),Recess,offset(panel,0,0,s),7,1);
        m.plate(rear.at(0,0,25),Pad,offset(panel,s*8,0,s*.83,.84),7,2);
    }
    for(auto [mat,profile]:vector<std::pair<Finish,Loop>>{
        {Cast,{{0,-61},{66,-58},{101,-43},{111,-29},{111,26},{99,42},{67,56},{31,64},{0,64}}},
        {Recess,{{0,-44},{104,-41},{117,-32},{119,29},{105,39},{0,39}}},
        {Glass,{{0,-36},{108,-35},{116,-29},{122,-18},{124,-5},{123,12},{119,25},{113,31},{104,34},{0,34}}}
    }){
        auto start=m.parts[0].meshes[mat].vertices.size();
        m.lathe(visor,mat,profile,m.q(72,36,16));
        auto &verts=m.parts[0].meshes[mat].vertices;
        for(size_t i=start;i<verts.size();i++){
            auto &v=verts[i];
            if(mat==Glass&&std::abs(v.p.y-167)<34)
                v.n=V{v.p.x+11,(v.p.y-167)*3.95,v.p.z}.unit();
            v.p.z*=1.08;v.p.y+=v.p.x*.117;
            double squeeze=v.p.x>-11&&mat!=Cast?.48:1;
            v.p.x=(v.p.x+11)*squeeze-11;
            v.n=V{(v.n.x-.117*v.n.y)/squeeze,v.n.y,v.n.z/1.08}.unit();
        }
    }
    for(int s:{1,-1}){
        m.group(s>0?"Right strut":"Left strut",0);
        auto leg=f.mirror(s).at(-10,0,40);
        auto outer=m.curve({{-59,25},{-33,61},{-83,134},{102,183},{129,145},{60,94},{30,32}});
        auto slot=m.curve({{-17,69},{-3,106},{101,137},{41,65}});
        m.plate(leg,Cast,outer,29,4,{slot});
        m.plate(leg,Red,slot,17,1,{m.curve({{-8,81},{1,96},{79,125},{43,79}})});
        auto ankle=leg.at(-24,43);
        m.slab(ankle,Pearl,44,31,34,11,4);m.bolt(ankle.at(-7,-3,17),4);
        for(auto &[_,mesh]:m.parts[m.current].meshes)for(auto &v:mesh.vertices){
            v.p.z+=s*std::clamp((v.p.y-35)*.59,0.,64.);
            v.n=V{v.n.x,v.n.y-s*.59*v.n.z,v.n.z}.unit();
        }
        m.group(s>0?"Right ear":"Left ear",0);
        Frame crown{{65,212,s*96.},{.50,0,s*.8660254},Y,{-.8660254,0,s*.5}};
        auto ear=m.curve({{-62,0},{39,92},{84,90},{76,50},{46,-44}});
        auto hole=m.curve({{-32,5},{42,59},{38,-17}});
        m.plate(crown,Cast,ear,30,2.4,{hole,oval(55,67,14,14,m.q(32,16,10))});
        m.plate(crown,Red,hole,15,1,{m.curve({{-22,7},{33,50},{24,-4}})});
        auto bush=crown.at(55,67);
        m.disc(bush,Machined,23,35,13,3);
        for(int t:{-1,1})m.disc(bush.mirror(t).at(0,0,17),Rim,21,3,13,1);
        m.plate(crown,Pearl,m.curve({{-64,1},{-28,16},{1,-9},{47,-19},{43,-47}}),38,4);
        m.bolt(crown.at(-28,0,20),4);
        auto flank=f.mirror(s).at(38,183,101);
        m.plate(flank,Pearl,m.curve({{-26,20},{64,43},{46,-18},{31,1}}),39,4);
        m.bolt(flank.at(12,21,20),5);
        m.current=0;
        // Front-facing returns on the two struts and the small hood over the visor.
        auto brace=f.at(-34,79).end(-1);
        auto stripe=m.curve({{31,-38},{51,-37},{114,50},{99,50}});
        auto inlay=m.curve({{42,-28},{54,-23},{103,43},{97,43}});
        m.plate(brace,Cast,offset(stripe,0,0,s),16,2,{offset(inlay,0,0,s)});
        m.insert(brace.at(0,0,2),offset(inlay,0,0,s),10);
        auto brow=f.at(-67,209).end(-1);
        auto port=m.curve({{28,-9},{37,17},{98,-12}});
        m.plate(brow,Cast,offset(m.curve({{12,-15},{29,26},{114,-14}}),0,0,s),25,2,{offset(port,0,0,s)});
        m.insert(brow.at(0,0,8),offset(port,0,0,s),10);
        for(auto [y,z]:vector<std::pair<double,double>>{{222,60},{110,48}}){
            auto v=f.at(-17,y,s*z).top().mirror(y>160?1:-1);
            m.plate(v,Recess,oval(0,0,41,21,m.segments()),8,2);
            m.insert(v.at(0,0,1),oval(0,0,36,17,m.segments()),9);
        }
    }
    m.fit({.27,.304,.333});
}
} // namespace model
