import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { requireAuth, signToken } from '../middleware/auth.js';

// Authentication REST endpoints: registration, login, and current-user profile.
const router = Router();
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** POST /api/auth/register — creates a new user account and returns a JWT. */
router.post('/register', async (req, res) => {
  const username = String(req.body?.username ?? '').trim().slice(0, 20);
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');

  if (username.length < 2) {
    return res.status(400).json({ message: 'Le pseudonyme doit contenir au moins 2 caractères' });
  }
  if (!EMAIL_REGEX.test(email)) {
    return res.status(400).json({ message: 'Adresse e-mail invalide' });
  }
  if (password.length < 6) {
    return res.status(400).json({ message: 'Le mot de passe doit contenir au moins 6 caractères' });
  }

  const existing = await User.findOne({ $or: [{ email }, { username }] });
  if (existing) {
    return res.status(409).json({ message: 'E-mail ou pseudonyme déjà utilisé' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({ username, email, passwordHash });
  const token = signToken(user);

  res.status(201).json({
    token,
    user: { id: user._id.toString(), username: user.username, email: user.email },
  });
});

/** POST /api/auth/login — verifies credentials and returns a JWT. */
router.post('/login', async (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');

  if (!email || !password) {
    return res.status(400).json({ message: 'E-mail et mot de passe requis' });
  }

  const user = await User.findOne({ email });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ message: 'Identifiants invalides' });
  }

  const token = signToken(user);
  res.json({
    token,
    user: { id: user._id.toString(), username: user.username, email: user.email },
  });
});

/** GET /api/auth/me — returns the authenticated user's profile from the JWT. */
router.get('/me', requireAuth, (req, res) => {
  res.json({
    user: {
      id: req.user.sub,
      username: req.user.username,
      email: req.user.email,
    },
  });
});

export default router;
