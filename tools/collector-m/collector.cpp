#include "glb.hpp"
#include "hull.hpp"
#include "track.hpp"
#include "arm.hpp"
#include "power.hpp"
#include "instruments.hpp"

using namespace model;

// The client uses +X forward. Keep the angles and centres in one place for the
// individual GLBs, the assembled showcase and the client's installed parts.
const vector<Mount> sockets={
    {"hull-m",{0,.51,0},pi},
    {"left-medium",{0,0,-1.188}},{"right-medium",{0,0,1.188}},
    {"motor-heavy",{1.445,.069,-.577},-pi/2},{"motor-heavy",{1.445,.069,.577},pi/2},
    {"manipulator",{1.946,.859,-.554},-.022},{"manipulator",{1.946,.859,.554},.022},
    {"cell",{1.363,.869,.393},pi},{"cpu",{1.363,.862,-.393},pi},{"radio",{1.363,.862,0},pi},
    {"locator",{-.047,.933,-.749},pi}
};
static string layout(){
    vector<string> list;
    for(auto &s:sockets){
        ostringstream json;json<<std::setprecision(12);
        json<<R"({"key":")"<<s.key<<R"(","at":)"<<s.position<<R"(,"yaw":)"<<s.yaw<<'}';
        list.push_back(json.str());
    }
    return R"({"collectorMounts":)"+array(list)+"}";
}
static void assemble(const std::map<string,Model> &models,const path &dest,bool withLocator){
    Glb glb;
    std::map<string,int> counts;
    for(auto &s:sockets){
        if(!withLocator&&s.key=="locator")continue;
        glb.place(models.at(s.key),s.position,s.yaw," #"+to_string(++counts[s.key]));
    }
    glb.save(dest/(withLocator?"collector-m-locator.glb":"collector-m.glb"));
}
int main(int argc,char** argv){
    if(argc!=2){
        std::cerr<<"Usage: collector <output-directory>\n";
        return 2;
    }
    path output=argv[1];
    for(auto level:{Studio,Game,Far}){
        path dest=output/(level==Studio?"masters":level==Game?"game":"distant");
        std::cout<<dest.string()<<"\n";
        std::map<string,Model> models;
        auto create=[&](string key,auto build){
            Model m(level,key);
            build(m);
            Glb glb;
            glb.place(m,{},0,"",key=="hull-m"?layout():"");
            glb.save(dest/(key+".glb"));
            models.emplace(key,std::move(m));
        };
        create("hull-m",hull);
        create("manipulator",arm);
        create("motor-heavy",motor);
        create("cell",cell);
        create("cpu",[](Model &m){electronics(m,false);});
        create("radio",[](Model &m){electronics(m,true);});
        create("locator",locator);
        create("left-medium",[](Model &m){track(m,-1);});
        create("right-medium",[](Model &m){track(m,1);});
        assemble(models,dest,false);
        assemble(models,dest,true);
    }
}
