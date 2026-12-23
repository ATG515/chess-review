import type { AppPage } from "@/screens/frame";
import { HabitPage } from "@/screens/habit";

const Habit: AppPage = () => <HabitPage />;
Habit.frame = { title: "What costs you games", active: "home" };
export default Habit;
