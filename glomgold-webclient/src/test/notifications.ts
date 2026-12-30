import type { NotificationProvider } from "@refinedev/core";

export interface RecordedNotification {
  message?: string;
  description?: string;
  type?: string;
  [key: string]: unknown;
}

/** Notification provider that records opened notifications for assertions. */
export const createNotificationRecorder = () => {
  const notifications: RecordedNotification[] = [];
  const provider: NotificationProvider = {
    open: (params) => {
      notifications.push(params as RecordedNotification);
    },
    close: () => undefined,
  };

  return { provider, notifications };
};
