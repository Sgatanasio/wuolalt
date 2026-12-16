/**
 * Tells the operator that something is wrong (an ntfy push in production).
 * An alert carries only a fixed code, never content: no titles, addresses or row data.
 */
export interface Alerts {
	raise(code: string): Promise<void>;
}

/** Writes alerts to the log until the ntfy adapter exists. */
export const consoleAlerts: Alerts = {
	raise(code) {
		console.error(`alert: ${code}`);
		return Promise.resolve();
	}
};
