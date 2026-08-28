import { toast } from "sonner";

const timestamp = () =>
  new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date());

export const notify = {
  success: (message: string) => toast.success(message, { description: timestamp() }),
  error: (message: string) => toast.error(message, { description: timestamp() }),
};