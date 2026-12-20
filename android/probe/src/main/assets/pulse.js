// One bit per sensor. Count simultaneous rising edges independently.
(() => {
  let count = 0;
  let previous = 0;
  return mask => {
    const edges = mask & ~previous;
    previous = mask;
    count += (edges & 1) + ((edges >> 1) & 1);
    return count;
  };
})()
