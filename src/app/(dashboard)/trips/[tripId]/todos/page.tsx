import { db } from "@/lib/db";
import { tripPageAccess } from "@/lib/trip-page";
import { TodosTab } from "@/components/trips/TodosTab";
import { ymd } from "@/components/trips/types";

export default async function TripTodosPage({ params }: { params: Promise<{ tripId: string }> }) {
  const { tripId } = await params;
  const { readOnly } = await tripPageAccess(tripId);

  const todos = await db.tripTodo.findMany({
    where: { tripId },
    select: { id: true, title: true, done: true, dueDate: true, sortOrder: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  return <TodosTab tripId={tripId} todos={todos.map((t) => ({ ...t, dueDate: ymd(t.dueDate) }))} readOnly={readOnly} />;
}
