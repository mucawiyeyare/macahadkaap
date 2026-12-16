export const hasFinanceAccess = (user) =>
  Boolean(user) &&
  (['admin', 'institute_admin', 'accountant'].includes(user.role) || Boolean(user.permissions?.includes('finance')));
