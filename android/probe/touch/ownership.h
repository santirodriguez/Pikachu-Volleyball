#ifndef PULSE_OWNERSHIP_H
#define PULSE_OWNERSHIP_H
#include <stdbool.h>
#include <string.h>

// One bit per physical binding, independent of its logical action.
typedef struct { unsigned held[2][6]; } Ownership;
enum { KEYBOARD, KEY_ALT, PAD_ONE, PAD_TWO, STICK_ONE, STICK_TWO, ALT_ONE, ALT_TWO };

static inline bool transition(Ownership *state, int player, char key, unsigned binding, bool down) {
    static const char keys[] = "LRUDJH";
    const char *at = strchr(keys, key);
    if (!key || !at || player < 0 || player > 1 || binding > ALT_TWO) return false;
    unsigned *mask = &state->held[player][at-keys];
    unsigned before = *mask;
    if (down) *mask |= 1u << binding;
    else *mask &= ~(1u << binding);
    return !!before != !!*mask;
}
#endif
