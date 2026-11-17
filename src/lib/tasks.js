export const TASK_STATUSES = ['פתוח', 'בטיפול', 'ממתין להחלטה', 'הושלם'];
export const DONE = 'הושלם';
export const TAGS = ['לו"ז', 'ציוד', 'משמעת', 'בטיחות', 'פרט'];

export const isOpen = (t) => t.status !== DONE;
export const isOverdue = (t, iso) => isOpen(t) && t.due && t.due < iso;
export const isDueToday = (t, iso) => isOpen(t) && t.due === iso;

export function sortTasks(tasks) {
  return [...tasks].sort((a, b) => {
    if (isOpen(a) !== isOpen(b)) return isOpen(a) ? -1 : 1;
    return (a.due || '9999').localeCompare(b.due || '9999') || (a.createdAt || 0) - (b.createdAt || 0);
  });
}

export function todayTasks(tasks, iso) {
  return {
    overdue: sortTasks(tasks.filter((t) => isOverdue(t, iso))),
    today: sortTasks(tasks.filter((t) => isDueToday(t, iso))),
    waiting: sortTasks(tasks.filter((t) => t.status === 'ממתין להחלטה')),
  };
}

export const tagClass = (tag) => ({ 'בטיחות': 'danger', 'משמעת': 'warn', 'פרט': 'info', 'ציוד': '', 'לו"ז': 'ok' }[tag] ?? '');
