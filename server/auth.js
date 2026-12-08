/* JWT authentication middleware. Tokens are sent as "Authorization: Bearer <token>". */
const jwt = require("jsonwebtoken");
const { HttpError } = require("./lib");

function makeAuth(db, secret) {
  const sign = (user) => jwt.sign({ sub: user.id }, secret, { expiresIn: "7d" });

  // Attaches req.user when a valid token is present; never rejects.
  async function optional(req, res, next) {
    const h = req.headers.authorization || "";
    const token = h.startsWith("Bearer ") ? h.slice(7) : null;
    if (!token) return next();
    try {
      const { sub } = jwt.verify(token, secret);
      const user = await db("users").where({ id: sub }).first();
      if (user && user.status === "active") req.user = user;
      else if (user && user.status === "suspended") req.suspended = true;
    } catch (e) { /* invalid or expired token → treated as logged out */ }
    next();
  }
  function required(req, res, next) {
    if (req.user) return next();
    next(new HttpError(401, req.suspended ? "Your account has been suspended. Contact support." : "Please log in to continue."));
  }
  function admin(req, res, next) {
    if (!req.user) return next(new HttpError(401, "Please log in to continue."));
    if (!(req.user.is_admin === true || req.user.is_admin === 1)) return next(new HttpError(403, "Admins only."));
    next();
  }
  return { sign, optional, required, admin };
}

module.exports = { makeAuth };
