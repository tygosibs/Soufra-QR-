export function validateNewPassword(
  newPassword: string,
  confirmPassword: string,
): string | null {
  if (newPassword.length < 8) {
    return 'كلمة السر لازم تكون 8 أحرف على الأقل.';
  }
  const hasLetter = /[A-Za-z\u0600-\u06FF]/.test(newPassword);
  const hasDigit = /\d/.test(newPassword);
  if (!hasLetter || !hasDigit) {
    return 'كلمة السر لازم تحتوي على حروف وأرقام.';
  }
  if (newPassword !== confirmPassword) {
    return 'كلمتا السر غير متطابقتين.';
  }
  return null;
}
