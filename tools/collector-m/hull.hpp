#pragma once
#include "geometry.hpp"

namespace model {
// Drawing coordinates in metres. The three recessed service covers face -X.
// Port and starboard are built from the same section and tapered at the eyes.
inline void rail(Model &m,int side){
    Frame f=Frame{}.mirror(side).at(0,0,.752);
    m.group(side<0?"Port spar":"Starboard spar",0);
    Loop outer=m.curve({
        {-1.93,.035},{-1.91,.37},{-1.73,.63},{-1.38,.768},{-1.12,.675},{-.77,.478},
        {-.45,.395},{.5,.436},{.89,.525},{1.25,.84},{1.62,1.18},{1.75,1.401},
        {1.938,1.409},{2.02,1.23},{1.815,1.047},{1.736,.689},{1.816,.445},{1.984,.284},
        {1.984,.006},{1.76,.006},{1.55,.038},{.82,.014},{-.55,.01},{-1.25,.04},{-1.65,-.018}});
    Loop prow=m.curve({{-1.559,.225},{-1.451,.57},{-1.292,.598},{-.825,.362},{-1.045,.287}});
    Loop noseFlute=m.curve({{-1.738,.307},{-1.71,.561},{-1.547,.648},{-1.49,.592},{-1.61,.327}});
    Loop blade=m.curve({{-1.524,.092},{-1.212,.202},{-.59,.349},{-.448,.267},{-.53,.121},{-.834,.081}});
    Loop slot=m.curve({{-.317,.087},{-.177,.277},{.061,.319},{.567,.332},{.715,.103},{.591,.085}});
    Loop delta=m.curve({{.696,.319},{.988,.495},{.904,.065},{.807,.099}});
    Loop arch=m.curve({{.988,.107},{1.116,.43},{1.34,.523},{1.626,.436},{1.78,.108}});
    Loop fin=m.curve({{1.267,.677},{1.764,1.192},{1.673,.492},{1.591,.525}});
    Loop eye=oval(1.848,1.266,.072,.072,m.q(40,20,12));
    m.plate(f,Cast,outer,.196,.016,{prow,noseFlute,blade,slot,delta,arch,fin,eye});
    for(auto &c:{noseFlute,blade,delta})m.insert(f,c,.145);
    // A second perforated web forms the recessed red fillet at the root of each fin.
    auto light=m.curve({{1.398,.702},{1.747,1.137},{1.643,.617},{1.576,.596}});
    m.plate(f,Red,fin,.082,.005,{light});
    Frame eyeB=f.at(1.848,1.266);
    m.disc(eyeB,Machined,.125,.211,.075,.009);
    for(int s:{-1,1}){
        auto rim=eyeB.mirror(s).at(0,0,.105);
        m.disc(rim,Rim,.109,.012,.075,.004);
        if(m.level==Studio)m.disc(rim.at(0,0,.006),Recess,.102,.002,.099);
        auto trim=f.mirror(s).at(0,0,.096);
        m.plate(trim,Pearl,m.curve({{.964,.538},{1.178,.805},{1.29,.771},{1.298,.635},{1.187,.552}}),.017,.005);
        for(auto p:Loop{{1.18,.679},{1.262,.654},{1.751,1.162},{-.49,.367},{.601,.386},{-.197,.046},{1.879,.121}})
            m.bolt(trim.at(p.x,p.y,.009),.014);
    }
    // Move the entire section, including the bore liner, to the swept centreline.
    for(auto &[_,mesh]:m.parts[m.current].meshes)for(auto &v:mesh.vertices){
        auto &p=v.p;double rise=std::clamp((p.y-.4)/.85,0.,1.);
        double flare=std::max(0.,(-p.x-1)*.047)-.026*rise;
        double taper=1-.46*rise;
        p.z=(p.z-side*.752)*taper+side*(.752+flare);
        v.n=V{v.n.x,v.n.y,v.n.z/taper}.unit();
    }
}
inline void hull(Model &m){
    for(int s:{-1,1})rail(m,s);
    m.group("Front bridge",0);
    Frame front=Frame{}.at(-1.73).end(-1);
    Loop outline=m.curve({{-.868,.022},{-.952,.307},{-.794,.483},{-.674,.416},
                         {-.583,.243},{.583,.243},{.674,.416},{.794,.483},{.952,.307},{.868,.022},
                         {.628,.012},{.406,.066},{.23,.019},{-.23,.019},{-.406,.066},{-.628,.012}});
    Loop port=m.curve({{-.571,.068},{-.475,.187},{-.243,.19},{-.156,.067},{-.336,.097}});
    Loop star=offset(port,0,0,-1);
    m.plate(front,Cast,outline,.35,.013,{port,star,m.curve({{-.144,.185},{.144,.185},{.089,.061},{-.089,.061}})});
    for(auto c:{port,star})m.insert(front.at(0,0,.045),c,.232);
    // Broad tubular couplings, open all the way through the outer machined flange.
    for(int s:{-1,1}){
        auto a=front.at(s*.776,.252,.073);
        m.disc(a,Recess,.239,.21,.128,.018);
        m.disc(a.at(0,0,-.061),Pearl,.261,.115,.19,.017);
        m.disc(a.at(0,0,.01),Cast,.237,.024,.195,.005);
        m.disc(a.at(0,0,.029),Black,.149,.17,0,.008);
        m.disc(a.at(0,0,.092),Machined,.208,.184,.131,.011);
        m.disc(a.at(0,0,.182),Rim,.205,.021,.149,.006);
        m.disc(a.at(0,0,.155),Red,.133,.008,.123,.002);
        m.disc(a.at(0,0,.12),Black,.123,.004);
        m.disc(a.at(0,0,.125),Recess,.116,.005,.107);
        auto strap=a.at(0,.177,-.06).top().turn(s*.09);
        m.slab(strap,Pearl,.23,.15,.058,.053,.015);
        m.bolt(strap.at(0,0,.03),.023);
        m.studs(a.at(0,0,.193),.177,10,.014);
        if(m.level==Studio){
            m.disc(a.at(0,0,.193),Cast,.199,.001,.197);
            m.disc(a.at(0,0,.192),Cast,.157,.002,.154);
        }
    }
    auto deck=Frame{}.at(-1.357,.235).turn(.233).top();
    m.slab(deck.at(0,0,-.085),Cast,1.10,1.425,.14,.132,.029);
    vector<Loop> bays;
    for(int i:{-1,0,1})bays.push_back(rect(0,i*.398,.723,.364,.066,m.round()));
    m.plate(deck, Machined,rect(0,0,.859,1.316,.083,m.round()),.075,.011,bays);
    m.plate(deck.at(0,0,.042),Cast,rect(0,0,.851,1.312,.078,m.round()),.032,.006,bays);
    for(int i:{-1,0,1}){
        Frame socket=deck.at(0,i*.398,.014);
        if(m.level==Far){
            m.slab(socket.at(0,0,.047),Pad,.674,.332,.083,.045);
            m.slab(socket.at(-.325,0,.074),Rim,.074,.157,.054);
            continue;
        }
        m.slab(socket,Black,.72,.359,.081,.063,.01);
        m.slab(socket.at(0,0,.043),Cast,.652,.306,.057,.044,.008);
        m.slab(socket.at(.014,0,.079),i==1?Rim:Pad,.516,.252,.033,.026,.008);
        int n=i==-1?m.q(16,10,5):i==0?m.q(17,11,5):3;
        for(int j=0;j<n;j++){
            auto face=socket.at(.014,0,.099);
            if(i<0)m.slab(face.at(0,(j-(n-1)*.5)*.229/n),Recess,.478,.14/n,.025);
            else m.slab(face.at((j-(n-1)*.5)*.479/n),i?Machined:Recess,.453/n,.214,.014,.005,.002);
        }
        m.slab(socket.at(-.325,0,.074),Rim,.074,.157,.054,.014,.006);
        m.slab(socket.at(-.361,0,.072),Red,.01,.111,.021,.004);
        for(int s:{-1,1})for(int t:{-1,1})m.bolt(socket.at(.301*s,.131*t,.073),.015);
        auto cover=Frame{}.at(-1.355,.075,i*.405).top().mirror(-1);
        m.slab(cover,Recess,1.088,.38,.068,.071,.011);
        m.slab(cover.at(0,0,.036),Machined,1.023,.323,.016,.055,.005);
        for(int s:{-1,1})for(int t:{-1,1})m.bolt(cover.at(s*.445,t*.114,.048),.018);
    }
    m.group("Crossmembers",0);
    for(double x:{-.627,1.76}){
        bool aft=x>0;
        Frame f=Frame{}.at(x,.183).end(aft?1:-1);
        auto hole=m.curve({{-.546,-.079},{-.365,.076},{.365,.076},{.546,-.079}});
        m.plate(f,Cast,rect(0,0,1.543,.302,.109,m.round()),.211,.022,{hole});
        for(int s:{-1,1}){
            m.slab(f.at(s*.589,0,.005),Machined,.171,.302,.241,.048,.013);
            for(double t:{-.089,.089})m.bolt(f.at(s*.589,t,.126),.031);
            for(int t:{1,-1}){
                Frame post=Frame{}.at(x,.184+t*.157,s*.535).top().mirror(t);
                m.disc(post,Recess,.096,.03,.03,.004);
                m.disc(post.at(0,0,.024),Rim,.074,.045,.045,.006);
                m.disc(post.at(0,0,.016),Black,.048,.013);
            }
        }
    }
    // Pierced bridge behind the three cartridge bays and the two arm foundations.
    vector<Loop> vents;
    for(int i:{-1,0,1})vents.push_back(rect(0,.388*i,.169,.31,.053,m.round()));
    m.plate(Frame{}.at(-.829,.285).top(),Cast,rect(0,0,.272,1.446,.07,m.round()),.108,.014,vents);
    for(int s:{-1,1}){
        Frame f=Frame{}.mirror(s);
        for(double x:{-.63,.014,.376}){
            if(m.level==Far)continue;
            Frame cap=f.at(x,x<0?.423:.418+.061*x,.754).top();
            m.disc(cap,Cast,.071,.029,.026,.005,m.q(24,16,8));
            m.bolt(cap.at(0,0,.011),.029);
        }
        auto loop=f.at(.054,.446,.754);
        m.plate(loop,Rim,rect(0,0,.168,.126,.041,m.round()),.033,.006,
                {rect(0,0,.125,.085,.027,m.round())});
        m.slab(loop.at(0,-.013),Recess,.198,.046,.066,.014,.005);
        for(double x:{-1.479,1.479}){
            auto shoe=f.at(x,.055,.806);
            m.slab(shoe,Recess,.221,.111,.178,.041,.013);
            m.disc(shoe.at(0,-.014,.092),Machined,.068,.135,.024,.004);
        }
        if(m.level==Studio){
            for(double x:{-.45,-.33,-.177,.172,.291,.46,.54}){
                m.bolt(f.at(x,.403+std::max(0.,x)*.087,.811).top(),.012);
            }
            auto fin=f.at(1.307,.867,.732).turn(.773).top();
            m.plate(fin,Recess,oval(0,0,.19,.028,24),.029,.006);
            m.bolt(fin.at(-.131,0,.022),.013);
            m.bolt(fin.at(.146,0,.022),.013);
        }
    }
    m.fit({4,1.28,2});
}
} // namespace model
