// Discovery: searching, browsing and Related Documents. Read-only: everything it holds is rebuilt from the other contexts.
// This file is the context's only public entry point: other code imports from here, never from
// the files beside it (eslint-plugin-boundaries enforces this). Its tables live in its own
// PostgreSQL schema, "discovery".
export {};
