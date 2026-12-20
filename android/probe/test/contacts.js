// Run after the packaged function with Node or the pinned QuickJS shell.
const samples = [0, 1, 1, 3, 2, 0, 3, 0, 2, 0];
const expected = [0, 1, 1, 2, 2, 2, 4, 4, 5, 5];
const counts = samples.map(contact);
if (JSON.stringify(counts) !== JSON.stringify(expected)) {
    throw Error('Edge mismatch: ' + JSON.stringify(counts));
}
console.log(JSON.stringify(counts));
