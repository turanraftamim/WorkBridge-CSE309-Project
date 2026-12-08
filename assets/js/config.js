/* WorkBridge front-end configuration.
   apiBase: where the WorkBridge server's API lives.
   - ""  → demo mode: no server, data is saved only in the visitor's browser.
   - "https://your-server.onrender.com/api" → live mode with a real database.
   When the site is served by the WorkBridge server itself, the server replaces
   this file automatically with { apiBase: "/api" }. */
window.WB_CONFIG = { apiBase: "https://workbridge-52dg.onrender.com/api" };
