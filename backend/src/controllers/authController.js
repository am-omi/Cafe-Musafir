import * as authService from '../services/authService.js';

export async function login(req, res) {
  res.json(await authService.login(req.body));
}
