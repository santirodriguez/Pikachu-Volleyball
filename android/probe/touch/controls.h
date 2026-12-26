// Draw in a local unit circle so artwork and touch targets share one layout.
typedef struct { SDL_Renderer *r; float x,y,size,alpha; } Dial;

static SDL_Vertex vertex(Dial d, float x, float y, Uint32 rgb) {
    return (SDL_Vertex){{d.x+x*d.size,d.y+y*d.size},
        {((rgb>>16)&255)/255.f,((rgb>>8)&255)/255.f,(rgb&255)/255.f,d.alpha},{0,0}};
}

static void arc(Dial d,float inner,float outer,float start,float end,int n,Uint32 rgb) {
    SDL_Vertex v[146];
    int indices[432];
    for(int j=0;j<=n;j++){
        float angle=start+(end-start)*j/n;
        float x=SDL_cosf(angle),y=SDL_sinf(angle);
        int k=2*j;
        v[k]=vertex(d,x*inner,y*inner,rgb);
        v[k+1]=vertex(d,x*outer,y*outer,rgb);
        if(j<n){
            int quad[]={k,k+1,k+2,k+1,k+3,k+2};
            SDL_memcpy(indices+j*6,quad,sizeof quad);
        }
    }
    SDL_RenderGeometry(d.r,NULL,v,2*n+2,indices,6*n);
}

static void circle(Dial d,float radius,Uint32 rgb) {
    arc(d,0,radius,0,6.2831853f,72,rgb);
}

static void chevron(Dial d,float angle,float distance,float s,Uint32 rgb) {
    float x=SDL_cosf(angle),y=SDL_sinf(angle);
    const float points[][2]={{-.55f,-1},{.45f,0},{-.55f,1},{.1f,1},{1.1f,0},{.1f,-1}};
    const int indices[]={0,1,5,1,4,5,1,2,3,1,3,4};
    SDL_Vertex v[6];
    for(int i=0;i<6;i++){
        float u=distance+s*points[i][0],w=s*points[i][1];
        v[i]=vertex(d,x*u-y*w,y*u+x*w,rgb);
    }
    SDL_RenderGeometry(d.r,NULL,v,6,indices,12);
}

static void action_button(SDL_Renderer *r,SDL_FRect area,bool jump,bool pressed,float alpha) {
    Dial d={r,area.x+area.w/2,area.y+area.h/2,SDL_min(area.w,area.h)*.49f,alpha};
    d.y+=.055f*d.size;
    circle(d,1,jump?0x106d89:0xa53e27);
    if(!pressed) d.y-=.11f*d.size;
    circle(d,1,jump?0x8ff9ff:0xffef9a);
    circle(d,.935f,jump?0x147a97:0xe68719);
    circle(d,.88f,pressed?0xfffce3:jump?0x52d9ec:0xffc735);
    arc(d,.79f,.84f,3.75f,5.27f,20,jump?0xbbffff:0xffec88);
    if(jump) {
        chevron(d,-1.5707963f,.14f,.45f,0x102d46);
        chevron(d,-1.5707963f,-.28f,.32f,0x102d46);
    } else {
        const float pts[][2]={{.02f,-.66f},{-.48f,.10f},{-.05f,.10f},
            {-.19f,.70f},{.50f,-.13f},{.10f,-.13f},{.36f,-.66f}};
        SDL_Vertex v[7];
        for(int i=0;i<7;i++) v[i]=vertex(d,pts[i][0],pts[i][1],0x31263a);
        const int idx[]={0,1,2,0,2,5,0,5,6,2,3,4,2,4,5};
        SDL_RenderGeometry(r,NULL,v,7,idx,15);
    }
}

// Decode the continuous pad position independently of the eight game directions.
static float thumb_component(int packed, int shift) {
    return (((packed >> shift) & 127) - 63) / 63.f;
}

static void draw_controls(SDL_Renderer *r,Lab *l) {
    float alpha=l->dim?.70f:1.f;
    Dial d={r,l->pad.x+l->pad.w/2,l->pad.y+l->pad.h/2,l->pad.w*.495f,alpha};
    circle(d,1,0x477695);
    circle(d,.98f,0x10263e);
    const int dirs[]={5,8,7,6,3,0,1,2};
    int dir=l->direction&15;
    for(int i=0;i<8;i++){
        float a=i*.78539816f;
        bool active=dir==dirs[i],enabled=!l->split || dirs[i]>=3;
        arc(d,.34f,.936f,a-.37f,a+.37f,10,
            !enabled?0x142d45:active?0x52e4d1:i%2?0x1b405e:0x255978);
        if(enabled) chevron(d,a,.65f,i%2?.15f:.168f,
            active?0x082c3d:i%2?0xc4e8f8:0xedfcff);
    }
    int thumb=send_input(l,"thumb","",0,0,0);
    if(thumb>0) {
        d.x+=thumb_component(thumb,0)*d.size;
        d.y+=thumb_component(thumb,7)*d.size;
    }
    circle(d,.265f,0x457796);
    circle(d,.235f,0x122d49);
    if(thumb>0) {
        d.x+=thumb_component(thumb,14)*d.size*.48f;
        d.y+=thumb_component(thumb,21)*d.size*.48f;
        circle(d,.204f,0x082c3d);
        circle(d,.178f,dir==4?0x79acc6:0x52e4d1);
        circle(d,.119f,0x164765);
        circle(d,.067f,0xc4e8f8);
    } else {
        if(dir<9) {
            d.x+=((dir%3)-1)*d.size*.125f;
            d.y+=((dir/3)-1)*d.size*.125f;
        }
        circle(d,.117f,dir==4?0x79acc6:0x52e4d1);
    }
    action_button(r,l->hit,false,(l->direction&16)||l->v[SWING],alpha);
    if(l->split) action_button(r,l->jump,true,dir<3,alpha);
}
