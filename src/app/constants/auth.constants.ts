export const AUTH_API = {
  login: '/api/v1/auth/login',
  refresh: '/api/v1/auth/refresh',
  logout: '/api/v1/auth/logout',
  forgotPassword: '/api/v1/auth/forgot-password',
  resetPassword: '/api/v1/auth/reset-password',
  profile: '/api/v1/auth/profile',
  password: '/api/v1/auth/password',
  registerDriver: '/api/v1/auth/register/driver',
  registerManager: '/api/v1/auth/register/manager',
  /** Path prefix shared by both register routes (the 429 interceptor matches on it). */
  registerPrefix: '/api/v1/auth/register',
  users: '/api/v1/auth/users',
  suspendUser: (userId: string) => `/api/v1/auth/users/${userId}/suspend`,
  reactivateUser: (userId: string) => `/api/v1/auth/users/${userId}/reactivate`,
  managerApplications: '/api/v1/admin/manager-applications',
  approveManager: (applicationId: string) => `/api/v1/admin/approve-manager/${applicationId}`,
  rejectManager: (applicationId: string) => `/api/v1/admin/reject-manager/${applicationId}`,
} as const;
