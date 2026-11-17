// חלקים במסך הבית שמגיעים משלבים מאוחרים (לו"ז, בדיקות, שגרות)
export function useTodayExtras() {
  return { defects: [], inspections: [], reconfirm: [], unready: [] };
}
export function TodayExtras() {
  return null;
}
