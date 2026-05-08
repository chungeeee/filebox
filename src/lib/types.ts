export interface User {
  id: number;
  nickname: string;
  is_approved: "Y" | "N";
  login_failures: number;
  created_at: string;
  updated_at: string;
}

export interface DriveFileEntry {
  name: string;
  path: string;
  isDirectory: boolean;
  size: number;
  modifiedAt: string;
  extension: string;
}
