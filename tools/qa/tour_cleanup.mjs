// Tour-only cleanup through the resident banner's existing Later control.
export async function dismissTourCoach(page) {
  const deadline = Date.now() + 2500;
  const result = { observed: 'unknown', attemptedClick: false, success: false, outcome: 'failed' };
  let stage = 'inspect banner';
  const remaining = () => {
    const ms = deadline - Date.now();
    if (ms <= 0) throw new Error('2500 ms dismissal deadline exceeded');
    return ms;
  };
  try {
    const banner = page.locator('#resident-coach');
    const count = await banner.count();
    result.observed = count === 0 ? 'absent' : await banner.isVisible() ? 'visible' : 'hidden';
    if (result.observed !== 'visible') {
      return { ...result, success: true, outcome: 'noop', finalState: result.observed };
    }
    stage = 'find an actionable Later control';
    const later = banner.locator('[data-coach="resident.later"]');
    if (await later.count() !== 1 || !await later.isVisible() || !await later.isEnabled()) {
      throw new Error('visible banner needs exactly one visible, enabled Later control');
    }
    stage = 'click Later';
    const clickTimeout = remaining();
    result.attemptedClick = true;
    await later.click({ timeout: clickTimeout });
    stage = 'wait for banner to hide after clicking Later';
    await banner.waitFor({ state: 'hidden', timeout: remaining() });
    return { ...result, success: true, outcome: 'dismissed', finalState: await banner.count() ? 'hidden' : 'absent' };
  } catch (cause) {
    const error = new Error(`Tour cleanup of #resident-coach via [data-coach="resident.later"] failed: ${stage}: ${cause.message}`, { cause });
    error.cleanup = { ...result, diagnostic: error.message };
    throw error;
  }
}
