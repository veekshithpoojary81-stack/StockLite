export function validate(item) {
  const errors = {};
  if (typeof item?.name !== 'string' || !item.name.trim() || item.name.includes('\0')) {
    errors.name = 'Enter an item name.';
  }
  if (!Number.isSafeInteger(item?.quantity) || item.quantity < 1) {
    errors.quantity = 'Enter a positive whole number up to 9,007,199,254,740,991.';
  }
  return errors;
}
