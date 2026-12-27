export const categories = [
  "Document ready",
  "Processing failed",
  "Critical finding",
  "Analysis completed",
  "Reviewer assigned",
] as const;
export type Category = (typeof categories)[number];
export type Notice = {
  id: string;
  ship: string;
  ref: string;
  category: Category;
  message: string;
  created: string;
  seen: number;
  delivery: string;
};
export type Preferences = {
  enabled: Category[];
  email: boolean;
  extraction: boolean;
};
