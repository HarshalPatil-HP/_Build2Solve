const os = require('node:os');
const { createOcrSession } = require('./ocr.service');

// Allow just one extra worker per server process. Small hosts stay sequential.
let extraBusy = false;
async function readPanels(files, read, canParallel = os.availableParallelism() >= 4 && os.freemem() > 1024 ** 3) {
  const parallel = files.length > 1 && canParallel && !extraBusy;
  const sessions = [createOcrSession()];
  if (parallel) {
    sessions.push(createOcrSession());
    extraBusy = true;
  }
  try {
    const results = [];
    for (let i = 0; i < files.length; i += sessions.length) {
      // Wait for both reads before disposing workers. Preserve panel order.
      const batch = await Promise.allSettled(files.slice(i, i + sessions.length)
        .map((file, j) => read(file, i + j, sessions[j])));
      for (const item of batch) {
        if (item.status === 'rejected') throw item.reason;
        results.push(item.value);
      }
    }
    return results;
  } finally {
    try { await Promise.all(sessions.map(session => session.close())); }
    finally { if (parallel) extraBusy = false; }
  }
}

module.exports = { readPanels };
