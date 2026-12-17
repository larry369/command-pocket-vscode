export interface PocketItem {
  id: string;
  content: string;
  cwd?: string;
  persistent?: boolean;
}

export interface PocketGroup {
  id: string;
  name: string;
  cwd?: string;
  groups: PocketGroup[];
  items: PocketItem[];
}