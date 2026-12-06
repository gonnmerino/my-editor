export const refreshCookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  get secure() {
    return process.env.COOKIE_SECURE === 'true';
  },
  path: '/api/v1/auth',
  maxAge: 7 * 24 * 60 * 60 * 1000,
};
