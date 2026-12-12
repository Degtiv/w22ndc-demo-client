#pragma once
#include "geometry.hpp"

namespace model {
inline void joint(Model &m,Frame pivot,double radius){
    double r=radius;
    m.disc(pivot,Recess,r,1.96*r,0,.1*r);
    for(int s:{1,-1}){
        auto f=pivot.mirror(s);
        m.disc(f.at(0,0,r*.91),Pearl,r*.981,.34*r,.72*r,.056*r);
        m.disc(f.at(0,0,1.08*r),Recess,.806*r,.125*r,0,.035*r);
        m.disc(f.at(0,0,1.15*r),Rim,.716*r,.141*r,0,.041*r);
        m.disc(f.at(0,0,1.221*r),Machined,.61*r,.032*r,0,.012*r);
        if(m.level!=Far)m.lathe(f,Rim,{{.6*r,1.237*r},{.505*r,1.258*r},{.09*r,1.273*r},{0,1.273*r}});
        if(m.level==Studio){
            for(double size:{.55,.59,.65})m.disc(f.at(0,0,1.238*r),Cast,size*r,.005*r,(size-.008)*r);
            m.studs(f.at(0,0,1.082*r),r*.895,6,r*.035);
        }
    }
}
inline void link(Model &m,Frame f,double length,double r,double tip){
    // The full-length red lens is a web with an actual through opening.
    auto edge=m.curve({{0,.97*r},{length*.24,.792*r},{length*.72,.772*tip},{length,.957*tip},
                       {length,-.957*tip},{length*.74,-.792*tip},{length*.2,-.81*r},{0,-.975*r}});
    double a=(length-1.11*(r+tip))*.5,x=r*1.11+a,b=.291*(r+tip);
    auto slot=oval(x,0,a,b,m.segments());
    auto window=oval(x,0,a*.568,b*.65,m.segments());
    m.plate(f,Cast,edge,1.31*tip,.019,{slot});
    m.plate(f,Red,slot,.83*tip,.006,{window});
    for(int s:{1,-1}){
        auto face=f.mirror(s).at(0,0,.646*tip);
        auto trim=m.curve({{.43*r,.86*r},{length*.26,.767*r},{length*.83,.773*tip},
                           {length-.4*tip,.853*tip},{length-.81*tip,.53*tip},{length*.5,.663*tip},{.77*r,.57*r}});
        m.plate(face,Rim,offset(trim,0,0,1,s),.009,.003);
        for(double t:{.33,-.33}){
            m.bolt(face.at(.951*r,t*r,.004),r*.047);
            m.bolt(face.at(length-.96*tip,t*tip,.004),tip*.052);
        }
        if(m.level!=Far){
            auto accent=f.at(x,s*(r+tip)*.39).top().mirror(s);
            auto rib=f.mirror(s).at(0,0,.682*tip);
            m.plate(rib,Pearl,m.curve({{.34*r,.98*r},{1.34*r,.683*r},{.988*r,.286*r},
                          {.93*r,-.448*r},{1.24*r,-.695*r},{.34*r,-.88*r}}),.041,.008);
            m.bolt(rib.at(.998*r,.523*r,.022),r*.049);
            m.plate(accent,Recess,oval(0,0,a,.36*tip,m.q(28,14,8)),.014,.003);
            m.plate(accent.at(0,0,.007),Red,oval(0,0,a*.773,.24*tip,m.q(28,14,8)),.004,.001);
        }
    }
}
inline void hand(Model &m,Frame wrist,int parent){
    m.group("Wrist",parent,wrist.o);
    auto f=wrist.turn(-.173);
    m.slab(f.at(.113,0),Recess,.273,.099,.149,.04,.011);
    m.disc(f.at(.185).end(),Cast,.1,.132,0,.016);
    for(int s:{-1,1}){
        auto cheek=f.mirror(s).at(.113,0,.076);
        m.slab(cheek,Rim,.206,.091,.022,.038,.007);
        m.slab(cheek.at(0,0,.014),Recess,.176,.07,.009,.033,.003);
        for(double x:{-.056,.056}){
            auto eye=cheek.at(x,0,.02);
            m.disc(eye,Machined,.034,.021,0,.004,m.q(24,12,8));
            m.disc(eye.at(0,0,.01),Red,.024,.016,0,.004,m.q(20,12,8));
            if(m.level==Studio)m.disc(eye.at(.005,.007,.018),Lamp,.005,.002,0,0,8);
        }
    }
    int palm=m.current;
    m.disc(f.at(.227).end(),Recess,.095,.073,0,.005);
    for(int finger=0;finger<3;++finger){
        double rot=finger*2*pi/3;
        Frame ray{f.o,f.u,f.v*cos(rot)+f.w*sin(rot),f.w*cos(rot)-f.v*sin(rot)};
        auto p=ray.at(.229,.065);
        int jointParent=palm;
        for(int i=0;i<3;i++){
            const double sizes[]={.13,.114,.098},angles[]={.72,.016,-.481};
            double l=sizes[i],r=.031-.004*i;
            auto bone=p.turn(angles[i]+.173);
            jointParent=m.group("Finger "+std::to_string(finger+1)+"."+std::to_string(i+1),jointParent,p.o);
            m.disc(p,Recess,r*1.04,.084,0,.005,m.q(24,12,8));
            for(int s:{-1,1})m.bolt(p.mirror(s).at(0,0,.043),.011);
            m.slab(bone.at(l*.5),i==2?Machined:Pearl,l+.017,r*1.81,.063,r*.73,.008);
            m.slab(bone.at(l*.51,-.85*r),Rubber,l*.814,.019,.052,.006,.003);
            p.o=bone({l,0,0});
            if(i==2)m.disc(p,Cast,.017,.05,0,.003,12);
        }
    }
}
inline void arm(Model &m){
    auto base=Frame{}.top();
    m.disc(base.at(0,0,.014),Cast,.26,.028,0,.004);
    m.disc(base.at(0,0,.042),Recess,.237,.051,0,.005);
    m.disc(base.at(0,0,.067),Rim,.243,.017,0,.004);
    m.studs(base.mirror(-1),.213,12,.014);
    for(int j=0;j<10;j++){
        Frame f=Frame{}.top().turn(j*.2*pi).at(.225,0,.041);
        m.slab(f,Cast,.029,.085,.043,.007,.004);
        m.slab(f.at(.015),Lamp,.005,.067,.017,.001);
    }
    auto cradle=m.curve({{-.234,.074},{-.129,.345},{.093,.326},{.216,.074}});
    m.plate(Frame{},Cast,cradle,.223,.018);
    Frame p=Frame{}.at(0,.224);
    const double sizes[]={.962,.962*.93,.962*.70},angles[]={.685,-.257,-.474};
    const double radii[]={.159,.141,.116,.088};
    int parent=0;
    for(int i=0;i<3;i++){
        parent=m.group("Link "+std::to_string(i+1),parent,p.o);
        joint(m,p,radii[i]);
        Frame f=p.turn(angles[i]);
        link(m,f,sizes[i],radii[i],radii[i+1]);
        p.o=f({sizes[i],0,0});
    }
    joint(m,p,radii[3]);
    hand(m,p,parent);
    m.fit({3.05,.98,.51});
}
} // namespace model
