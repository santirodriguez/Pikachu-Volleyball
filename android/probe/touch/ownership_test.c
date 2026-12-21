#include "ownership.h"
#include "cadence.h"
#include <assert.h>

int main(void) {
    Cadence c = {0};
    record_step(&c,false,0);
    record_step(&c,false,40);
    record_step(&c,false,100);
    record_step(&c,false,161);
    c.valid=false;
    record_step(&c,true,30000);
    record_step(&c,true,30040);
    assert(c.intervals[0]==3 && c.late[0]==1);
    assert(c.intervals[1]==1 && c.late[1]==0);

    Ownership s = {0};
    for (const char *k = "LRUDJH"; *k; k++) {
        for (unsigned a=0; a<=ALT_TWO; a++) {
            for (unsigned b=0; b<=ALT_TWO; b++) {
                if (a==b) continue;
                assert(transition(&s,0,*k,a,true));
                assert(!transition(&s,0,*k,a,true));
                assert(!transition(&s,0,*k,b,true));
                assert(transition(&s,1,*k,a,true));
                assert(!transition(&s,0,*k,a,false));
                assert(transition(&s,1,*k,a,false));
                assert(transition(&s,0,*k,b,false));
                assert(!transition(&s,0,*k,b,false));
            }
        }
    }
    assert(transition(&s,0,'L',PAD_ONE,true));
    memset(&s,0,sizeof s);
    assert(!transition(&s,0,'L',PAD_ONE,false));
    assert(transition(&s,0,'L',PAD_ONE,true));
    return 0;
}
