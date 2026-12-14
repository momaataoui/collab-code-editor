import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-collab-secret-change-in-prod';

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

export function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

function extractBearer(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  return header.slice(7).trim();
}

export function requireAuth(req, res, next) {
  const payload = verifyToken(extractBearer(req));
  if (!payload) {
    return res.status(401).json({ message: 'Authentification requise' });
  }
  req.user = payload;
  next();
}

export function optionalAuth(req, res, next) {
  const payload = verifyToken(extractBearer(req));
  req.user = payload || null;
  next();
}
