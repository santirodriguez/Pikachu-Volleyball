#ifndef PULSE_CADENCE_H
#define PULSE_CADENCE_H
#include <stdbool.h>
#include <stdint.h>

// Count gaps between simulation starts. Exclude the first tick after any reset.
typedef struct {
    uint64_t previous;
    bool valid;
    int intervals[2], late[2];
} Cadence;

static inline void record_step(Cadence *c, bool split, uint64_t now) {
    if (c->valid && now >= c->previous && c->intervals[split] < INT32_MAX) {
        c->intervals[split]++;
        if (now - c->previous > 60) c->late[split]++;
    }
    c->previous = now;
    c->valid = true;
}
#endif
