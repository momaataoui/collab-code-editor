import jwt from 'jsonwebtoken';

// JWT signing and Express authentication middleware.
const JWT_SECRET = process.env.JWT_SECRET || 'dev-collab-secret-change-in-prod';

/** Signs a 7-day JWT containing user ID, username, and email. */
export function signToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      username: user.username,
      email: user.email,
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

/** Verifies a JWT string and returns its decoded payload, or `null` if invalid. */
export function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

/** Extracts the Bearer token from the Authorization header if present. */
function extractBearer(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  return header.slice(7).trim();
}

/** Express middleware that requires a valid JWT and attaches `req.user`. */
export function requireAuth(req, res, next) {
  const payload = verifyToken(extractBearer(req));
  if (!payload) {
    return res.status(401).json({ message: 'Authentification requise' });
  }
  req.user = payload;
  next();
}

/** Express middleware that attaches `req.user` when a valid JWT is present, or `null` for guests. */
export function optionalAuth(req, res, next) {
  const payload = verifyToken(extractBearer(req));
  req.user = payload || null;
  next();
}
