// Pure display-formatting helpers shared across the app. Everything else
// this app needs (branches, users, item groups, categories, items, stock,
// movements, rates) comes from the real Django backend — see src/api/*.

// Sum a list of movement entries into { value, weight, quantity }.
export const sumMovement = (entries) =>
  entries.reduce(
    (acc, e) => ({
      value: acc.value + e.value,
      weight: acc.weight + e.weight,
      quantity: acc.quantity + e.quantity,
    }),
    { value: 0, weight: 0, quantity: 0 }
  );

export const formatCurrency = (n) =>
  "₹" + Math.round(n).toLocaleString("en-IN", { maximumFractionDigits: 0 });

export const formatWeight = (n) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " g";
