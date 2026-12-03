/* A missing dev server used to surface as `page.goto: net::ERR_CONNECTION_REFUSED`
   from inside whichever script happened to be running, which reads like a page bug
   and is not one. Every harness that drives a live server calls this first. */
export async function requireDevServer(base) {
  try {
    const res = await fetch(base, { signal: AbortSignal.timeout(4000) });
    if (res.ok) return;
    fail(base, `answered ${res.status}`);
  } catch (error) {
    fail(base, error?.cause?.code ?? error?.message ?? 'unreachable');
  }
}

function fail(base, reason) {
  console.error(
    `dev server: ${base} ${reason}.\n` +
      '  These checks drive a running app, not a build. Start it first:\n' +
      '    npm run dev -- --port 5178 --strictPort\n' +
      '  (or point PC_BASE at another origin)',
  );
  process.exit(1);
}
