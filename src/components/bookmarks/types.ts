import type { ShareInfo } from "@/components/ui/ShareDialog";

export type FolderRole = "OWNER" | "EDIT" | "VIEW";

export interface FolderInfo {
  id: string;
  name: string;
  role: FolderRole;
  owner: { name: string | null; email: string };
  shares: ShareInfo[];
}

export interface BookmarkInfo {
  id: string;
  folderId: string;
  url: string;
  title: string;
  notes: string | null;
  tags: string[];
  createdAt: string;
}

// Suggested flags, always offered in the tag picker
export const PRESET_TAGS = ["Read later", "Reference", "Favorite", "To do"];

const PRESET_CLASS: Record<string, string> = {
  "read later": "badge-yellow",
  reference: "badge-blue",
  favorite: "bg-accent-orange/20 text-accent-orange",
  "to do": "badge-green",
};

export function tagClass(tag: string) {
  const preset = PRESET_CLASS[tag.toLowerCase()];
  return preset ? (preset.startsWith("badge") ? preset : `badge ${preset}`) : "badge bg-accent-purple/15 text-accent-purple";
}

export function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function ownerLabel(owner: { name: string | null; email: string }) {
  return owner.name || owner.email;
}
