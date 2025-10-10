export function validBin(bin) {
  if (!bin) return false;
  const digits = String(bin).replace(/\D/g, '');
  return /^\d{6}$/.test(digits);
}