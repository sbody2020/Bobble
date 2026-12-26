export const WALKTHROUGH_STEPS = [
  {
    id: 'start',
    title: 'Start your first Bobble',
    description:
      'Tap Start a Bobble to open the recorder. Start recording, speak your thoughts, then stop and review the tasks and ideas Bobble suggests.',
  },
  {
    id: 'quick-actions',
    title: 'Capture it your way',
    description:
      'Choose Idea, Task, Brain Dump, or Reflection to give your recording a focus. Each opens the recorder with that capture type selected.',
  },
  {
    id: 'today',
    title: 'See what needs your attention',
    description:
      'Your tasks due today appear here. Tap a task to mark it complete and watch your daily progress update. Find your full list in the Tasks tab.',
  },
  {
    id: 'profile',
    title: 'Connect your calendar',
    description:
      'Tap your profile photo, then Calendar Sync. Grant calendar access, tap Connect beside your provider, and select a calendar. Tasks with due dates sync automatically. Add missing accounts in your phone’s settings first.',
  },
] as const;
export type SpotlightBounds = { x: number; y: number; width: number; height: number };
