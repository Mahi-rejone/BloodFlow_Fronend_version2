const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "2026-12" -> "Dec"
export const monthLabel = (key: string) => MONTHS[Number(key.slice(5, 7)) - 1] ?? key;

// "A_POS" -> "A+"
export const groupLabel = (group: string) =>
  group.replace("_POS", "+").replace("_NEG", "-");
