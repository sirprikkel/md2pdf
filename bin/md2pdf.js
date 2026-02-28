#!/usr/bin/env node

import('../dist/cli/index.js').then((m) => m.run()).catch((err) => {
  process.stderr.write(`md2pdf: ${err.message}\n`);
  process.exit(1);
});
