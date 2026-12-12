#pragma once
#include "geometry.hpp"

namespace model {
inline Loop belt(double radius,int steps){
    Loop loop;
    for(int s:{1,-1})for(int i=0;i<=steps;i++){
        double a=pi*(double(i)/steps-.5);
        loop.push_back({s*(1.25+radius*cos(a)),s*radius*sin(a)});
    }
    return loop;
}
inline void track(Model &m,int side){
    Frame f=Frame{}.mirror(side);
    int n=m.q(36,20,10);
    auto band=[&](Finish mat,double r,double inner,double width,double edge){
        m.plate(f,mat,belt(r,n),width,edge,{belt(inner,n)});
    };
    band(Rubber,.503,.452,.493,.012);
    band(Recess,.46,.424,.465,.009);
    band(Machined,.432,.39,.45,.008);
    // The lower cut-outs pass through the casting. Only the two upper pockets
    // have a coloured web, facing away from the hull.
    vector<Loop> holes{m.curve({{-1.36,0},{-1.11,.292},{-.681,.384},{.681,.384},{1.11,.292},{1.36,0},
                                      {1.09,-.249},{.776,-.369},{-.776,-.369},{-1.09,-.249}})};
    for(int s:{1,-1}){
        auto top=m.curve({{.827,.375},{1.292,.377},{1.45,.125},{1.362,.12},{1.158,.261}});
        auto lower=m.curve({{1.114,-.35},{1.403,-.349},{1.538,-.149},{1.41,-.162}});
        auto cut=m.curve({{1.361,.364},{1.536,.281},{1.632,.071},{1.5,.165}});
        holes.push_back(offset(top,0,0,s));holes.push_back(offset(lower,0,0,s));
        holes.push_back(offset(cut,0,0,s));
        m.insert(f.at(0,0,.097),offset(top,0,0,s),.122);
        m.plate(f.at(0,0,-.079),Recess,offset(top,0,0,s),.094,.008);
    }
    m.plate(f,Cast,belt(.406,n),.365,.012,holes);
    for(int s:{-1,1}){
        auto a=f.at(s*1.479);
        m.disc(a,Recess,.134,.399,.074,.009);
        m.disc(a.at(0,0,.193),Rim,.118,.053,.08,.006);
        m.disc(a.at(0,0,.195),Black,.08,.016);
        m.studs(a.at(0,0,.221),.1,8,.01);
        auto inner=a.mirror(-1);
        m.disc(inner.at(0,0,.202),Machined,.124,.108,.061,.012);
        m.disc(inner.at(0,0,.185),Black,.067,.028);
        m.studs(inner.at(0,0,.256),.095,6,.013);
        for(int t:{-1,1}){
            auto tab=f.at(1.295*s,.4*t,.218);
            m.disc(tab,Rim,.024,.024,0,.004,m.q(24,12,8));m.bolt(tab.at(0,0,.013),.013);
        }
    }
    // Constant pitch around the straight runs and both half-circles.
    int count=m.q(84,84,54);
    const double r=.524,length=5+2*pi*r,pitch=length/count;
    for(int i=0;i<count;i++){
        double d=(i+.5)*pitch;
        Frame shoe=f;
        if(d>length/2){shoe=shoe.turn(pi);d-=length/2;}
        if(d<=2.5)shoe=shoe.at(d-1.25,r);
        else {
            double a=(d-2.5)/r;
            shoe=shoe.at(1.25+r*sin(a),r*cos(a)).turn(-a);
        }
        m.slab(shoe.top(),Pad,pitch*.88,.56,.052,m.level==Far?0:.017,m.level==Studio?.006:0);
        if(m.level==Studio)for(int s:{-1,1})m.slab(shoe.at(0,-.014,s*.258),Rubber,pitch*.95,.031,.034,.006,.003);
    }
    m.fit({3.6,1.1,.56});
}
} // namespace model
