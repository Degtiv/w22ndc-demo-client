#pragma once
#include "geometry.hpp"

namespace model {
// Small units are drawn in millimetres. fit() converts the envelope to metres.
inline void motor(Model &m){
    auto axis=Frame{}.end(-1);
    m.disc(axis.at(0,0,-36),Recess,184,488,0,9);
    m.disc(axis.at(0,0,160),Copper,198,84,0,8);
    m.disc(axis.at(0,0,-229),Red,184,63,0,8);
    for(int i=0;i<36;i++){
        auto radial=axis.turn(i*2*pi/36);
        if(m.level!=Far)m.slab(radial.at(196,0,161),Recess,11,4,76);
        m.slab(radial.at(185,0,-54),Pad,48,9,306,2,m.level==Studio?2:0);
    }
    for(int s:{1,-1}){
        auto axle=axis.mirror(s).at(0,0,s>0?220:275);
        m.disc(axle,Cast,147,44,0,12);
        m.disc(axle.at(0,0,28),s>0?Rim:Red,128,26,0,7);
        m.disc(axle.at(0,0,39),Recess,92,15,0,4);
        m.disc(axle.at(0,0,45),Machined,67,22,0,5);
        m.studs(axle.at(0,0,42),109,12,10);
        if(s<0)m.disc(axle.at(0,0,56),Cast,51,13,0,4);
    }
    m.disc(axis.at(0,0,345),Rim,34,155,20,3);
    m.disc(axis.at(0,0,328),Black,24,3);
    for(int i=0;i<12;i++){
        auto f=axis.turn(i*pi/6);
        m.slab(f.at(34,0,349),Machined,7,9,139);
    }
    for(int s:{-1,1}){
        auto cage=Frame{}.mirror(s).at(0,0,165);
        auto edge=m.curve({{-236,269},{-153,233},{-25,58},{117,122},{253,311},{318,237},
              {277,64},{279,-145},{314,-258},{211,-302},{151,-225},{-85,-225},{-145,-297},
              {-225,-248},{-208,-163},{-314,-81},{-302,88},{-231,137}});
        auto coil=m.curve({{-207,189},{-58,63},{-141,-11},{-209,-62},{-236,69}});
        auto lug=m.curve({{-198,-133},{-56,-36},{-152,-216}});
        auto foot=m.curve({{-65,-212},{11,-158},{132,-148},{204,-214}});
        auto vent=m.curve({{-99,-146},{-9,24},{163,85},{241,66},{245,-136},{116,-114}});
        auto top=m.curve({{137,109},{240,205},{245,91}});
        m.plate(cage,Cast,edge,85,9,{coil,vent,lug,foot,top});
        for(auto c:{lug,foot,top})m.insert(cage,c,55);
        for(double x:{-174.,252.})for(int t:{1,-1}){
            auto eye=cage.at(x,232*t);
            m.disc(eye,t<0?Pearl:Rim,46,119,23,7,m.q(32,16,8));
            m.disc(eye,Recess,24,23,0,0,12);
        }
        // Tapered ribs wrap the front and back caps around the bearing.
        for(int t:{1,-1}){
            Frame face=Frame{}.at(t<0?-213:267).end(t);
            auto lower=m.curve({{s*50.,-103},{s*116.,-87},{s*228.,-243},{s*150.,-281}});
            m.plate(face,t<0?Pearl:Cast,lower,43,9);
            auto upper=m.curve({{s*163.,32},{s*215.,41},{s*180.,232},{s*122.,235}});
            m.plate(face,Cast,upper,44,6);
        }
    }
    for(int s:{1,-1}){
        auto rail=Frame{}.at(0,s*213).top().mirror(s);
        if(s<0){
            auto socket=axis.at(0,-195,222);
            auto lower=m.curve({{-179,-56},{-117,86},{117,86},{179,-56},{0,-14}});
            auto window=m.curve({{-109,-18},{-75,44},{75,44},{109,-18}});
            m.plate(socket,Cast,lower,43,5,{window});
            m.insert(socket,window,29);
        }
        auto band=m.curve({{-185,-55},{-152,-25},{194,-24},{242,-59},{241,59},{194,24},{-152,25},{-185,55}});
        m.plate(rail,Cast,band,24,5);
        for(double x:{-180.,249.}){
            auto brace=rail.at(x);
            m.slab(brace,Machined,54,356,34,21,6);
        }
    }
    m.fit({.7,.56,.48});
}

inline void cell(Model &m){
    Frame f=Frame{};
    m.slab(f.at(0,51),Recess,314,99,114,19,7);
    m.slab(f.at(0,53),Cast,325,103,127,23,9);
    for(int s:{1,-1}){
        auto face=f.mirror(s).at(0,54,60);
        auto top=m.curve({{-126,43},{-28,42},{46,22},{-10,-9},{-60,-4}});
        auto rear=m.curve({{18,35},{124,32},{109,6},{67,8}});
        auto nose=m.curve({{-131,15},{-40,-30},{-129,-29}});
        auto bottom=m.curve({{1,-32},{47,3},{121,-5},{126,-33}});
        m.plate(face,Machined,rect(0,0,323,104,19,m.round()),20,3,{top,rear,nose,bottom});
        for(auto c:{top,rear,nose,bottom})m.insert(face,c,15);
        for(int t:{1,-1})for(int i:{1,-1}){
            auto seat=face.at(143*t,i*32);
            m.disc(seat,Rim,17,25,0,3,m.q(32,16,8));m.bolt(seat.at(0,0,13),10);
        }
    }
    m.slab(f.at(21,105).top(),Pearl,247,116,13,19,5);
    m.slab(f.at(23,110).top(),Pearl,226,91,9,16,4);
    auto handle=f.at(-126,115).end(-1);
    auto silhouette=m.curve({{-72,-37},{-61,1},{-36,42},{36,42},{61,1},{72,-37}});
    m.plate(handle,Machined,silhouette,33,4,{rect(0,4,83,37,15,m.round())});
    for(int s:{-1,1}){
        auto mount=f.mirror(s).at(-126,108,52).turn(.39);
        m.plate(mount,Red,m.curve({{-14,-5},{-4,19},{12,23},{4,-8}}),5,1);
    }
    auto face=f.at(-162,50).end(-1);
    for(auto [finish,i]:vector<std::pair<Finish,int>>{{Rim,0},{Black,1},{Red,2},{Recess,3},{Black,4}}){
        m.slab(face.at(0,0,i*1.3),finish,94-i*8.,69-i*8.,3,13-i*1.4,.7);
    }
    for(int i=-2;i<=2;i++)m.slab(face.at(i*10,0,9),Gold,5,16,5,1,.6);
    auto aft=f.at(161,51).end();
    m.slab(aft,Machined,84,71,6,9,2);
    m.slab(aft.at(0,0,3),Pad,67,56,4,6,1);
    for(int t:{-1,1})for(int s:{-1,1}){
        m.bolt(face.at(46*s,34*t,3),6);m.bolt(aft.at(46*s,34*t,3),6);
        m.bolt(f.at(131*t,1,46*s).top().mirror(-1),7);
    }
    for(int s:{1,-1})m.slab(f.at(0,1,28*s),Rim,185,7,8,2,1);
    m.fit({.33,.155,.147});
}
} // namespace model
