// Задачи, созданные учителем в конструкторе. Хранятся в localStorage этого браузера.
const KEY = "zhi-zerthana-custom-tasks";

export function listCustomTasks() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
}

export function getCustomTask(id) {
  return listCustomTasks().find((t) => t.id === id) || null;
}

export function saveCustomTask(task) {
  const all = listCustomTasks().filter((t) => t.id !== task.id);
  all.push(task);
  localStorage.setItem(KEY, JSON.stringify(all));
}

export function deleteCustomTask(id) {
  localStorage.setItem(KEY, JSON.stringify(listCustomTasks().filter((t) => t.id !== id)));
}
