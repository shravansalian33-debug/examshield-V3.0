const express = require('express');
const Joi = require('joi');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { rateLimiter } = require('../middleware/rateLimiter');
const authService = require('../services/authService');

const router = express.Router();

// Schemas
const loginSchema = Joi.object({
  username: Joi.string().required(),
  password: Joi.string().required()
});

// POST /api/auth/login
router.post('/login', rateLimiter({ windowMs: 300000, max: 20 }), validate(loginSchema), (req, res) => {
  const { username, password } = req.body;
  const result = authService.login(username, password);

  if (!result.success) {
    return res.status(401).json({
      error: { code: 'INVALID_CREDENTIALS', message: result.message }
    });
  }

  res.json({
    token: result.token,
    user: result.user
  });
});

// POST /api/auth/logout
router.post('/logout', authenticate, (req, res) => {
  // JWT is stateless — client discards token
  // In production, add token to a blocklist
  res.json({ message: 'Logged out successfully' });
});

// GET /api/auth/me
router.get('/me', authenticate, (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;
