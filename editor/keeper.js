// Puts the finished video on the phone's own storage piece by piece, for browsers that can only do that away from the screen (iPhones on iOS 18).
let h;
onmessage = async ({ data: d }) => {
  try {
    if (d.name) { h = await (await (await navigator.storage.getDirectory()).getFileHandle(d.name, { create: true })).createSyncAccessHandle(); h.truncate(0); }
    else if (d.data) { const b = new Uint8Array(d.data); let o = 0; while (o < b.length) { const n = h.write(b.subarray(o), { at: d.at + o }); if (!n) throw new Error('Your phone is out of room. Free some space and save again.'); o += n; } }
    else if (d.done) { h.flush(); h.close(); h = null; }
    postMessage({ id: d.id });
  } catch (e) { postMessage({ id: d.id, error: e?.name === 'QuotaExceededError' ? 'Your phone is out of room. Free some space and save again.' : String(e?.message || e) }); }
};
